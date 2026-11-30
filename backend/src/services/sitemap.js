const https = require('https');
const http = require('http');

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

// Normalize a URL for deduplication and consistency
function normalizeUrl(url) {
  try {
    const u = new URL(url);
    // Decode HTML entities
    let href = u.href;
    href = href.replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'");
    
    // Remove fragment
    href = href.split('#')[0];
    
    // Remove trailing slash (except for root)
    if (href.endsWith('/') && u.pathname !== '/') {
      href = href.slice(0, -1);
    }
    
    return href;
  } catch (e) {
    return url;
  }
}

// Extract all links from HTML content
function extractLinks(html, baseUrl, baseHostname) {
  const links = new Set();
  const hrefRegex = /href=["'`]([^"'`]+)["'`]/gi;
  let match;
  
  while ((match = hrefRegex.exec(html))) {
    try {
      let href = match[1].trim();
      
      // Skip special links
      if (!href || href.startsWith('javascript:') || href.startsWith('mailto:') || href.startsWith('tel:') || href.startsWith('#')) {
        continue;
      }
      
      // Resolve relative URLs
      let url;
      if (href.startsWith('http://') || href.startsWith('https://')) {
        url = new URL(href);
      } else if (href.startsWith('//')) {
        url = new URL('https:' + href);
      } else {
        url = new URL(href, baseUrl);
      }
      
      // Only keep same-domain URLs (strict: exact hostname match, e.g., www.gaadibazaar.in)
      if (url.hostname === baseHostname) {
        const normalized = normalizeUrl(url.href);
        links.add(normalized);
      }
    } catch (e) {
      // Skip invalid URLs
    }
  }
  
  return Array.from(links);
}

function extractLocs(xml) {
  const locs = [], re = /<loc>\s*(.*?)\s*<\/loc>/gi;
  let m;
  while ((m = re.exec(xml))) locs.push(m[1].trim());
  return locs;
}

const SKIP = [/\.(pdf|jpg|jpeg|png|gif|svg|css|js|xml|zip|doc|docx|xls|xlsx|ppt|pptx|woff|woff2|ttf|eot)$/i, /\/assets\//i, /\/admin/i, /\/wp-admin/i];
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

// Crawl with parallel requests (3-5 concurrent)
async function crawlSite(baseUrl, maxPages = 500, maxDepth = 3, concurrency = 4) {
  const baseUrlObj = new URL(baseUrl);
  const baseHostname = baseUrlObj.hostname;
  
  const visited = new Set();
  const queue = [baseUrl];
  const allUrls = new Set();
  const errors = [];

  for (let depth = 0; depth <= maxDepth && queue.length > 0 && visited.size < maxPages; depth++) {
    const currentLevelSize = queue.length;
    const batch = [];

    // Process this depth level in parallel batches
    for (let i = 0; i < currentLevelSize; i++) {
      const url = queue.shift();
      if (visited.has(url)) continue;
      visited.add(url);
      
      batch.push((async () => {
        try {
          console.log(`[Crawl ${depth}/${maxDepth}] Fetching ${url}`);
          const html = await fetchUrl(url, 15000);
          const links = extractLinks(html, baseUrl, baseHostname);

          links.forEach(link => {
            if (!visited.has(link) && !skip(link) && visited.size < maxPages) {
              allUrls.add(link);
              queue.push(link);
            }
          });
        } catch (err) {
          const msg = `Error crawling ${url}: ${err.message}`;
          console.error(msg);
          errors.push(msg);
        }
      })());

      // Process in parallel batches
      if (batch.length >= concurrency || i === currentLevelSize - 1) {
        await Promise.allSettled(batch);
        batch.length = 0;
      }
    }

    // Wait for remaining batch
    if (batch.length > 0) {
      await Promise.allSettled(batch);
    }

    if (visited.size >= maxPages) break;
  }

  return {
    urls: Array.from(allUrls),
    lastError: errors.length > 0 ? errors[errors.length - 1] : null
  };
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

  // Fallback: crawl the site (plain HTML, no Playwright)
  if (onProgress) onProgress('No sitemap found, crawling site...');
  console.log(`No sitemap found for ${baseUrl}, attempting to crawl...`);
  
  try {
    const crawlResult = await crawlSite(baseUrl, 500, 3, 4);
    
    if (crawlResult.urls.length > 0) {
      return {
        urls: crawlResult.urls,
        sitemapFound: false,
        method: 'crawl',
        note: crawlResult.lastError ? `(${crawlResult.lastError})` : undefined
      };
    }

    // No URLs found by crawling
    return {
      urls: [],
      sitemapFound: false,
      method: 'none',
      error: crawlResult.lastError || 'Could not discover any URLs'
    };
  } catch (err) {
    console.error('Crawl failed:', err.message);
    return {
      urls: [],
      sitemapFound: false,
      method: 'none',
      error: `Failed to crawl: ${err.message}`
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
