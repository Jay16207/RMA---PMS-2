import { UserRole } from '@prisma/client';
import { prisma } from '../../config/prisma';
import { SAFE_USER_SELECT } from '../../middleware/auth.middleware';
import { AppError } from '../../utils/apiResponse';
import { writeAuditLog } from '../../utils/audit';
import {
  hashToken,
  signAccessToken,
  signRefreshToken,
  verifyRefreshToken,
} from '../../utils/jwt';
import { verifyPassword, hashPassword } from '../../utils/password';

const MAX_FAILED_ATTEMPTS = 5;
const LOCKOUT_DURATION_MS = 15 * 60 * 1000; // 15 minutes

export interface SafeUserProfile {
  id: string;
  userCode: string;
  fullName: string;
  initials: string;
  email: string | null;
  role: UserRole;
  isActive: boolean;
}

export interface AuthSessionResult {
  user: SafeUserProfile;
  accessToken: string;
  refreshToken: string;
}

export async function loginWithCredentials(params: {
  userCode: string;
  password: string;
  ipAddress?: string | null;
  userAgent?: string | null;
}): Promise<AuthSessionResult> {
  const normalizedCode = params.userCode.trim().toUpperCase();

  const user = await prisma.user.findUnique({
    where: { userCode: normalizedCode },
    select: {
      ...SAFE_USER_SELECT,
      passwordHash: true,
      failedLoginAttempts: true,
      lockedUntil: true,
    },
  });

  if (!user || !user.isActive) {
    await verifyPassword(params.password, null);
    await writeAuditLog({
      actorId: null,
      action: 'AUTH_LOGIN_FAILED',
      entityType: 'USER',
      metadata: { userCode: normalizedCode, reason: 'USER_NOT_FOUND_OR_INACTIVE' },
      ipAddress: params.ipAddress,
    });
    throw new AppError(401, 'INVALID_CREDENTIALS', 'Invalid User ID or password');
  }

  const now = new Date();
  if (user.lockedUntil && user.lockedUntil > now) {
    const remainingMinutes = Math.max(
      1,
      Math.ceil((user.lockedUntil.getTime() - now.getTime()) / 60000),
    );
    await writeAuditLog({
      actorId: user.id,
      action: 'AUTH_LOCKOUT',
      entityType: 'USER',
      entityId: user.id,
      metadata: { reason: 'LOCKOUT_ACTIVE' },
      ipAddress: params.ipAddress,
    });
    throw new AppError(
      429,
      'ACCOUNT_LOCKED',
      `Account temporarily locked due to repeated failed attempts. Try again in ${remainingMinutes} minute(s).`,
    );
  }

  const passwordValid = await verifyPassword(params.password, user.passwordHash);
  if (!passwordValid) {
    const baseFailures =
      user.lockedUntil && user.lockedUntil <= now ? 0 : user.failedLoginAttempts;
    const nextFailures = baseFailures + 1;
    const shouldLock = nextFailures >= MAX_FAILED_ATTEMPTS;
    const lockedUntil = shouldLock ? new Date(Date.now() + LOCKOUT_DURATION_MS) : null;

    await prisma.user.update({
      where: { id: user.id },
      data: {
        failedLoginAttempts: nextFailures,
        lockedUntil,
      },
    });

    if (shouldLock) {
      await writeAuditLog({
        actorId: user.id,
        action: 'AUTH_LOCKOUT',
        entityType: 'USER',
        entityId: user.id,
        metadata: { failedAttempts: nextFailures },
        ipAddress: params.ipAddress,
      });
      throw new AppError(
        429,
        'ACCOUNT_LOCKED',
        'Account locked for 15 minutes after 5 consecutive failed login attempts.',
      );
    }

    await writeAuditLog({
      actorId: user.id,
      action: 'AUTH_LOGIN_FAILED',
      entityType: 'USER',
      entityId: user.id,
      metadata: { failedAttempts: nextFailures },
      ipAddress: params.ipAddress,
    });
    throw new AppError(401, 'INVALID_CREDENTIALS', 'Invalid User ID or password');
  }

  const accessToken = signAccessToken(user);
  const refresh = signRefreshToken(user.id);
  const refreshTokenHash = hashToken(refresh.token);

  await prisma.$transaction(async (tx) => {
    await tx.user.update({
      where: { id: user.id },
      data: {
        failedLoginAttempts: 0,
        lockedUntil: null,
        lastLoginAt: now,
      },
    });

    await tx.refreshToken.create({
      data: {
        userId: user.id,
        tokenHash: refreshTokenHash,
        expiresAt: refresh.expiresAt,
        ipAddress: params.ipAddress ?? null,
        userAgent: params.userAgent ?? null,
      },
    });

    await writeAuditLog(
      {
        actorId: user.id,
        action: 'AUTH_LOGIN_SUCCESS',
        entityType: 'USER',
        entityId: user.id,
        ipAddress: params.ipAddress,
      },
      tx,
    );
  });

  const safeUser: SafeUserProfile = {
    id: user.id,
    userCode: user.userCode,
    fullName: user.fullName,
    initials: user.initials,
    email: user.email,
    role: user.role,
    isActive: user.isActive,
  };

  return {
    user: safeUser,
    accessToken,
    refreshToken: refresh.token,
  };
}

