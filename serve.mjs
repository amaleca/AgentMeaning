import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
for (const [i, site] of ['studio', 'commerce', 'payments'].entries())
  createServer(async (req, res) => {
    const path = req.url.split('?')[0];
    if (!/^\/[\w./-]*$/.test(path) || path.includes('..') || !['GET', 'HEAD'].includes(req.method))
      return res.writeHead(400).end();
    try {
      const bytes = await readFile('dist/' + site + (path === '/' ? '/index.html' : path));
      if (['/agent-manifest.json', '/' + site + '.network.json', '/links.json'].includes(path))
        res.setHeader('Access-Control-Allow-Origin', '*');
      res.setHeader(
        'Content-Type',
        {
          js: 'text/javascript',
          mjs: 'text/javascript',
          css: 'text/css',
          html: 'text/html',
          json: 'application/json',
        }[path === '/' ? 'html' : path.split('.').pop()] || 'text/plain',
      );
      res.setHeader('Cache-Control', 'no-store');
      res.setHeader('Referrer-Policy', 'no-referrer');
      res.end(bytes);
    } catch {
      res.writeHead(404).end();
    }
  }).listen(8393 + i, '127.0.0.1', () => console.log(site, 8393 + i));
