# Sitemap URL Extractor

A powerful tool to discover and extract all URLs from a domain's sitemap, with intelligent fallback crawling for plain HTML sites.

## Features

- **Sitemap extraction** - Finds and parses robots.txt, sitemap.xml, and 6+ common sitemap paths
- **Smart crawling** - Falls back to HTML crawling if no sitemap found
- **Parallel requests** - 3-5 concurrent requests for speed
- **URL filtering/search** - Find specific URLs in results
- **Multiple exports** - Copy to clipboard, download as .txt or .csv
- **Clean UI** - Minimal, responsive web interface
- **No auth required** - Fully self-contained, no external APIs

## Discovery Methods

1. **Sitemap (fastest)** - Parses XML sitemaps from robots.txt or standard paths (~1-2s)
2. **Plain crawl** - Breadth-first crawl of HTML links (5-15s, with parallel requests)

## Install

### Backend

```bash
cd backend
npm install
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

1. **Enter domain** (e.g., `example.com`, `gaadibazaar.in`, or `wikipedia.org`)
2. **Click "Get URLs"** or press Enter
3. **Wait** for discovery (shows progress: "Checking sitemaps...", "Crawling...")
4. **View results** with method used (sitemap or crawl)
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
  "domain": "gaadibazaar.in",
  "sitemapFound": false,
  "total": 250,
  "urls": ["https://www.gaadibazaar.in/page1", ...],
  "method": "crawl",
  "error": null,
  "note": null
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
- `"crawl"` - URLs found via HTML crawling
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
   - Breadth-first traversal: max 500 pages, depth 3
   - 3-5 concurrent requests for speed
   - 15s timeout per page
   - Extracts links via regex from HTML
   - Deduplicates with query string/fragment stripping

### URL Processing

- **Normalization**: Remove fragments (#), strip trailing slashes
- **Relative URLs**: Resolved with `new URL(href, pageUrl)`
- **HTML entities**: Decode `&amp;`, `&lt;`, `&gt;`, `&quot;`, `&#39;`
- **Deduplication**: Same URL with/without query strings treated as one
- **Filtering**: Skips pdfs, images, css, js, fonts, zip files, /admin paths
- **Same-domain only**: Keeps URLs only on the original hostname (e.g., www.gaadibazaar.in)
- **Link types**: Skips `mailto:`, `tel:`, `javascript:` links

### Timeouts & Limits

- Sitemap fetch: 15s
- Plain crawl page fetch: 15s
- Max pages crawled: 500
- Max crawl depth: 3
- Concurrent requests: 3-5
- Sitemap recursion: depth 5

## Stack

- **Backend**: Node.js, Express, CORS
- **Frontend**: React 18, Vite, Lucide Icons
- **Port**: Backend 4500, Frontend 5173

## Examples

### Simple site with XML sitemap
```
Domain: example.com
Result: 150 URLs (via sitemap)
Time: ~2s
```

### Site without sitemap (crawling)
```
Domain: gaadibazaar.in
Result: 250+ URLs (via crawl)
Time: ~8-15s
```

### Large site with complex structure
```
Domain: wikipedia.org
Result: 500+ URLs (via sitemap or crawl)
Time: ~5-10s
```

## Troubleshooting

### "Could not discover URLs" or "timeout"
- Domain may require authentication
- Site may be aggressively blocking bots (try another domain)
- Check backend console for error details

### No URLs found but site has pages
- Verify site doesn't require login
- Some pages may be blocked by robots.txt
- Check if links are in HTML or dynamically generated

### Crawl is slow
- Large sites with 500+ pages will take time
- Crawl depth and page limits prevent runaway crawls
- Parallel requests (3-5) help optimize speed

## Performance Notes

- **Sitemaps**: ~1-2 seconds (fastest)
- **Plain crawl**: ~5-15 seconds (depends on site size and depth)
- Requests include realistic Chrome headers to minimize blocking
- Parallel requests accelerate crawling

## Notes

- No external API calls or dependencies
- URLs are deduplicated automatically
- File downloads created in-memory
- All crawling is breadth-first (discovers shallow pages first)
- Existing sitemap parsing behavior preserved for backward compatibility
- No database or authentication required
