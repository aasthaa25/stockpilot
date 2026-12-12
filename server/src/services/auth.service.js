const jwt = require('jsonwebtoken');
const User = require('../models/User');
const ApiError = require('../utils/ApiError');
const { JWT_SECRET, JWT_EXPIRES_IN } = require('../config/env');

const signToken = (user) =>
  jwt.sign({ sub: String(user._id), role: user.role }, JWT_SECRET, { expiresIn: JWT_EXPIRES_IN });

/**
 * Public self-registration always creates a Staff account. Only an Admin can
 * elevate roles (see user.controller) — clients can never self-assign Admin.
 */
async function register({ name, email, password }) {
  if (await User.exists({ email })) {
    throw ApiError.conflict('An account with this email already exists', { code: 'EMAIL_TAKEN' });
  }
  const user = await User.create({ name, email, password, role: 'staff' });
  return { user, token: signToken(user) };
}

async function login({ email, password }) {
  const user = await User.findOne({ email }).select('+password');
  // Same message for unknown email and wrong password (no account enumeration).
  if (!user || !(await user.comparePassword(password))) {
    throw new ApiError(401, 'Invalid email or password', { code: 'INVALID_CREDENTIALS' });
  }
  if (!user.isActive) throw new ApiError(403, 'This account has been disabled. Contact an administrator.', { code: 'ACCOUNT_DISABLED' });
  user.lastLoginAt = new Date();
  await user.save({ validateBeforeSave: false });
  return { user, token: signToken(user) };
}

module.exports = { register, login, signToken };
