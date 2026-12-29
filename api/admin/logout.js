'use strict';

const { handleApiRequest, sendJson } = require('../_lib/store');

module.exports = async (req, res) => {
  try {
    await handleApiRequest(req, res, '/api/admin/logout');
  } catch (err) {
    sendJson(res, 500, { error: err.message || 'Server error' });
  }
};
