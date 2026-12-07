import { NextFunction, Request, Response } from 'express';
import { Prisma } from '@prisma/client';
import { ZodError } from 'zod';
import { env } from '../config/env';
import { AppError, sendError } from '../utils/apiResponse';
import { logger } from '../utils/logger';

export function notFoundHandler(_req: Request, res: Response): Response {
  return sendError(res, 404, 'NOT_FOUND', 'Requested endpoint does not exist');
}

export function errorHandler(
  err: unknown,
  _req: Request,
  res: Response,
  _next: NextFunction,
): Response {
  if (err instanceof AppError) {
    return sendError(res, err.statusCode, err.code, err.message);
  }

  if (err instanceof ZodError) {
    const firstIssue = err.issues[0];
    const fieldPath = firstIssue?.path?.length ? `${firstIssue.path.join('.')}: ` : '';
    const message = firstIssue ? `${fieldPath}${firstIssue.message}` : 'Invalid request input';
    return sendError(res, 400, 'VALIDATION_ERROR', message);
  }

  if (err instanceof SyntaxError && 'body' in err) {
    return sendError(res, 400, 'INVALID_JSON', 'Malformed JSON request body');
  }

  if (err instanceof Prisma.PrismaClientKnownRequestError) {
    if (err.code === 'P2002') {
      return sendError(res, 409, 'DUPLICATE_RESOURCE', 'A record with this unique value already exists');
    }
    if (err.code === 'P2025') {
      return sendError(res, 404, 'NOT_FOUND', 'Requested record was not found');
    }
  }

  logger.error({ err }, 'Unhandled server error');

  const message = env.isProduction
    ? 'An unexpected internal server error occurred'
    : err instanceof Error
      ? err.message
      : 'Internal server error';

  return sendError(res, 500, 'INTERNAL_SERVER_ERROR', message);
}
