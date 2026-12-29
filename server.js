// Sewa Niwas PG — Node.js Server & Admin Config API
// Reads ADMIN_USERNAME, ADMIN_PASSWORD, SESSION_SECRET, and PORT from .env

'use strict';

const http = require('http');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const ROOT_DIR = __dirname;
const ENV_PATH = path.join(ROOT_DIR, '.env');
const DATA_DIR = path.join(ROOT_DIR, 'data');
const CONFIG_PATH = path.join(DATA_DIR, 'site-config.json');
const DEFAULT_CONFIG_PATH = path.join(DATA_DIR, 'default-config.json');

/**
 * Load key=value pairs from .env into process.env without overriding existing env vars.
 */
function loadDotEnv(filePath) {
  if (!fs.existsSync(filePath)) return;
  const raw = fs.readFileSync(filePath, 'utf8');
  for (const line of raw.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const eqIndex = trimmed.indexOf('=');
    if (eqIndex <= 0) continue;
    const key = trimmed.slice(0, eqIndex).trim();
    let value = trimmed.slice(eqIndex + 1).trim();
    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1);
    }
    if (process.env[key] === undefined) {
      process.env[key] = value;
    }
  }
}

loadDotEnv(ENV_PATH);

const PORT = parseInt(process.env.PORT || '3000', 10);
const SESSION_COOKIE_NAME = 'sewa_admin_session';
const SESSION_TTL_MS = 12 * 60 * 60 * 1000; // 12 hours
const MAX_BODY_BYTES = 256 * 1024; // 256 KB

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

// Paths that must never be served via static file handler
const BLOCKED_PREFIXES = ['/data', '/.git'];
const BLOCKED_EXACT = new Set([
  '/.env',
  '/.env.example',
  '/.gitignore',
  '/server.js',
  '/package.json',
  '/package-lock.json'
]);

function getSessionSecret() {
  return process.env.SESSION_SECRET || crypto.createHash('sha256').update(ROOT_DIR).digest('hex');
}

function constantTimeMatch(input, expected) {
  if (typeof input !== 'string' || typeof expected !== 'string' || !expected) {
    return false;
  }
  const hashA = crypto.createHash('sha256').update(input).digest();
  const hashB = crypto.createHash('sha256').update(expected).digest();
  return crypto.timingSafeEqual(hashA, hashB);
}

function signToken(payloadObj) {
  const payload = Buffer.from(JSON.stringify(payloadObj), 'utf8').toString('base64url');
  const sig = crypto
    .createHmac('sha256', getSessionSecret())
    .update(payload)
    .digest('base64url');
  return `${payload}.${sig}`;
}

