const express = require('express');
const cors = require('cors');
const { discoverAllUrls } = require('./services/sitemap');

const app = express();
app.use(cors());
app.use(express.json());

// Health check
app.get('/api/health', (req, res) => {
  res.json({ status: 'ok' });
});

// POST /api/sitemap - Extract URLs from domain sitemap
app.post('/api/sitemap', async (req, res) => {
  try {
    const { domain } = req.body;

    // Validate input
    if (!domain || typeof domain !== 'string' || !domain.trim()) {
      return res.status(400).json({ error: 'Domain is required' });
    }

    let normalizedDomain = domain.trim();

    // Add https:// if no protocol
    if (!normalizedDomain.startsWith('http://') && !normalizedDomain.startsWith('https://')) {
      normalizedDomain = 'https://' + normalizedDomain;
    }

    // Validate URL
    let baseUrl;
    try {
      baseUrl = new URL(normalizedDomain);
    } catch (err) {
      return res.status(400).json({ error: `Invalid domain: ${err.message}` });
    }

    // Discover URLs
    const result = await discoverAllUrls(baseUrl.href);

    // Return response
    res.json({
      domain: baseUrl.hostname,
      sitemapFound: result.sitemapFound,
      total: result.urls.length,
      urls: result.urls,
      method: result.method || 'none',
      error: result.error || null,
      note: result.note || null,
    });
  } catch (err) {
    console.error('Error discovering URLs:', err);
    res.status(500).json({ error: `Failed to discover URLs: ${err.message}` });
  }
});

// Error handling middleware
app.use((err, req, res, next) => {
  console.error('Error:', err);
  res.status(500).json({ error: err.message || 'Internal server error' });
});

const PORT = process.env.PORT || 4500;
app.listen(PORT, () => {
  console.log('╔' + '═'.repeat(58) + '╗');
  console.log('║' + ' '.repeat(58) + '║');
  console.log('║  Sitemap URL Extractor — Backend'.padEnd(58) + '║');
  console.log('║' + ' '.repeat(58) + '║');
  console.log('║  API running at: http://localhost:' + PORT.toString().padEnd(21) + '║');
  console.log('║  POST /api/sitemap - Extract URLs from domain'.padEnd(59) + '║');
  console.log('║  GET /api/health - Health check'.padEnd(59) + '║');
  console.log('║' + ' '.repeat(58) + '║');
  console.log('╚' + '═'.repeat(58) + '╝');
});
