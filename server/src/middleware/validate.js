const ApiError = require('../utils/ApiError');

/**
 * Validates req[source] against a Zod schema and replaces it with the parsed
 * (coerced + stripped) value. Unknown keys are stripped by default.
 */
const validate = (schema, source = 'body') => (req, _res, next) => {
  const result = schema.safeParse(req[source]);
  if (!result.success) {
    const details = result.error.issues.map((i) => ({
      field: i.path.join('.'),
      message: i.message,
    }));
    const summary = details.map((d) => (d.field ? `${d.field}: ${d.message}` : d.message)).join('; ');
    return next(ApiError.badRequest(`Validation failed — ${summary}`, { code: 'VALIDATION_ERROR', details }));
  }
  if (source === 'query') {
    // req.query is a getter in some Express versions; store parsed copy separately.
    req.validatedQuery = result.data;
  } else {
    req[source] = result.data;
  }
  next();
};

module.exports = validate;
