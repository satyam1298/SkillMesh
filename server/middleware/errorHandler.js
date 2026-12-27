export function notFoundHandler(req, res) {
  res.status(404).json({
    error: `Route not found: ${req.method} ${req.originalUrl}`,
  });
}

export function errorHandler(err, _req, res, _next) {
  if (err?.code === 11000) {
    const field = Object.keys(err.keyPattern || {})[0] || 'field';
    res.status(409).json({
      error: `A record with this ${field} already exists.`,
    });
    return;
  }

  if (err?.name === 'ValidationError') {
    const firstMessage = Object.values(err.errors || {})[0]?.message;
    res.status(400).json({
      error: firstMessage || 'Validation failed.',
    });
    return;
  }

  if (err?.name === 'CastError') {
    res.status(400).json({
      error: `Invalid ${err.path || 'identifier'} format.`,
    });
    return;
  }

  const statusCode = err?.statusCode || 500;
  const message = statusCode >= 500 ? 'Something went wrong on the server.' : err.message;

  if (statusCode >= 500 && process.env.NODE_ENV !== 'test') {
    console.error('[server error]', err);
  }

  res.status(statusCode).json({
    error: message,
    ...(err?.details ? { details: err.details } : {}),
  });
}
