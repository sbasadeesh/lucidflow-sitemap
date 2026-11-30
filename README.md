# Sitemap URL Extractor

A minimal tool to discover and extract all URLs from a domain's sitemap.

## Features

- Enter a domain name to discover all URLs from its sitemap
- Filter/search the extracted URLs
- Copy all URLs to clipboard or download as .txt or .csv
- Clean, minimal web UI
- No database or authentication required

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

This starts the Express API server on `http://localhost:4500`.

### Start Frontend (in a new terminal)
```bash
cd frontend
npm run dev
```

This starts the Vite dev server on `http://localhost:5173` and opens your browser.

The frontend is configured to proxy `/api` requests to the backend via Vite's development server, so CORS is handled automatically.

## Usage

1. Enter a domain (e.g., `example.com` or `https://example.com`)
2. Click "Get URLs" or press Enter
3. View all discovered URLs in the results
4. Use the filter box to search URLs
5. Copy all URLs or download them as .txt or .csv

## API

### POST /api/sitemap

**Request:**
```json
{
  "domain": "example.com"
}
```

**Response (200 OK):**
```json
{
  "domain": "example.com",
  "sitemapFound": true,
  "total": 42,
  "urls": ["https://example.com/page1", "https://example.com/page2", ...]
}
```

**Response (400 Bad Request):**
```json
{
  "error": "Invalid domain: ..."
}
```

**Response (500 Internal Server Error):**
```json
{
  "error": "Failed to discover URLs: ..."
}
```

### GET /api/health

Returns:
```json
{
  "status": "ok"
}
```

## Stack

- **Backend**: Node.js, Express, CORS
- **Frontend**: React 18, Vite, Lucide Icons
- **Port**: Backend 4500, Frontend 5173

## Notes

- The tool uses the existing `backend/src/services/sitemap.js` to discover URLs
- URLs are deduplicated automatically
- File downloads are created in-memory and triggered in the browser
- The backend fetches URLs with a 15-second timeout per request
- Maximum recursion depth for sitemap parsing is 5 levels
