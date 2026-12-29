// Enquiry storage and Supabase PostgREST client (with local file / Vercel /tmp fallback)

'use strict';

const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const ROOT_DIR = path.resolve(__dirname, '../..');
const DATA_DIR = path.join(ROOT_DIR, 'data');
const LOCAL_ENQUIRIES_PATH = path.join(DATA_DIR, 'enquiries.json');
const TMP_ENQUIRIES_PATH = '/tmp/sewa-niwas-enquiries.json';

const ENQUIRY_STATUSES = ['new', 'waiting', 'completed', 'finalized'];

function getSupabaseCredentials() {
  const url = process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key =
    process.env.SUPABASE_SERVICE_ROLE_KEY ||
    process.env.SUPABASE_SECRET_KEY ||
    process.env.SUPABASE_ANON_KEY ||
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  if (url && key) {
    return {
      url: url.replace(/\/+$/, ''),
      key,
      isServiceRole: Boolean(
        process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_SECRET_KEY
      )
    };
  }
  return null;
}

function getEnquiryStorageInfo() {
  const sb = getSupabaseCredentials();
  if (sb) {
    return { mode: 'supabase', persistent: true, isServiceRole: sb.isServiceRole };
  }
  if (process.env.VERCEL) {
    return { mode: 'tmp', persistent: false };
  }
  return { mode: 'file', persistent: true };
}

function getFallbackFilePath() {
  return process.env.VERCEL ? TMP_ENQUIRIES_PATH : LOCAL_ENQUIRIES_PATH;
}

function readFallbackEnquiries() {
  const filePath = getFallbackFilePath();
  try {
    if (!fs.existsSync(filePath)) return [];
    const parsed = JSON.parse(fs.readFileSync(filePath, 'utf8'));
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function writeFallbackEnquiries(items) {
  const filePath = getFallbackFilePath();
  const dir = path.dirname(filePath);
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
  const tmpPath = `${filePath}.tmp.${process.pid}`;
  fs.writeFileSync(tmpPath, JSON.stringify(items, null, 2) + '\n', 'utf8');
  fs.renameSync(tmpPath, filePath);
}

async function supabaseFetch(sb, resourcePath, options = {}) {
  const resp = await fetch(`${sb.url}/rest/v1/${resourcePath}`, {
    method: options.method || 'GET',
    headers: {
      apikey: sb.key,
      Authorization: `Bearer ${sb.key}`,
      'Content-Type': 'application/json',
      ...(options.headers || {})
    },
    body: options.body !== undefined ? JSON.stringify(options.body) : undefined
  });

  const text = await resp.text();
  let data = null;
  try {
    data = text ? JSON.parse(text) : null;
  } catch {
    data = null;
  }

  if (!resp.ok) {
    const msg =
      (data && (data.message || data.error_description || data.error || data.hint)) ||
      `Supabase request failed (HTTP ${resp.status})`;
    const err = new Error(msg);
    err.statusCode = resp.status;
    throw err;
  }

  return data;
}

function sanitizeText(val, maxLen) {
  if (typeof val !== 'string') return '';
  return val.trim().slice(0, maxLen);
}

function validateNewEnquiry(input) {
  if (!input || typeof input !== 'object' || Array.isArray(input)) {
    return { error: 'Invalid enquiry payload.' };
  }

  const botcheck = input.botcheck;
  if (botcheck === true || botcheck === 'on' || botcheck === 'true' || botcheck === '1') {
    return { isBot: true };
  }

  const fullName = sanitizeText(input.fullName || input.full_name, 120);
  const phone = sanitizeText(input.phone, 40);
  const email = sanitizeText(input.email, 160);
  const roomType = sanitizeText(input.roomType || input.room_type, 120);
  const message = sanitizeText(input.message, 2000);

  if (!fullName) {
    return { error: 'Please enter your full name.' };
  }

  const phoneDigits = phone.replace(/[^\d]/g, '');
  if (!phone || phoneDigits.length < 7) {
    return { error: 'Please enter a valid phone number.' };
  }

  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return { error: 'Please enter a valid email address.' };
  }

  return {
    data: {
      full_name: fullName,
      phone,
      email,
      room_type: roomType,
      message,
      status: 'new',
      admin_notes: ''
    }
  };
}

function normalizeRow(row) {
  return {
    id: row.id,
    created_at: row.created_at,
    updated_at: row.updated_at,
    full_name: row.full_name || '',
    phone: row.phone || '',
    email: row.email || '',
    room_type: row.room_type || '',
    message: row.message || '',
    status: ENQUIRY_STATUSES.includes(row.status) ? row.status : 'new',
    admin_notes: row.admin_notes || ''
  };
}

async function listEnquiries() {
  const sb = getSupabaseCredentials();
  if (sb) {
    const rows = await supabaseFetch(sb, 'enquiries?select=*&order=created_at.desc');
    return Array.isArray(rows) ? rows.map(normalizeRow) : [];
  }

  const local = readFallbackEnquiries();
  local.sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());
  return local.map(normalizeRow);
}

