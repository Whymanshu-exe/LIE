function validate(schema) {
  return (req, res, next) => {
    const source = {
      body: req.body ?? {},
      params: req.params ?? {},
      query: req.query ?? {}
    };
    const result = schema.safeParse(source);

    if (!result.success) {
      return res.status(400).json({
        success: false,
        message: 'Request validation failed.',
        error: {
          code: 'VALIDATION_ERROR',
          details: result.error.issues.map((issue) => ({
            field: issue.path.join('.'),
            message: issue.message
          }))
        }
      });
    }

    req.validated = result.data;
    return next();
  };
}

module.exports = validate;
