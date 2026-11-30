const https = require('https');
const http = require('http');
const { chromium } = require('playwright');

// Browser-like User-Agent to avoid bot blocking
const USER_AGENT = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36';

function fetchUrl(url, timeout = 15000) {
  return new Promise((resolve, reject) => {
    const mod = url.startsWith('https') ? https : http;
    const req = mod.get(url, {
      headers: {
        'User-Agent': USER_AGENT,
        'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
        'Accept-Language': 'en-US,en;q=0.5',
        'Accept-Encoding': 'gzip, deflate',
        'Connection': 'keep-alive',
        'Upgrade-Insecure-Requests': '1'
      },
      timeout
    }, res => {
      if (res.statusCode >= 300 && res.statusCode < 400 && res.headers.location) {
        return fetchUrl(res.headers.location, timeout).then(resolve).catch(reject);
      }
      if (res.statusCode < 200 || res.statusCode >= 400) {
        return reject(new Error(`HTTP ${res.statusCode}`));
      }
      let d = '';
      res.on('data', c => d += c);
      res.on('end', () => resolve(d));
    });
    req.on('error', reject);
    req.on('timeout', () => { req.destroy(); reject(new Error('Timeout')); });
  });
}

function normalizeUrl(url) {
  try {
    const u = new URL(url);
    // Remove trailing slash, except for root
    let href = u.href;
    if (href.endsWith('/') && u.pathname !== '/') {
      href = href.slice(0, -1);
    }
    // Remove fragment
    return href.split('#')[0];
  } catch {
    return url;
  }
}

function extractLocs(xml) {
  const locs = [], re = /<loc>\s*(.*?)\s*<\/loc>/gi;
  let m;
  while ((m = re.exec(xml))) locs.push(m[1].trim());
  return locs;
}

function extractLinks(html, baseUrl) {
  const links = new Set();
  const baseUrlObj = new URL(baseUrl);
  const hrefRegex = /href=["']([^"']+)["']/gi;
  let match;
  
  while ((match = hrefRegex.exec(html))) {
    try {
      const href = match[1];
      // Skip anchors, empty, javascript, mailto, tel
      if (!href || href.startsWith('javascript:') || href.startsWith('#') || href.startsWith('mailto:') || href.startsWith('tel:')) continue;
      
      let url;
      if (href.startsWith('http')) {
        url = new URL(href);
      } else if (href.startsWith('/')) {
        url = new URL(href, baseUrl);
      } else {
        url = new URL(href, baseUrl);
      }
      
      // Only keep same-domain URLs
      if (url.hostname === baseUrlObj.hostname || url.hostname === `www.${baseUrlObj.hostname}` || baseUrlObj.hostname === `www.${url.hostname}`) {
        const cleanUrl = normalizeUrl(url.href);
        links.add(cleanUrl);
      }
    } catch (e) {
      // Skip invalid URLs
    }
  }
  
  return Array.from(links);
}

