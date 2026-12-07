export function notFoundHandler(req, res) {
  res.status(404).json({
    error: `Route not found: ${req.method} ${req.originalUrl}`,
  });
}

export function errorHandler(err, req, res, _next) {
  const statusCode = err.statusCode || 500;
  const isProd = process.env.NODE_ENV === 'production';

  if (statusCode >= 500) {
    console.error(`[API Error] ${req.method} ${req.originalUrl} (${statusCode}):`, {
      message: err.message,
      code: err.code || err.details?.code || undefined,
    });
  }

  res.status(statusCode).json({
    error: statusCode >= 500 && isProd ? 'Internal server error' : err.message,
    ...(err.details && !isProd ? { details: err.details } : {}),
  });
}
