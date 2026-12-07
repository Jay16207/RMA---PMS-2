import { NextFunction, Request, Response } from 'express';
import { env } from '../config/env';
import { AppError } from '../utils/apiResponse';

const SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS']);

export function verifyOriginCsrf(
  req: Request,
  _res: Response,
  next: NextFunction,
): void {
  if (SAFE_METHODS.has(req.method.toUpperCase())) {
    return next();
  }

  const originHeader = req.get('origin');
  const refererHeader = req.get('referer');

  let requestOrigin = originHeader;
  if (!requestOrigin && refererHeader) {
    try {
      requestOrigin = new URL(refererHeader).origin;
    } catch {
      requestOrigin = undefined;
    }
  }

  const normalizedOrigin = requestOrigin?.replace(/\/+$/, '');
  if (!normalizedOrigin || !env.CLIENT_ORIGINS.includes(normalizedOrigin)) {
    return next(
      new AppError(
        403,
        'CSRF_ORIGIN_MISMATCH',
        'Request origin is not permitted for state-changing operations',
      ),
    );
  }

  next();
}