const SKIP = [/\.(pdf|jpg|jpeg|png|gif|svg|css|js|xml|zip|doc|docx|xls|xlsx|ppt|pptx)$/i, /\/assets\//i, /\?.*utm/i, /\/admin/i, /\/wp-admin/i];
function skip(url) { return SKIP.some(p => p.test(url)); }

async function parseSitemap(url, visited = new Set(), depth = 0) {
  if (depth > 5 || visited.has(url)) return [];
  visited.add(url);
  let xml;
  try { xml = await fetchUrl(url); } catch (err) {
    console.error(`Error parsing sitemap ${url}:`, err.message);
    return [];
  }
  const locs = extractLocs(xml);
  const pages = [], children = [];
  for (const loc of locs) {
    if (/sitemap.*\.xml/i.test(loc)) children.push(loc);
    else if (!skip(loc)) pages.push(loc);
  }
  for (const child of children) pages.push(...await parseSitemap(child, visited, depth + 1));
  return pages;
}

// Try multiple domain variants (www and non-www)
function getDomainVariants(baseUrl) {
  const url = new URL(baseUrl);
  const variants = [url.href];
  
  if (url.hostname.startsWith('www.')) {
    variants.push(new URL(baseUrl.replace('www.', '')).href);
  } else {
    variants.push(new URL(baseUrl.replace(url.hostname, `www.${url.hostname}`)).href);
  }
  
  return variants;
}

// Try multiple common sitemap paths
const SITEMAP_PATHS = [
  '/sitemap.xml',
  '/sitemap_index.xml',
  '/sitemap-index.xml',
  '/wp-sitemap.xml',
  '/sitemap/sitemap.xml',
  '/sitemaps.xml',
];

async function findSitemapUrls(baseUrl) {
  const sitemapUrls = [];
  const domains = getDomainVariants(baseUrl);
  
  for (const domain of domains) {
    // Check robots.txt
    try {
      const robots = await fetchUrl(new URL('/robots.txt', domain).href);
      (robots.match(/^Sitemap:\s*(.+)$/gim) || []).forEach(m => {
        const u = m.replace(/^Sitemap:\s*/i, '').trim();
        if (u && !sitemapUrls.includes(u)) sitemapUrls.push(u);
      });
    } catch (err) {
      // robots.txt not found or error, continue
    }

    // Try common sitemap paths
    for (const path of SITEMAP_PATHS) {
      try {
        const u = new URL(path, domain).href;
        const c = await fetchUrl(u);
        if ((c.includes('<loc>') || c.includes('<urlset')) && !sitemapUrls.includes(u)) {
          sitemapUrls.push(u);
        }
      } catch (err) {
        // Path not found, continue
      }
    }
  }
  
  return sitemapUrls;
}

// Crawl with plain HTTP (fast, for simple sites)
async function crawlSitePlain(baseUrl, maxPages = 300, maxDepth = 3) {
  const baseUrlObj = new URL(baseUrl);
  const visited = new Set();
  const queue = [baseUrl];
  const allUrls = new Set();
  let errorMessages = [];

  for (let depth = 0; depth <= maxDepth && queue.length > 0 && visited.size < maxPages; depth++) {
    const currentLevelSize = queue.length;

    for (let i = 0; i < currentLevelSize && visited.size < maxPages; i++) {
      const url = queue.shift();
      if (visited.has(url)) continue;
      visited.add(url);

      try {
        const html = await fetchUrl(url, 15000);
        const links = extractLinks(html, baseUrl);

        links.forEach(link => {
          if (!visited.has(link) && !skip(link)) {
            allUrls.add(link);
            if (queue.length < maxPages - visited.size) {
              queue.push(link);
            }
          }
        });
      } catch (err) {
        const msg = `Error crawling ${url}: ${err.message}`;
        console.error(msg);
        errorMessages.push(msg);
      }
    }
  }

  return {
    urls: Array.from(allUrls),
    lastError: errorMessages.length > 0 ? errorMessages[errorMessages.length - 1] : null
  };
}

// Crawl with Playwright (handles JavaScript rendering)
async function crawlSitePlaywright(baseUrl, maxPages = 300, maxDepth = 3) {
  let browser;
  try {
    const baseUrlObj = new URL(baseUrl);
    const visited = new Set();
    const queue = [baseUrl];
    const allUrls = new Set();
    let errorMessages = [];

    console.log(`Starting Playwright crawl for ${baseUrl}...`);
    browser = await chromium.launch({ headless: true });
    const context = await browser.createBrowserContext();
    const page = await context.newPage();
    page.setDefaultTimeout(20000);
    page.setDefaultNavigationTimeout(20000);

    for (let depth = 0; depth <= maxDepth && queue.length > 0 && visited.size < maxPages; depth++) {
      const currentLevelSize = queue.length;

      for (let i = 0; i < currentLevelSize && visited.size < maxPages; i++) {
        const url = queue.shift();
        if (visited.has(url)) continue;
        visited.add(url);

        try {
          console.log(`Visiting [${depth}/${maxDepth}] ${url}`);
          
          // Navigate to page and wait for network to be idle
          await page.goto(url, { waitUntil: 'networkidle' });
          
          // Try to click menu/dropdown buttons to expand hidden links
          try {
            const buttons = await page.locator('button, [role="button"], .menu-toggle, .hamburger').all();
            for (const button of buttons.slice(0, 3)) { // Limit to first 3 buttons
              try {
                await button.click({ timeout: 2000 });
                await page.waitForTimeout(500);
              } catch (e) {
                // Button already clicked or not clickable, continue
              }
            }
          } catch (e) {
            // No buttons found, continue
          }

          // Extract all links from the rendered page
          const links = await page.locator('a[href]').evaluateAll(elements => 
            elements.map(el => el.getAttribute('href')).filter(href => href)
          );

          const extractedLinks = extractLinks(`<a href="${links.join('"></a><a href="')}"></a>`, baseUrl);

          extractedLinks.forEach(link => {
            if (!visited.has(link) && !skip(link)) {
              allUrls.add(link);
              if (queue.length < maxPages - visited.size) {
                queue.push(link);
              }
            }
          });

          // Small delay between requests
          await page.waitForTimeout(500);
        } catch (err) {
          const msg = `Error crawling ${url}: ${err.message}`;
          console.error(msg);
          errorMessages.push(msg);
        }
      }
    }

    await browser.close();

    return {
      urls: Array.from(allUrls),
      lastError: errorMessages.length > 0 ? errorMessages[errorMessages.length - 1] : null
    };
  } catch (err) {
    if (browser) await browser.close().catch(() => {});
    console.error('Playwright crawl failed:', err.message);
    throw err;
  }
}

async function discoverAllUrls(baseUrl, onProgress) {
  if (onProgress) onProgress('Checking robots.txt and sitemap paths...');
  
  const sitemapUrls = await findSitemapUrls(baseUrl);

  // Try sitemap-based discovery first
  if (sitemapUrls.length > 0) {
    if (onProgress) onProgress('Parsing sitemaps...');
    try {
      const all = [];
      const visited = new Set();
      for (const s of sitemapUrls) {
        all.push(...await parseSitemap(s, visited));
      }
      const urls = [...new Set(all)];
      if (urls.length > 0) {
        return { urls, sitemapFound: true, method: 'sitemap' };
      }
    } catch (err) {
      console.error('Sitemap parsing failed:', err.message);
    }
  }

  // Fallback: try plain crawl first (faster for simple sites)
  if (onProgress) onProgress('No sitemap found, crawling site with plain HTML...');
  console.log(`No sitemap found for ${baseUrl}, attempting plain crawl...`);
  
  try {
    const plainResult = await crawlSitePlain(baseUrl, 300, 3);
    
    if (plainResult.urls.length > 10) {
      // Plain crawl found enough URLs, return those
      return {
        urls: plainResult.urls,
        sitemapFound: false,
        method: 'crawl',
      };
    }

    // Plain crawl found few URLs, try Playwright for JS-rendered content
    if (onProgress) onProgress('Found few URLs with plain crawl, trying JavaScript rendering...');
    console.log(`Plain crawl found only ${plainResult.urls.length} URLs, trying Playwright...`);
    
    try {
      const playwrightResult = await crawlSitePlaywright(baseUrl, 300, 3);
      
      if (playwrightResult.urls.length > 0) {
        return {
          urls: playwrightResult.urls,
          sitemapFound: false,
          method: 'crawl-js',
          note: playwrightResult.lastError ? `(Warning: ${playwrightResult.lastError})` : undefined
        };
      }

      // Combine both results
      const combinedUrls = [...new Set([...plainResult.urls, ...playwrightResult.urls])];
      return {
        urls: combinedUrls,
        sitemapFound: false,
        method: 'crawl-js',
        note: playwrightResult.lastError ? `(Warning: ${playwrightResult.lastError})` : undefined
      };
    } catch (playwrightErr) {
      console.error('Playwright crawl failed:', playwrightErr.message);
      // Fall back to plain crawl results
      if (plainResult.urls.length > 0) {
        return {
          urls: plainResult.urls,
          sitemapFound: false,
          method: 'crawl',
          note: `(Playwright failed: ${playwrightErr.message}, used plain crawl instead)`
        };
      }
      throw playwrightErr;
    }
  } catch (err) {
    console.error('All crawl methods failed:', err.message);
    return {
      urls: [],
      sitemapFound: false,
      method: 'none',
      error: `Failed to discover URLs: ${err.message}`
    };
  }
}

function scoreUrl(url) {
  const p = url.toLowerCase();
  if (/quote|checkout|payment|quote-details/.test(p)) return 100;
  if (/car-insurance|two-wheeler|health-insurance|travel-insurance|home-insurance/.test(p)) return 85;
  if (/renew|add-on/.test(p)) return 75;
  if (/plan|compare|claims/.test(p)) return 60;
  if (/about|contact|faq|blog|press|career/.test(p)) return 20;
  return 40;
}

module.exports = { discoverAllUrls, scoreUrl };
