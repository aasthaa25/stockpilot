const mongoose = require('mongoose');

/** Wraps async route handlers so rejected promises reach the error middleware. */
const asyncHandler = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);

/** Escapes user input before using it inside a RegExp (prevents ReDoS / regex injection). */
const escapeRegex = (str = '') => String(str).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

const toObjectId = (id) => new mongoose.Types.ObjectId(String(id));

const isValidId = (id) => mongoose.Types.ObjectId.isValid(String(id));

module.exports = { asyncHandler, escapeRegex, toObjectId, isValidId };
