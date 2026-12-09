const origin = new URL(process.argv[2] ?? 'http://127.0.0.1:48770/');
const marker = 'sitemap-system-info';

async function fetchText(url) {
  const response = await fetch(url);
  if (!response.ok) throw new Error(`${response.status} ${url.pathname}`);
  return response.text();
}

const html = await fetchText(origin);
if (!html.includes('<h1>Home</h1>')) throw new Error('The server did not render Home.');

const scripts = [...new Set([...html.matchAll(/<script\b[^>]*\bsrc="([^"]+)"/g)].map((match) => match[1]))];
if (scripts.length === 0) throw new Error('The SSR document referenced no external scripts.');

const results = await Promise.all(scripts.map(async (script) => {
  const url = new URL(script, origin);
  return { path: url.pathname, containsSitemapUI: (await fetchText(url)).includes(marker) };
}));
console.log(JSON.stringify({ route: '/', marker, scripts: results }, null, 2));
const matches = results.filter(({ containsSitemapUI }) => containsSitemapUI);
console.log(matches.length > 0
  ? 'Reproduced: the Home route loads the generated sitemap UI.'
  : 'The Home route excludes the generated sitemap UI.');
