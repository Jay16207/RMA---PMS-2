import { NextFunction, Request, Response } from 'express';
import { prisma } from '../config/prisma';
import { AppError } from '../utils/apiResponse';
import { ACCESS_COOKIE_NAME, verifyAccessToken } from '../utils/jwt';

export const SAFE_USER_SELECT = {
  id: true,
  userCode: true,
  fullName: true,
  initials: true,
  email: true,
  role: true,
  isActive: true,
} as const;

export async function requireAuth(
  req: Request,
  _res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const token = req.cookies?.[ACCESS_COOKIE_NAME] as string | undefined;
    if (!token) {
      return next(new AppError(401, 'UNAUTHORIZED', 'Authentication required'));
    }

    let payload;
    try {
      payload = verifyAccessToken(token);
    } catch {
      return next(new AppError(401, 'TOKEN_EXPIRED', 'Session expired or invalid'));
    }

    const user = await prisma.user.findUnique({
      where: { id: payload.sub },
      select: SAFE_USER_SELECT,
    });

    if (!user || !user.isActive) {
      return next(new AppError(401, 'UNAUTHORIZED', 'User account is inactive or missing'));
    }

    req.user = user;
    next();
  } catch (err) {
    next(err);
  }
}
