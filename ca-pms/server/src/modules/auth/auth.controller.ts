import { NextFunction, Request, Response } from 'express';
import { sendSuccess } from '../../utils/apiResponse';
import {
  clearAuthCookies,
  REFRESH_COOKIE_NAME,
  setAuthCookies,
} from '../../utils/jwt';
import { ChangePasswordBody, LoginBody } from './auth.schema';
import {
  changeOwnPassword,
  loginWithCredentials,
  revokeRefreshSession,
  rotateRefreshSession,
} from './auth.service';

export async function loginController(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const body = req.body as LoginBody;
    const result = await loginWithCredentials({
      userCode: body.userCode,
      password: body.password,
      ipAddress: req.ip,
      userAgent: req.get('user-agent') ?? null,
    });

    setAuthCookies(res, result.accessToken, result.refreshToken);
    sendSuccess(res, { user: result.user });
  } catch (err) {
    next(err);
  }
}

export async function refreshController(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const rawRefreshToken = req.cookies?.[REFRESH_COOKIE_NAME] as string | undefined;
    const result = await rotateRefreshSession({
      rawRefreshToken,
      ipAddress: req.ip,
      userAgent: req.get('user-agent') ?? null,
    });

    setAuthCookies(res, result.accessToken, result.refreshToken);
    sendSuccess(res, { user: result.user });
  } catch (err) {
    clearAuthCookies(res);
    next(err);
  }
}

export async function logoutController(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const rawRefreshToken = req.cookies?.[REFRESH_COOKIE_NAME] as string | undefined;
    await revokeRefreshSession({
      rawRefreshToken,
      ipAddress: req.ip,
    });

    clearAuthCookies(res);
    sendSuccess(res, { loggedOut: true });
  } catch (err) {
    clearAuthCookies(res);
    next(err);
  }
}

export async function meController(req: Request, res: Response): Promise<void> {
  sendSuccess(res, { user: req.user });
}

export async function changePasswordController(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const body = req.body as ChangePasswordBody;
    const rawRefreshToken = req.cookies?.[REFRESH_COOKIE_NAME] as string | undefined;
    await changeOwnPassword({
      userId: req.user!.id,
      currentPassword: body.currentPassword,
      newPassword: body.newPassword,
      rawRefreshToken,
      ipAddress: req.ip,
    });
    sendSuccess(res, { changed: true });
  } catch (err) {
    next(err);
  }
}