export async function rotateRefreshSession(params: {
  rawRefreshToken?: string;
  ipAddress?: string | null;
  userAgent?: string | null;
}): Promise<AuthSessionResult> {
  if (!params.rawRefreshToken) {
    throw new AppError(401, 'UNAUTHORIZED', 'Refresh token missing');
  }

  try {
    verifyRefreshToken(params.rawRefreshToken);
  } catch {
    throw new AppError(401, 'INVALID_REFRESH_TOKEN', 'Refresh session is invalid or expired');
  }

  const tokenHash = hashToken(params.rawRefreshToken);
  const storedToken = await prisma.refreshToken.findUnique({
    where: { tokenHash },
    include: {
      user: {
        select: SAFE_USER_SELECT,
      },
    },
  });

  if (!storedToken) {
    throw new AppError(401, 'INVALID_REFRESH_TOKEN', 'Refresh session not recognized');
  }

  // Reuse detection: if a revoked token is presented again, revoke ALL active tokens for the user
  if (storedToken.revokedAt !== null) {
    await prisma.refreshToken.updateMany({
      where: { userId: storedToken.userId, revokedAt: null },
      data: { revokedAt: new Date() },
    });
    await writeAuditLog({
      actorId: storedToken.userId,
      action: 'AUTH_REFRESH_REUSE_DETECTED',
      entityType: 'USER',
      entityId: storedToken.userId,
      ipAddress: params.ipAddress,
    });
    throw new AppError(401, 'TOKEN_REVOKED', 'Session revoked for security; please sign in again');
  }

  if (storedToken.expiresAt <= new Date() || !storedToken.user.isActive) {
    throw new AppError(401, 'INVALID_REFRESH_TOKEN', 'Refresh session expired or user inactive');
  }

  const accessToken = signAccessToken(storedToken.user);
  const nextRefresh = signRefreshToken(storedToken.user.id);
  const nextHash = hashToken(nextRefresh.token);

  await prisma.$transaction(async (tx) => {
    const updated = await tx.refreshToken.updateMany({
      where: { id: storedToken.id, revokedAt: null },
      data: { revokedAt: new Date() },
    });

    if (updated.count === 0) {
      throw new AppError(401, 'TOKEN_REVOKED', 'Refresh token was already used');
    }

    await tx.refreshToken.create({
      data: {
        userId: storedToken.user.id,
        tokenHash: nextHash,
        expiresAt: nextRefresh.expiresAt,
        ipAddress: params.ipAddress ?? null,
        userAgent: params.userAgent ?? null,
      },
    });
  });

  return {
    user: storedToken.user,
    accessToken,
    refreshToken: nextRefresh.token,
  };
}

export async function revokeRefreshSession(params: {
  rawRefreshToken?: string;
  ipAddress?: string | null;
}): Promise<void> {
  if (!params.rawRefreshToken) {
    return;
  }

  const tokenHash = hashToken(params.rawRefreshToken);
  const stored = await prisma.refreshToken.findUnique({
    where: { tokenHash },
    select: { id: true, userId: true, revokedAt: true },
  });

  if (!stored) {
    return;
  }

  if (!stored.revokedAt) {
    await prisma.refreshToken.update({
      where: { id: stored.id },
      data: { revokedAt: new Date() },
    });
  }

  await writeAuditLog({
    actorId: stored.userId,
    action: 'AUTH_LOGOUT',
    entityType: 'USER',
    entityId: stored.userId,
    ipAddress: params.ipAddress,
  });
}

export async function changeOwnPassword(params: {
  userId: string;
  currentPassword: string;
  newPassword: string;
  rawRefreshToken?: string;
  ipAddress?: string | null;
}) {
  const user = await prisma.user.findUnique({
    where: { id: params.userId },
    select: { id: true, passwordHash: true, isActive: true },
  });

  if (!user || !user.isActive) {
    throw new AppError(401, 'UNAUTHORIZED', 'User account is inactive or missing');
  }

  const currentValid = await verifyPassword(params.currentPassword, user.passwordHash);
  if (!currentValid) {
    throw new AppError(
      400,
      'INVALID_CURRENT_PASSWORD',
      'Current password is incorrect',
    );
  }

  const nextHash = await hashPassword(params.newPassword);
  const currentTokenHash = params.rawRefreshToken
    ? hashToken(params.rawRefreshToken)
    : null;

  await prisma.$transaction(async (tx) => {
    await tx.user.update({
      where: { id: user.id },
      data: { passwordHash: nextHash },
    });

    await tx.refreshToken.updateMany({
      where: {
        userId: user.id,
        revokedAt: null,
        ...(currentTokenHash ? { tokenHash: { not: currentTokenHash } } : {}),
      },
      data: { revokedAt: new Date() },
    });

    await writeAuditLog(
      {
        actorId: user.id,
        action: 'USER_CHANGED_OWN_PASSWORD',
        entityType: 'USER',
        entityId: user.id,
        ipAddress: params.ipAddress,
      },
      tx,
    );
  });
}
