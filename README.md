# Sitemap URL Extractor

A powerful tool to discover and extract all URLs from a domain's sitemap, with intelligent fallback crawling and JavaScript rendering support.

## Features

- **Sitemap extraction** - Finds and parses robots.txt, sitemap.xml, and 6+ common sitemap paths
- **Smart crawling** - Falls back to HTML crawling if no sitemap found
- **JavaScript rendering** - Uses Playwright (headless Chromium) for JS-rendered sites like React, Vue, Angular
- **Dynamic interaction** - Clicks menus and dropdowns to discover hidden links
- **URL filtering/search** - Find specific URLs in results
- **Multiple exports** - Copy to clipboard, download as .txt or .csv
- **Clean UI** - Minimal, responsive web interface
- **No auth required** - Fully self-contained, no external APIs

## Discovery Methods

1. **Sitemap (fastest)** - Parses XML sitemaps from robots.txt or standard paths
2. **Plain crawl** - Breadth-first crawl of HTML links (for server-rendered sites)
3. **JS rendering** - Playwright-based crawl for JavaScript-heavy sites (automatically triggered if plain crawl finds <10 URLs)

## Install

### Backend

```bash
cd backend
npm install
npm run setup:playwright
```

This installs dependencies and downloads Chromium for Playwright (one-time setup, ~300MB).

**Alternative one-liner:**
```bash
cd backend && npm install && npx playwright install chromium
```

### Frontend

```bash
cd frontend
npm install
```

## Run

### Start Backend
```bash
cd backend
npm run dev
```

Runs on `http://localhost:4500`. Watch for the banner:
```
╔══════════════════════════════════════════════════════╗
║  Sitemap URL Extractor — Backend                    ║
║  API running at: http://localhost:4500              ║
╚══════════════════════════════════════════════════════╝
```

### Start Frontend (in a new terminal)
```bash
cd frontend
npm run dev
```

Runs on `http://localhost:5173` and auto-opens in your browser.

**Or use the startup scripts:**

**Windows:**
```powershell
.\start.bat
```

**macOS/Linux:**
```bash
bash start.sh
```

## Usage

1. **Enter domain** (e.g., `example.com`, `https://gaadibazaar.in`, or `wikipedia.org`)
2. **Click "Get URLs"** or press Enter
3. **Wait** for discovery (shows progress: "Checking sitemaps...", "Crawling...", "JS rendering...")
4. **View results** with method used (sitemap, crawl, or JS rendering)
5. **Search/filter** URLs with the filter box
6. **Export** URLs:
   - Copy all to clipboard
   - Download as .txt (plain text)
   - Download as .csv (spreadsheet format)

## API

### POST /api/sitemap

**Request:**
```json
{
  "domain": "example.com"
}
```

**Response (200 OK - Sitemap found):**
```json
{
  "domain": "example.com",
  "sitemapFound": true,
  "total": 150,
  "urls": ["https://example.com/page1", ...],
  "method": "sitemap",
  "error": null,
  "note": null
}
```

**Response (200 OK - Crawl fallback):**
```json
{
  "domain": "example.com",
  "sitemapFound": false,
  "total": 45,
  "urls": ["https://example.com/page1", ...],
  "method": "crawl-js",
  "error": null,
  "note": "(Warning: Some pages blocked)"
}
```

**Response (400 Bad Request):**
```json
{
  "error": "Invalid domain: ..."
}
```

**Response (500 Server Error):**
```json
{
  "error": "Failed to discover URLs: ..."
}
```

**Method values:**
- `"sitemap"` - URLs found via XML sitemap
- `"crawl"` - URLs found via plain HTML crawl
- `"crawl-js"` - URLs found via Playwright JS rendering
- `"none"` - No URLs discovered

### GET /api/health

Health check endpoint.

**Response:**
```json
{
  "status": "ok"
}
```

## Technical Details

### Discovery Algorithm

1. **Check for sitemaps** (5s timeout, 6+ paths tried, www + non-www variants)
   - robots.txt Sitemap directive
   - /sitemap.xml, /sitemap_index.xml, /sitemap-index.xml
   - /wp-sitemap.xml, /sitemap/sitemap.xml, /sitemaps.xml

2. **Fallback: Plain crawl** (if no sitemap found)
   - Breadth-first traversal: max 300 pages, depth 3
   - 15s timeout per page
   - Extracts links via regex from HTML
   - Deduplicates with query string/fragment stripping

3. **Fallback: JS rendering** (if plain crawl finds <10 URLs)
   - Launches headless Chromium via Playwright
   - Waits for 'networkidle' on each page
   - Clicks buttons to expand menus/dropdowns
   - 20s timeout per page, 500ms delay between requests
   - Extracts links from rendered DOM

### URL Processing

- **Normalization**: Remove fragments (#), strip trailing slashes
- **Deduplication**: Same URL with/without query strings treated as one
- **Filtering**: Skips pdfs, images, css, js, zip files, /admin paths, mailto/tel links
- **Same-domain only**: Keeps URLs only on the original domain (or www variant)

### Timeouts & Limits

- Sitemap fetch: 15s
- Plain crawl page fetch: 15s
- Playwright page load: 20s
- Max pages crawled: 300
- Max crawl depth: 3
- Request delay (Playwright): 500ms
- Sitemap recursion: depth 5

## Stack

- **Backend**: Node.js, Express, CORS, Playwright
- **Frontend**: React 18, Vite, Lucide Icons
- **Browser**: Headless Chromium (Playwright)

## Examples

### Simple site with XML sitemap
```
Domain: example.com
Result: 150 URLs (via sitemap)
Time: ~2s
```

### Site without sitemap
```
Domain: github.com
Result: 45 URLs (via crawl)
Time: ~5-10s
```

### JavaScript-rendered site
```
Domain: gaadibazaar.in
Result: 200+ URLs (via JS rendering)
Time: ~15-20s (slower due to browser rendering)
```

## Troubleshooting

### "Could not discover URLs" or "timeout"
- Domain may require authentication
- Site may be aggressively blocking bots
- Try a different domain
- Check backend console for error details

### No URLs found but site has pages
- Site may use JavaScript heavily → Playwright will try automatically
- Pages may require login or cookies
- Site may have robots.txt blocking

### Playwright fails to start
- Ensure `npx playwright install chromium` was run
- Check disk space (Chromium is ~300MB)
- On Linux, may need system dependencies (see Playwright docs)

## Performance Notes

- **Sitemaps**: ~1-2 seconds (fastest)
- **Plain crawl**: ~5-10 seconds
- **JS rendering**: ~15-30 seconds (slowest, but required for SPAs)
- Requests include realistic Chrome headers to minimize blocking

## Notes

- No external API calls or dependencies
- URLs are deduplicated automatically
- File downloads created in-memory
- All crawling is breadth-first (discovers shallow pages first)
- Existing sitemap parsing behavior preserved for backward compatibility
