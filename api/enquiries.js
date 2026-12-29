'use strict';

const { handleApiRequest, sendJson } = require('./_lib/store');

module.exports = async (req, res) => {
  try {
    await handleApiRequest(req, res, '/api/enquiries');
  } catch (err) {
    sendJson(res, err.statusCode || 500, { error: err.message || 'Server error' });
  }
};
