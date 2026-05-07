const config = require('../config');

function adminAuth(req, res, next) {
  const key = req.headers['x-api-key'] || req.query.apiKey;
  if (!key || key !== config.admin.apiKey) {
    return res.status(401).json({ error: 'No autorizado' });
  }
  next();
}

module.exports = adminAuth;