function verifyToken(token) {
  if (!token || typeof token !== 'string') return null;
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [payload, sig] = parts;
  const expectedSig = crypto
    .createHmac('sha256', getSessionSecret())
    .update(payload)
    .digest('base64url');
  if (!constantTimeMatch(sig, expectedSig)) return null;
  try {
    const parsed = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8'));
    if (!parsed || !parsed.username || !parsed.exp || Date.now() > parsed.exp) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

function parseCookies(req) {
  const header = req.headers.cookie;
  const out = {};
  if (!header) return out;
  for (const pair of header.split(';')) {
    const idx = pair.indexOf('=');
    if (idx <= 0) continue;
    const k = pair.slice(0, idx).trim();
    const v = pair.slice(idx + 1).trim();
    try {
      out[k] = decodeURIComponent(v);
    } catch {
      out[k] = v;
    }
  }
  return out;
}

function getAuthenticatedAdmin(req) {
  const cookies = parseCookies(req);
  const token = cookies[SESSION_COOKIE_NAME];
  const session = verifyToken(token);
  if (!session) return null;
  const envUser = process.env.ADMIN_USERNAME;
  if (!envUser || !constantTimeMatch(session.username, envUser)) return null;
  return session;
}

function sendJson(res, statusCode, data, extraHeaders = {}) {
  const body = JSON.stringify(data);
  res.writeHead(statusCode, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
    ...extraHeaders
  });
  res.end(body);
}

function readJsonBody(req) {
  return new Promise((resolve, reject) => {
    let size = 0;
    const chunks = [];
    req.on('data', (chunk) => {
      size += chunk.length;
      if (size > MAX_BODY_BYTES) {
        reject(new Error('Payload too large'));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => {
      try {
        const text = Buffer.concat(chunks).toString('utf8');
        resolve(text ? JSON.parse(text) : {});
      } catch {
        reject(new Error('Invalid JSON payload'));
      }
    });
    req.on('error', reject);
  });
}

function readConfig() {
  try {
    return JSON.parse(fs.readFileSync(CONFIG_PATH, 'utf8'));
  } catch {
    return JSON.parse(fs.readFileSync(DEFAULT_CONFIG_PATH, 'utf8'));
  }
}

function writeConfigAtomically(configObj) {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  const tmpPath = `${CONFIG_PATH}.tmp.${process.pid}`;
  fs.writeFileSync(tmpPath, JSON.stringify(configObj, null, 2) + '\n', 'utf8');
  fs.renameSync(tmpPath, CONFIG_PATH);
}

function validateAndSanitizeConfig(input) {
  if (!input || typeof input !== 'object' || Array.isArray(input)) {
    return { error: 'Config must be a JSON object.' };
  }
  const requiredKeys = ['banner', 'timings', 'contact', 'hero', 'rooms', 'terms', 'faqs'];
  for (const key of requiredKeys) {
    if (!(key in input)) {
      return { error: `Missing config section: ${key}` };
    }
  }
  if (!Array.isArray(input.rooms) || input.rooms.length === 0) {
    return { error: 'At least one room entry is required.' };
  }
  if (!Array.isArray(input.faqs)) {
    return { error: 'FAQs must be an array.' };
  }
  return { config: input };
}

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
    // Public read endpoint for dynamic website data
    if (req.method === 'GET' && pathname === '/api/config') {
      return sendJson(res, 200, readConfig());
    }

    // Admin session check
    if (req.method === 'GET' && pathname === '/api/admin/session') {
      const session = getAuthenticatedAdmin(req);
      if (!session) {
        return sendJson(res, 401, { authenticated: false });
      }
      return sendJson(res, 200, { authenticated: true, username: session.username });
    }

    // Admin login verified strictly against .env credentials
    if (req.method === 'POST' && pathname === '/api/admin/login') {
      const envUser = process.env.ADMIN_USERNAME;
      const envPass = process.env.ADMIN_PASSWORD;
      if (!envUser || !envPass) {
        return sendJson(res, 500, {
          error: 'ADMIN_USERNAME and ADMIN_PASSWORD are not configured in .env.'
        });
      }

      const body = await readJsonBody(req);
      const userMatch = constantTimeMatch(body.username, envUser);
      const passMatch = constantTimeMatch(body.password, envPass);

      if (!userMatch || !passMatch) {
        return sendJson(res, 401, { error: 'Invalid username or password.' });
      }

      const token = signToken({
        username: envUser,
        exp: Date.now() + SESSION_TTL_MS
      });

      const cookie = `${SESSION_COOKIE_NAME}=${encodeURIComponent(token)}; HttpOnly; SameSite=Lax; Path=/; Max-Age=${Math.floor(SESSION_TTL_MS / 1000)}`;
      return sendJson(
        res,
        200,
        { authenticated: true, username: envUser },
        { 'Set-Cookie': cookie }
      );
    }

    // Admin logout
    if (req.method === 'POST' && pathname === '/api/admin/logout') {
      const clearCookie = `${SESSION_COOKIE_NAME}=; HttpOnly; SameSite=Lax; Path=/; Max-Age=0`;
      return sendJson(res, 200, { ok: true }, { 'Set-Cookie': clearCookie });
    }

    // Admin update config
    if (req.method === 'PUT' && pathname === '/api/admin/config') {
      const session = getAuthenticatedAdmin(req);
      if (!session) {
        return sendJson(res, 401, { error: 'Unauthorized. Please log in.' });
      }
      const body = await readJsonBody(req);
      const { error, config } = validateAndSanitizeConfig(body);
      if (error) {
        return sendJson(res, 400, { error });
      }
      writeConfigAtomically(config);
      return sendJson(res, 200, { ok: true, config });
    }

    // Admin reset to default config
    if (req.method === 'POST' && pathname === '/api/admin/reset') {
      const session = getAuthenticatedAdmin(req);
      if (!session) {
        return sendJson(res, 401, { error: 'Unauthorized. Please log in.' });
      }
      const defaults = JSON.parse(fs.readFileSync(DEFAULT_CONFIG_PATH, 'utf8'));
      writeConfigAtomically(defaults);
      return sendJson(res, 200, { ok: true, config: defaults });
    }

    // Static files
    if (req.method === 'GET' || req.method === 'HEAD') {
      return serveStaticFile(pathname, res);
    }

    sendJson(res, 405, { error: 'Method not allowed' });
  } catch (err) {
    sendJson(res, 400, { error: err.message || 'Bad request' });
  }
});

server.listen(PORT, '127.0.0.1', () => {
  console.log(`Sewa Niwas PG server running at http://127.0.0.1:${PORT}/ (Admin: http://127.0.0.1:${PORT}/admin)`);
});