async function createEnquiry(record) {
  const sb = getSupabaseCredentials();
  if (sb) {
    const rows = await supabaseFetch(sb, 'enquiries', {
      method: 'POST',
      headers: { Prefer: 'return=representation' },
      body: record
    });
    const created = Array.isArray(rows) ? rows[0] : rows;
    return normalizeRow(created || record);
  }

  const now = new Date().toISOString();
  const item = normalizeRow({
    id: crypto.randomUUID(),
    created_at: now,
    updated_at: now,
    ...record
  });
  const list = readFallbackEnquiries();
  list.unshift(item);
  writeFallbackEnquiries(list);
  return item;
}

async function updateEnquiry(id, updates) {
  if (!id || typeof id !== 'string') {
    const err = new Error('Enquiry id is required.');
    err.statusCode = 400;
    throw err;
  }

  const patch = {};
  if (updates.status !== undefined) {
    if (!ENQUIRY_STATUSES.includes(updates.status)) {
      const err = new Error(`Invalid status. Must be one of: ${ENQUIRY_STATUSES.join(', ')}`);
      err.statusCode = 400;
      throw err;
    }
    patch.status = updates.status;
  }

  if (updates.adminNotes !== undefined || updates.admin_notes !== undefined) {
    const rawNotes = updates.adminNotes !== undefined ? updates.adminNotes : updates.admin_notes;
    patch.admin_notes = sanitizeText(String(rawNotes || ''), 2000);
  }

  if (Object.keys(patch).length === 0) {
    const err = new Error('No valid fields to update.');
    err.statusCode = 400;
    throw err;
  }

  const sb = getSupabaseCredentials();
  if (sb) {
    const rows = await supabaseFetch(
      sb,
      `enquiries?id=eq.${encodeURIComponent(id)}`,
      {
        method: 'PATCH',
        headers: { Prefer: 'return=representation' },
        body: patch
      }
    );
    if (!Array.isArray(rows) || rows.length === 0) {
      const err = new Error('Enquiry not found.');
      err.statusCode = 404;
      throw err;
    }
    return normalizeRow(rows[0]);
  }

  const list = readFallbackEnquiries();
  const idx = list.findIndex((item) => item.id === id);
  if (idx === -1) {
    const err = new Error('Enquiry not found.');
    err.statusCode = 404;
    throw err;
  }

  list[idx] = {
    ...list[idx],
    ...patch,
    updated_at: new Date().toISOString()
  };
  writeFallbackEnquiries(list);
  return normalizeRow(list[idx]);
}

async function deleteEnquiry(id) {
  if (!id || typeof id !== 'string') {
    const err = new Error('Enquiry id is required.');
    err.statusCode = 400;
    throw err;
  }

  const sb = getSupabaseCredentials();
  if (sb) {
    const rows = await supabaseFetch(
      sb,
      `enquiries?id=eq.${encodeURIComponent(id)}`,
      {
        method: 'DELETE',
        headers: { Prefer: 'return=representation' }
      }
    );
    if (!Array.isArray(rows) || rows.length === 0) {
      const err = new Error('Enquiry not found.');
      err.statusCode = 404;
      throw err;
    }
    return true;
  }

  const list = readFallbackEnquiries();
  const next = list.filter((item) => item.id !== id);
  if (next.length === list.length) {
    const err = new Error('Enquiry not found.');
    err.statusCode = 404;
    throw err;
  }
  writeFallbackEnquiries(next);
  return true;
}

module.exports = {
  ENQUIRY_STATUSES,
  getSupabaseCredentials,
  supabaseFetch,
  getEnquiryStorageInfo,
  validateNewEnquiry,
  listEnquiries,
  createEnquiry,
  updateEnquiry,
  deleteEnquiry
};
