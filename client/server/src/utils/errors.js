export class AppError extends Error {
  constructor(message, statusCode = 400, details = null) {
    super(message);
    this.statusCode = statusCode;
    this.details = details;
  }
}

export const asyncHandler = (fn) => (req, res, next) => {
  Promise.resolve(fn(req, res, next)).catch(next);
};

export function assertSupabaseOk(result, fallbackMessage = 'Database operation failed') {
  if (result.error) {
    const err = new AppError(result.error.message || fallbackMessage, 400, {
      code: result.error.code,
      hint: result.error.hint,
    });
    throw err;
  }
  return result.data;
}
