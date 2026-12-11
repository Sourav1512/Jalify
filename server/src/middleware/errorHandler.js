import multer from 'multer';
import { env } from '../config/env.js';
import { AppError } from '../utils/errors.js';

export function notFoundHandler(req, res) {
  res.status(404).json({
    success: false,
    code: 'NOT_FOUND',
    message: `Route ${req.method} ${req.originalUrl} not found.`,
  });
}

export function errorHandler(err, req, res, _next) {
  if (err instanceof multer.MulterError) {
    const msg =
      err.code === 'LIMIT_FILE_SIZE'
        ? `File exceeds the maximum allowed size of ${env.maxUploadSizeMb} MB.`
        : err.message;
    return res.status(400).json({
      success: false,
      code: 'UPLOAD_ERROR',
      message: msg,
    });
  }

  if (err instanceof AppError) {
    return res.status(err.statusCode).json({
      success: false,
      code: err.code,
      message: err.message,
      ...(err.details ? { errors: err.details } : {}),
    });
  }

  if (err?.name === 'ValidationError') {
    const details = Object.values(err.errors || {}).map((e) => ({
      path: e.path,
      message: e.message,
    }));
    return res.status(400).json({
      success: false,
      code: 'MONGOOSE_VALIDATION_ERROR',
      message: 'Submitted data failed validation.',
      errors: details,
    });
  }

  if (err?.code === 11000) {
    return res.status(409).json({
      success: false,
      code: 'DUPLICATE_RESOURCE',
      message: 'A record with this unique value already exists.',
    });
  }

  if (err?.name === 'CastError') {
    return res.status(400).json({
      success: false,
      code: 'INVALID_IDENTIFIER',
      message: 'Invalid resource identifier.',
    });
  }

  if (env.nodeEnv !== 'test') {
    if (req.originalUrl.split('?')[0] === '/api/payments/webhook') {
      console.error('[Webhook Error] Processing failed.');
    } else {
      console.error('[Unhandled Error] Request failed.');
    }
  }

  return res.status(500).json({
    success: false,
    code: 'INTERNAL_SERVER_ERROR',
    message: 'An unexpected error occurred. Please try again.',
  });
}
