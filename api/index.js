// Vercel Serverless Function entrypoint for /api/*

'use strict';

const { handleApiRequest, sendJson } = require('./_lib/store');

module.exports = async (req, res) => {
  try {
    const urlObj = new URL(req.url, `http://${req.headers.host || 'localhost'}`);
    await handleApiRequest(req, res, urlObj.pathname);
  } catch (err) {
    sendJson(res, 400, { error: err.message || 'Bad request' });
  }
};
