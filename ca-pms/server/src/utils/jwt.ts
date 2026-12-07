import crypto from 'node:crypto';
import { Response } from 'express';
import jwt from 'jsonwebtoken';
import { UserRole } from '@prisma/client';
import { env } from '../config/env';

export const ACCESS_COOKIE_NAME = 'ca_pms_access';
export const REFRESH_COOKIE_NAME = 'ca_pms_refresh';

export const ACCESS_TOKEN_TTL_MS = 15 * 60 * 1000; // 15 minutes
export const REFRESH_TOKEN_TTL_MS = 7 * 24 * 60 * 60 * 1000; // 7 days

export interface AccessTokenPayload {
  sub: string;
  userCode: string;
  role: UserRole;
  type: 'access';
}

export interface RefreshTokenPayload {
  sub: string;
  jti: string;
  type: 'refresh';
}

export function signAccessToken(user: {
  id: string;
  userCode: string;
  role: UserRole;
}): string {
  const payload: AccessTokenPayload = {
    sub: user.id,
    userCode: user.userCode,
    role: user.role,
    type: 'access',
  };
  return jwt.sign(payload, env.JWT_ACCESS_SECRET, { expiresIn: '15m' });
}

export function signRefreshToken(userId: string): {
  token: string;
  jti: string;
  expiresAt: Date;
} {
  const jti = crypto.randomUUID();
  const payload: RefreshTokenPayload = {
    sub: userId,
    jti,
    type: 'refresh',
  };
  const token = jwt.sign(payload, env.JWT_REFRESH_SECRET, { expiresIn: '7d' });
  const expiresAt = new Date(Date.now() + REFRESH_TOKEN_TTL_MS);
  return { token, jti, expiresAt };
}

export function verifyAccessToken(token: string): AccessTokenPayload {
  const decoded = jwt.verify(token, env.JWT_ACCESS_SECRET) as AccessTokenPayload;
  if (!decoded || decoded.type !== 'access' || !decoded.sub) {
    throw new Error('Invalid access token');
  }
  return decoded;
}

export function verifyRefreshToken(token: string): RefreshTokenPayload {
  const decoded = jwt.verify(token, env.JWT_REFRESH_SECRET) as RefreshTokenPayload;
  if (!decoded || decoded.type !== 'refresh' || !decoded.sub || !decoded.jti) {
    throw new Error('Invalid refresh token');
  }
  return decoded;
}

export function hashToken(rawToken: string): string {
  return crypto.createHash('sha256').update(rawToken).digest('hex');
}

export function setAuthCookies(
  res: Response,
  accessToken: string,
  refreshToken: string,
): void {
  const baseOptions = {
    httpOnly: true,
    sameSite: env.cookieSameSite,
    path: '/',
    secure: env.cookieSecure,
  };

  res.cookie(ACCESS_COOKIE_NAME, accessToken, {
    ...baseOptions,
    maxAge: ACCESS_TOKEN_TTL_MS,
  });

  res.cookie(REFRESH_COOKIE_NAME, refreshToken, {
    ...baseOptions,
    maxAge: REFRESH_TOKEN_TTL_MS,
  });
}

export function clearAuthCookies(res: Response): void {
  const clearOptions = {
    httpOnly: true,
    sameSite: env.cookieSameSite,
    path: '/',
    secure: env.cookieSecure,
  };

  res.clearCookie(ACCESS_COOKIE_NAME, clearOptions);
  res.clearCookie(REFRESH_COOKIE_NAME, clearOptions);
}
