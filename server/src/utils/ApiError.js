class ApiError extends Error {
  constructor(statusCode, message, { code, details } = {}) {
    super(message);
    this.statusCode = statusCode;
    this.code = code;
    this.details = details;
  }

  static badRequest(msg, opts) { return new ApiError(400, msg, { code: 'BAD_REQUEST', ...opts }); }
  static unauthorized(msg = 'Authentication required') { return new ApiError(401, msg, { code: 'UNAUTHORIZED' }); }
  static forbidden(msg = 'You do not have permission to perform this action') { return new ApiError(403, msg, { code: 'FORBIDDEN' }); }
  static notFound(msg = 'Resource not found') { return new ApiError(404, msg, { code: 'NOT_FOUND' }); }
  static conflict(msg, opts) { return new ApiError(409, msg, { code: 'CONFLICT', ...opts }); }
}

module.exports = ApiError;
