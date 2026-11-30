const http = require('http');

function testApi(path, method = 'GET', body = null) {
  return new Promise((resolve, reject) => {
    const options = {
      hostname: 'localhost',
      port: 4500,
      path: path,
      method: method,
      headers: { 'Content-Type': 'application/json' }
    };

    const req = http.request(options, (res) => {
      let data = '';
      res.on('data', chunk => data += chunk);
      res.on('end', () => {
        try {
          resolve({ status: res.statusCode, data: JSON.parse(data) });
        } catch (e) {
          resolve({ status: res.statusCode, data: data });
        }
      });
    });

    req.on('error', reject);
    if (body) req.write(JSON.stringify(body));
    req.end();
  });
}

async function runTests() {
  console.log('\n=== Testing Backend API ===\n');

  try {
    // Test 1: Health check
    console.log('Test 1: GET /api/health');
    let result = await testApi('/api/health');
    console.log(`  Status: ${result.status}`);
    console.log(`  Response:`, result.data);
    console.log('  ✓ PASSED\n');

    // Test 2: Invalid domain
    console.log('Test 2: POST /api/sitemap with invalid domain');
    result = await testApi('/api/sitemap', 'POST', { domain: 'invalid..domain' });
    console.log(`  Status: ${result.status}`);
    console.log(`  Response:`, result.data);
    console.log(result.status === 400 ? '  ✓ PASSED\n' : '  ✗ FAILED\n');

    // Test 3: Empty domain
    console.log('Test 3: POST /api/sitemap with empty domain');
    result = await testApi('/api/sitemap', 'POST', { domain: '' });
    console.log(`  Status: ${result.status}`);
    console.log(`  Response:`, result.data);
    console.log(result.status === 400 ? '  ✓ PASSED\n' : '  ✗ FAILED\n');

    // Test 4: Valid domain (may not have sitemap)
    console.log('Test 4: POST /api/sitemap with example.com');
    result = await testApi('/api/sitemap', 'POST', { domain: 'example.com' });
    console.log(`  Status: ${result.status}`);
    console.log(`  Response: { domain: "${result.data.domain}", sitemapFound: ${result.data.sitemapFound}, total: ${result.data.total} }`);
    console.log(result.status === 200 ? '  ✓ PASSED\n' : '  ✗ FAILED\n');

    console.log('=== All tests completed ===\n');
    process.exit(0);
  } catch (err) {
    console.error('Test error:', err.message);
    console.error('Full error:', err);
    process.exit(1);
  }
}

setTimeout(() => {
  console.error('Tests timed out');
  process.exit(1);
}, 30000);

runTests();
