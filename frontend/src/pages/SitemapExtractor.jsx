import { useState } from 'react';
import { Copy, Download, ExternalLink, AlertCircle, Loader } from 'lucide-react';
import { fetchUrls } from '../api/sitemap';

export default function SitemapExtractor() {
  const [inputDomain, setInputDomain] = useState('');
  const [results, setResults] = useState(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState(null);

  const filteredUrls = results?.urls?.filter(url =>
    url.toLowerCase().includes(searchQuery.toLowerCase())
  ) || [];

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError(null);
    setResults(null);
    setSearchQuery('');

    if (!inputDomain.trim()) {
      setError('Please enter a domain');
      return;
    }

    setIsLoading(true);
    try {
      const data = await fetchUrls(inputDomain);
      setResults(data);
    } catch (err) {
      setError(err.message || 'Failed to extract URLs');
    } finally {
      setIsLoading(false);
    }
  };

  const copyAllToClipboard = async () => {
    const text = filteredUrls.join('\n');
    try {
      await navigator.clipboard.writeText(text);
      alert('URLs copied to clipboard!');
    } catch (err) {
      alert('Failed to copy to clipboard');
    }
  };

  const downloadAsText = () => {
    const text = filteredUrls.join('\n');
    const blob = new Blob([text], { type: 'text/plain' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${results.domain || 'urls'}.txt`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const downloadAsCSV = () => {
    const csv = 'URL\n' + filteredUrls.map(url => `"${url}"`).join('\n');
    const blob = new Blob([csv], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${results.domain || 'urls'}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div style={{ minHeight: '100vh', background: '#F5F1E8', fontFamily: "'IBM Plex Sans', -apple-system, sans-serif", color: '#0B1929' }}>
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=IBM+Plex+Sans:wght@400;500;600&family=IBM+Plex+Mono:wght@400;500&display=swap');
        * { box-sizing: border-box; }
        input, button { font-family: inherit; }
        a { color: #0066cc; text-decoration: none; }
        a:hover { text-decoration: underline; }
      `}</style>

      {/* Header */}
      <header style={{ background: '#0B1929', borderBottom: '3px double #C9A961', padding: '24px 32px' }}>
        <div style={{ maxWidth: 1200, margin: '0 auto' }}>
          <h1 style={{ margin: 0, fontSize: 24, fontWeight: 600, color: '#F5F1E8' }}>
            Sitemap URL Extractor
          </h1>
          <p style={{ margin: '8px 0 0 0', fontSize: 13, color: '#8B9BAA' }}>
            Discover all URLs from a domain's sitemap
          </p>
        </div>
      </header>

      <main style={{ maxWidth: 1200, margin: '0 auto', padding: '32px' }}>
        {/* Input Section */}
        <form onSubmit={handleSubmit} style={{ marginBottom: 40 }}>
          <div style={{ display: 'flex', gap: 12 }}>
            <input
              type="text"
              placeholder="example.com"
              value={inputDomain}
              onChange={(e) => setInputDomain(e.target.value)}
              autoFocus
              style={{
                flex: 1,
                padding: '12px 16px',
                fontSize: 14,
                border: '1px solid #D1C7B8',
                borderRadius: 6,
                background: '#FEFDFB',
                color: '#0B1929',
              }}
            />
            <button
              type="submit"
              disabled={isLoading}
              style={{
                padding: '12px 24px',
                fontSize: 14,
                fontWeight: 500,
                background: isLoading ? '#8B9BAA' : '#0B1929',
                color: '#F5F1E8',
                border: 'none',
                borderRadius: 6,
                cursor: isLoading ? 'not-allowed' : 'pointer',
                display: 'flex',
                alignItems: 'center',
                gap: 8,
                whiteSpace: 'nowrap',
              }}
            >
              {isLoading ? (
                <>
                  <Loader size={16} style={{ animation: 'spin 1s linear infinite' }} />
                  Extracting...
                </>
              ) : (
                'Get URLs'
              )}
            </button>
          </div>
        </form>

        <style>{`
          @keyframes spin {
            to { transform: rotate(360deg); }
          }
        `}</style>

        {/* Error State */}
        {error && (
          <div style={{
            padding: 16,
            background: '#FEE2E2',
            border: '1px solid #FCA5A5',
            borderRadius: 6,
            marginBottom: 24,
            display: 'flex',
            gap: 12,
            alignItems: 'flex-start',
          }}>
            <AlertCircle size={18} color="#DC2626" style={{ marginTop: 2, flexShrink: 0 }} />
            <div style={{ color: '#991B1B', fontSize: 14, lineHeight: 1.5 }}>
              {error}
            </div>
          </div>
        )}

        {/* Results Section */}
        {results && (
          <div>
            {/* Status */}
            <div style={{
              padding: 16,
              background: results.error ? '#FEE2E2' : (results.sitemapFound ? '#E0F2FE' : '#FEF3C7'),
              border: `1px solid ${results.error ? '#FCA5A5' : (results.sitemapFound ? '#7DD3FC' : '#FCD34D')}`,
              borderRadius: 6,
              marginBottom: 24,
            }}>
              {results.error ? (
                <div style={{ color: '#991B1B', fontSize: 14, fontWeight: 500 }}>
                  ⚠️ {results.error}
                </div>
              ) : results.sitemapFound ? (
                <div style={{ color: '#0C4A6E', fontSize: 14, fontWeight: 500 }}>
                  ✓ Found <strong>{results.total}</strong> URL{results.total !== 1 ? 's' : ''} from {results.domain}
                  <span style={{ fontSize: 12, color: '#0369A1', marginLeft: 8 }}>
                    (via {results.method || 'sitemap'})
                  </span>
                </div>
              ) : (
                <div style={{ color: '#78350F', fontSize: 14, fontWeight: 500 }}>
                  {results.total > 0 ? (
                    <>
                      Found <strong>{results.total}</strong> URL{results.total !== 1 ? 's' : ''} by crawling {results.domain}
                      <span style={{ fontSize: 12, color: '#B45309', marginLeft: 8 }}>
                        (via {results.method === 'crawl-js' ? 'JS rendering' : results.method || 'crawl'})
                      </span>
                      {results.note && <div style={{ fontSize: 12, marginTop: 8 }}>{results.note}</div>}
                    </>
                  ) : (
                    <>No sitemap or crawlable content found for {results.domain}</>
                  )}
                </div>
              )}
            </div>

            {(results.sitemapFound || results.total > 0) && results.total > 0 && (
              <>
                {/* Search Box */}
                <input
                  type="text"
                  placeholder="Filter URLs..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  style={{
                    width: '100%',
                    padding: '12px 16px',
                    fontSize: 14,
                    border: '1px solid #D1C7B8',
                    borderRadius: 6,
                    background: '#FEFDFB',
                    color: '#0B1929',
                    marginBottom: 16,
                  }}
                />

                {/* Action Buttons */}
                <div style={{ display: 'flex', gap: 12, marginBottom: 16, flexWrap: 'wrap' }}>
                  <button
                    onClick={copyAllToClipboard}
                    style={{
                      padding: '8px 16px',
                      fontSize: 13,
                      fontWeight: 500,
                      background: '#F5F1E8',
                      color: '#0B1929',
                      border: '1px solid #D1C7B8',
                      borderRadius: 6,
                      cursor: 'pointer',
                      display: 'flex',
                      alignItems: 'center',
                      gap: 6,
                    }}
                  >
                    <Copy size={14} /> Copy All ({filteredUrls.length})
                  </button>
                  <button
                    onClick={downloadAsText}
                    style={{
                      padding: '8px 16px',
                      fontSize: 13,
                      fontWeight: 500,
                      background: '#F5F1E8',
                      color: '#0B1929',
                      border: '1px solid #D1C7B8',
                      borderRadius: 6,
                      cursor: 'pointer',
                      display: 'flex',
                      alignItems: 'center',
                      gap: 6,
                    }}
                  >
                    <Download size={14} /> Download .txt
                  </button>
                  <button
                    onClick={downloadAsCSV}
                    style={{
                      padding: '8px 16px',
                      fontSize: 13,
                      fontWeight: 500,
                      background: '#F5F1E8',
                      color: '#0B1929',
                      border: '1px solid #D1C7B8',
                      borderRadius: 6,
                      cursor: 'pointer',
                      display: 'flex',
                      alignItems: 'center',
                      gap: 6,
                    }}
                  >
                    <Download size={14} /> Download .csv
                  </button>
                </div>

                {/* URL List */}
                <div style={{
                  border: '1px solid #D1C7B8',
                  borderRadius: 6,
                  background: '#FEFDFB',
                  maxHeight: 'calc(100vh - 500px)',
                  overflowY: 'auto',
                }}>
                  <ul style={{ margin: 0, padding: 0, listStyle: 'none' }}>
                    {filteredUrls.map((url, idx) => (
                      <li
                        key={idx}
                        style={{
                          padding: '12px 16px',
                          borderBottom: idx < filteredUrls.length - 1 ? '1px solid #E5E0D8' : 'none',
                          fontSize: 13,
                          display: 'flex',
                          alignItems: 'center',
                          gap: 8,
                          wordBreak: 'break-word',
                        }}
                      >
                        <a
                          href={url}
                          target="_blank"
                          rel="noopener noreferrer"
                          title={url}
                          style={{ flex: 1, color: '#0066cc', textDecoration: 'none' }}
                        >
                          {url}
                        </a>
                        <ExternalLink size={12} color="#8B9BAA" style={{ flexShrink: 0 }} />
                      </li>
                    ))}
                  </ul>
                </div>

                {searchQuery && filteredUrls.length === 0 && (
                  <div style={{
                    padding: 16,
                    textAlign: 'center',
                    color: '#5C7285',
                    fontSize: 13,
                    marginTop: 16,
                  }}>
                    No URLs match your filter
                  </div>
                )}
              </>
            )}
          </div>
        )}
      </main>
    </div>
  );
}
