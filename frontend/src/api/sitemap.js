export async function fetchUrls(domain) {
  const response = await fetch('/api/sitemap', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ domain }),
  });

  const data = await response.json();

  if (!response.ok) {
    throw new Error(data.error || 'Failed to extract URLs');
  }

  return data;
}
