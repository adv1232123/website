// Shared .env loader, authentication, and config store (Local + Vercel Serverless + Upstash Redis)

'use strict';

const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const {
  getSupabaseCredentials,
  supabaseFetch,
  getEnquiryStorageInfo,
  validateNewEnquiry,
  listEnquiries,
  createEnquiry,
  updateEnquiry,
  deleteEnquiry
} = require('./enquiries');

const SITE_CONFIG_ROW_ID = 'main';

const ROOT_DIR = path.resolve(__dirname, '../..');
const ENV_PATH = path.join(ROOT_DIR, '.env');
const DATA_DIR = path.join(ROOT_DIR, 'data');
const LOCAL_CONFIG_PATH = path.join(DATA_DIR, 'site-config.json');
const DEFAULT_CONFIG = require('../_default-config.json');
const TMP_CONFIG_PATH = '/tmp/sewa-niwas-site-config.json';
const REDIS_KEY = 'sewa_niwas_pg_config';

const SESSION_COOKIE_NAME = 'sewa_admin_session';
const SESSION_TTL_MS = 12 * 60 * 60 * 1000; // 12 hours
const MAX_BODY_BYTES = 256 * 1024; // 256 KB

let envLoaded = false;

function loadDotEnv() {
  if (envLoaded) return;
  envLoaded = true;
  if (!fs.existsSync(ENV_PATH)) return;
  const raw = fs.readFileSync(ENV_PATH, 'utf8');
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

function getRedisCredentials() {
  loadDotEnv();
  const url = process.env.KV_REST_API_URL || process.env.UPSTASH_REDIS_REST_URL;
  const token = process.env.KV_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN;
  if (url && token) {
    return { url: url.replace(/\/+$/, ''), token };
  }
  return null;
}

function getStorageInfo() {
  loadDotEnv();
  if (getSupabaseCredentials()) {
    return { mode: 'supabase', persistent: true };
  }
  if (getRedisCredentials()) {
    return { mode: 'redis', persistent: true };
  }
  if (process.env.VERCEL) {
    return { mode: 'tmp', persistent: false };
  }
  return { mode: 'file', persistent: true };
}

function getSessionSecret() {
  loadDotEnv();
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
  loadDotEnv();
  const cookies = parseCookies(req);
  const token = cookies[SESSION_COOKIE_NAME];
  const session = verifyToken(token);
  if (!session) return null;
  const envUser = process.env.ADMIN_USERNAME;
  if (!envUser || !constantTimeMatch(session.username, envUser)) return null;
  return session;
}

function buildSessionCookie(req, token, maxAgeSec) {
  const isHttps =
    Boolean(process.env.VERCEL) ||
    (req.headers['x-forwarded-proto'] || '').toLowerCase() === 'https';
  const secureFlag = isHttps ? '; Secure' : '';
  return `${SESSION_COOKIE_NAME}=${encodeURIComponent(token)}; HttpOnly; SameSite=Lax; Path=/; Max-Age=${maxAgeSec}${secureFlag}`;
}

function readDefaultConfig() {
  return JSON.parse(JSON.stringify(DEFAULT_CONFIG));
}

async function readConfig() {
  loadDotEnv();
  const sb = getSupabaseCredentials();
  if (sb) {
    try {
      const rows = await supabaseFetch(
        sb,
        `site_config?id=eq.${encodeURIComponent(SITE_CONFIG_ROW_ID)}&select=config`
      );
      if (Array.isArray(rows) && rows[0] && rows[0].config && typeof rows[0].config === 'object') {
        return rows[0].config;
      }
    } catch {
      // Fall back to Redis/file/default if Supabase table is not ready yet
    }
  }

  const redis = getRedisCredentials();
  if (redis) {
    try {
      const resp = await fetch(`${redis.url}/get/${encodeURIComponent(REDIS_KEY)}`, {
        headers: { Authorization: `Bearer ${redis.token}` }
      });
      if (resp.ok) {
        const payload = await resp.json();
        if (payload && payload.result) {
          return typeof payload.result === 'string'
            ? JSON.parse(payload.result)
            : payload.result;
        }
      }
    } catch {
      // Fall back to file/default if Redis fetch fails temporarily
    }
  }

  if (process.env.VERCEL) {
    try {
      if (fs.existsSync(TMP_CONFIG_PATH)) {
        return JSON.parse(fs.readFileSync(TMP_CONFIG_PATH, 'utf8'));
      }
    } catch {
      // ignore
    }
    try {
      if (fs.existsSync(LOCAL_CONFIG_PATH)) {
        return JSON.parse(fs.readFileSync(LOCAL_CONFIG_PATH, 'utf8'));
      }
    } catch {
      // ignore
    }
    return readDefaultConfig();
  }

  try {
    return JSON.parse(fs.readFileSync(LOCAL_CONFIG_PATH, 'utf8'));
  } catch {
    return readDefaultConfig();
  }
}

async function writeConfig(configObj) {
  loadDotEnv();
  const sb = getSupabaseCredentials();
  if (sb) {
    await supabaseFetch(sb, 'site_config?on_conflict=id', {
      method: 'POST',
      headers: { Prefer: 'resolution=merge-duplicates,return=representation' },
      body: { id: SITE_CONFIG_ROW_ID, config: configObj }
    });
    return getStorageInfo();
  }

  const redis = getRedisCredentials();
  if (redis) {
    const resp = await fetch(redis.url, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${redis.token}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify(['SET', REDIS_KEY, JSON.stringify(configObj)])
    });
    if (!resp.ok) {
      throw new Error('Failed to save config to Redis.');
    }
    return getStorageInfo();
  }

  if (process.env.VERCEL) {
    fs.writeFileSync(TMP_CONFIG_PATH, JSON.stringify(configObj, null, 2) + '\n', 'utf8');
    return getStorageInfo();
  }

  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  const tmpPath = `${LOCAL_CONFIG_PATH}.tmp.${process.pid}`;
  fs.writeFileSync(tmpPath, JSON.stringify(configObj, null, 2) + '\n', 'utf8');
  fs.renameSync(tmpPath, LOCAL_CONFIG_PATH);
  return getStorageInfo();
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
  if (req.body && typeof req.body === 'object') {
    return Promise.resolve(req.body);
  }
  if (typeof req.body === 'string') {
    try {
      return Promise.resolve(req.body ? JSON.parse(req.body) : {});
    } catch {
      return Promise.reject(new Error('Invalid JSON payload'));
    }
  }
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

async function handleApiRequest(req, res, pathname) {
  loadDotEnv();

  if (req.method === 'GET' && pathname === '/api/config') {
    const cfg = await readConfig();
    return sendJson(res, 200, cfg);
  }

  if (req.method === 'GET' && pathname === '/api/admin/session') {
    const session = getAuthenticatedAdmin(req);
    if (!session) {
      return sendJson(res, 401, { authenticated: false });
    }
    return sendJson(res, 200, {
      authenticated: true,
      username: session.username,
      storage: getStorageInfo()
    });
  }

  if (req.method === 'POST' && pathname === '/api/admin/login') {
    const envUser = process.env.ADMIN_USERNAME;
    const envPass = process.env.ADMIN_PASSWORD;
    if (!envUser || !envPass) {
      return sendJson(res, 500, {
        error: 'ADMIN_USERNAME and ADMIN_PASSWORD are not configured in environment variables / .env.'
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

    const cookie = buildSessionCookie(req, token, Math.floor(SESSION_TTL_MS / 1000));
    return sendJson(
      res,
      200,
      { authenticated: true, username: envUser, storage: getStorageInfo() },
      { 'Set-Cookie': cookie }
    );
  }

  if (req.method === 'POST' && pathname === '/api/admin/logout') {
    const clearCookie = buildSessionCookie(req, '', 0);
    return sendJson(res, 200, { ok: true }, { 'Set-Cookie': clearCookie });
  }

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
    const storage = await writeConfig(config);
    return sendJson(res, 200, { ok: true, config, storage });
  }

  if (req.method === 'POST' && pathname === '/api/admin/reset') {
    const session = getAuthenticatedAdmin(req);
    if (!session) {
      return sendJson(res, 401, { error: 'Unauthorized. Please log in.' });
    }
    const defaults = readDefaultConfig();
    const storage = await writeConfig(defaults);
    return sendJson(res, 200, { ok: true, config: defaults, storage });
  }

  if (req.method === 'POST' && pathname === '/api/enquiries') {
    const body = await readJsonBody(req);
    const { error, isBot, data } = validateNewEnquiry(body);
    if (isBot) {
      return sendJson(res, 200, { ok: true, success: true });
    }
    if (error) {
      return sendJson(res, 400, { error });
    }
    const created = await createEnquiry(data);
    return sendJson(res, 201, {
      ok: true,
      success: true,
      enquiry: created,
      storage: getEnquiryStorageInfo()
    });
  }

  if (pathname === '/api/admin/enquiries') {
    const session = getAuthenticatedAdmin(req);
    if (!session) {
      return sendJson(res, 401, { error: 'Unauthorized. Please log in.' });
    }

    if (req.method === 'GET') {
      const enquiries = await listEnquiries();
      return sendJson(res, 200, {
        enquiries,
        storage: getEnquiryStorageInfo()
      });
    }

    if (req.method === 'PATCH') {
      const body = await readJsonBody(req);
      const updated = await updateEnquiry(body.id, body);
      return sendJson(res, 200, {
        ok: true,
        enquiry: updated,
        storage: getEnquiryStorageInfo()
      });
    }

    if (req.method === 'DELETE') {
      const urlObj = new URL(req.url, `http://${req.headers.host || 'localhost'}`);
      let id = urlObj.searchParams.get('id');
      if (!id) {
        const body = await readJsonBody(req);
        id = body && body.id;
      }
      await deleteEnquiry(id);
      return sendJson(res, 200, {
        ok: true,
        storage: getEnquiryStorageInfo()
      });
    }

    return sendJson(res, 405, { error: 'Method not allowed.' });
  }

  if (req.method === 'GET' && pathname === '/api/cron/keepalive') {
    const cronSecret = process.env.CRON_SECRET;
    if (cronSecret) {
      const authHeader = req.headers.authorization || '';
      const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7) : '';
      if (!constantTimeMatch(token, cronSecret)) {
        return sendJson(res, 401, { error: 'Unauthorized cron invocation.' });
      }
    }

    const sb = getSupabaseCredentials();
    if (!sb) {
      return sendJson(res, 200, {
        ok: true,
        supabase: 'not_configured',
        timestamp: new Date().toISOString()
      });
    }

    await supabaseFetch(sb, 'enquiries?select=id&limit=1');
    return sendJson(res, 200, {
      ok: true,
      supabase: 'pinged',
      timestamp: new Date().toISOString()
    });
  }

  return sendJson(res, 404, { error: 'API route not found.' });
}

module.exports = {
  ROOT_DIR,
  loadDotEnv,
  handleApiRequest,
  sendJson
};
