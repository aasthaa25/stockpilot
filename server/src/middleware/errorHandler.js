const mongoose = require('mongoose');
const ApiError = require('../utils/ApiError');
const { isTest, NODE_ENV } = require('../config/env');

const notFound = (req, _res, next) => next(ApiError.notFound(`Route not found: ${req.method} ${req.originalUrl}`));

// eslint-disable-next-line no-unused-vars
const errorHandler = (err, _req, res, _next) => {
  let error = err;

  if (err instanceof mongoose.Error.ValidationError) {
    const details = Object.values(err.errors).map((e) => ({ field: e.path, message: e.message }));
    error = ApiError.badRequest('Validation failed', { code: 'VALIDATION_ERROR', details });
  } else if (err instanceof mongoose.Error.CastError) {
    error = ApiError.badRequest(`Invalid value for ${err.path}`);
  } else if (err && err.code === 11000) {
    const field = Object.keys(err.keyValue || {})[0] || 'field';
    error = ApiError.conflict(`A record with this ${field} already exists`, { code: 'DUPLICATE_KEY' });
  } else if (err && err.type === 'entity.parse.failed') {
    error = ApiError.badRequest('Malformed JSON body');
  } else if (!(err instanceof ApiError)) {
    if (!isTest) console.error(err);
    error = new ApiError(500, 'Something went wrong on our side. Please try again.', { code: 'INTERNAL_ERROR' });
  }

  const body = { success: false, error: { message: error.message, code: error.code } };
  if (error.details) body.error.details = error.details;
  if (NODE_ENV === 'development' && error.statusCode === 500) body.error.stack = err.stack;

  res.status(error.statusCode || 500).json(body);
};

module.exports = { notFound, errorHandler };
