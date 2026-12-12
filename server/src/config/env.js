const crypto = require('crypto');
require('dotenv').config({ quiet: true });

const NODE_ENV = process.env.NODE_ENV || 'development';

let JWT_SECRET = process.env.JWT_SECRET;
if (!JWT_SECRET) {
  if (NODE_ENV === 'production') {
    throw new Error('JWT_SECRET must be set in production');
  }
  // Ephemeral secret for local/dev/test use only. Tokens are invalidated on restart.
  JWT_SECRET = crypto.randomBytes(48).toString('hex');
  if (NODE_ENV !== 'test') {
    console.warn('[env] JWT_SECRET not set — using an ephemeral development secret.');
  }
}

module.exports = {
  NODE_ENV,
  isTest: NODE_ENV === 'test',
  PORT: Number(process.env.PORT) || 5000,
  MONGODB_URI: process.env.MONGODB_URI || '',
  USE_MEMORY_DB: String(process.env.USE_MEMORY_DB || '').toLowerCase() === 'true',
  JWT_SECRET,
  JWT_EXPIRES_IN: process.env.JWT_EXPIRES_IN || '1d',
  CLIENT_URL: process.env.CLIENT_URL || 'http://localhost:5173',
};
