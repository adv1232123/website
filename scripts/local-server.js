// Local development server (npm start) — serves static files + /api/* routes

'use strict';

const http = require('http');
const fs = require('fs');
const path = require('path');
const { ROOT_DIR, loadDotEnv, handleApiRequest, sendJson } = require('../api/_lib/store');

loadDotEnv();

const PORT = parseInt(process.env.PORT || '3000', 10);

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.webmanifest': 'application/manifest+json; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon'
};

const BLOCKED_PREFIXES = ['/data', '/.git', '/api', '/scripts'];
const BLOCKED_EXACT = new Set([
  '/.env',
  '/.env.example',
  '/.gitignore',
  '/package.json',
  '/package-lock.json',
  '/vercel.json'
]);

function serveStaticFile(reqPath, res) {
  let normalized = path.posix.normalize(reqPath);
  if (normalized === '/') normalized = '/index.html';
  if (normalized === '/admin' || normalized === '/admin/') normalized = '/admin.html';

  const lower = normalized.toLowerCase();
  if (
    BLOCKED_EXACT.has(lower) ||
    lower.startsWith('/.env') ||
    BLOCKED_PREFIXES.some((prefix) => lower === prefix || lower.startsWith(`${prefix}/`))
  ) {
    res.writeHead(403, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('Forbidden');
    return;
  }

  const absPath = path.resolve(ROOT_DIR, '.' + normalized);
  if (!absPath.startsWith(ROOT_DIR + path.sep) && absPath !== ROOT_DIR) {
    res.writeHead(403, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('Forbidden');
    return;
  }

  fs.stat(absPath, (err, stats) => {
    if (err || !stats.isFile()) {
      res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('Not Found');
      return;
    }
    const ext = path.extname(absPath).toLowerCase();
    const contentType = MIME_TYPES[ext] || 'application/octet-stream';
    res.writeHead(200, { 'Content-Type': contentType });
    fs.createReadStream(absPath).pipe(res);
  });
}

const server = http.createServer(async (req, res) => {
  const urlObj = new URL(req.url, `http://${req.headers.host || 'localhost'}`);
  const pathname = urlObj.pathname;

  try {
    if (pathname.startsWith('/api/')) {
      return await handleApiRequest(req, res, pathname);
    }

    if (req.method === 'GET' || req.method === 'HEAD') {
      return serveStaticFile(pathname, res);
    }

    sendJson(res, 405, { error: 'Method not allowed' });
  } catch (err) {
    sendJson(res, err.statusCode || 400, { error: err.message || 'Bad request' });
  }
});

server.listen(PORT, '127.0.0.1', () => {
  console.log(`Sewa Niwas PG server running at http://127.0.0.1:${PORT}/ (Admin: http://127.0.0.1:${PORT}/admin)`);
});
