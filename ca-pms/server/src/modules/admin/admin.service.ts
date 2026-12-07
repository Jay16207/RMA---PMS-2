import { Prisma, TaskPriority, UserRole } from '@prisma/client';
import { prisma } from '../../config/prisma';
import { AppError } from '../../utils/apiResponse';
import { writeAuditLog } from '../../utils/audit';
import { hashPassword } from '../../utils/password';

const MAX_FIRM_USERS = 10;

const SAFE_ADMIN_USER_SELECT = {
  id: true,
  userCode: true,
  fullName: true,
  initials: true,
  email: true,
  role: true,
  isActive: true,
  lastLoginAt: true,
  createdAt: true,
} as const;

function deriveInitials(fullName: string): string {
  const parts = fullName.trim().split(/\s+/).filter(Boolean);
  if (parts.length >= 2) {
    return `${parts[0]![0] ?? ''}${parts[1]![0] ?? ''}`.toUpperCase();
  }
  const single = parts[0] ?? 'US';
  return single.slice(0, 2).toUpperCase();
}

export async function listAdminUsers() {
  const [users, activeCount] = await Promise.all([
    prisma.user.findMany({
      orderBy: [{ isActive: 'desc' }, { createdAt: 'asc' }],
      select: SAFE_ADMIN_USER_SELECT,
    }),
    prisma.user.count({ where: { isActive: true } }),
  ]);

  return {
    users,
    activeCount,
    maxUsers: MAX_FIRM_USERS,
  };
}

export async function createAdminUser(params: {
  actorId: string;
  userCode: string;
  fullName: string;
  role: UserRole;
  password: string;
  ipAddress?: string | null;
}) {
  const normalizedCode = params.userCode.trim().toUpperCase();
  const trimmedName = params.fullName.trim();
  const initials = deriveInitials(trimmedName);
  const passwordHash = await hashPassword(params.password);

  return prisma.$transaction(async (tx) => {
    const activeCount = await tx.user.count({ where: { isActive: true } });
    if (activeCount >= MAX_FIRM_USERS) {
      throw new AppError(
        400,
        'MAX_USERS_REACHED',
        `Maximum firm limit of ${MAX_FIRM_USERS} active users has been reached.`,
      );
    }

    const existing = await tx.user.findUnique({
      where: { userCode: normalizedCode },
      select: { id: true },
    });
    if (existing) {
      throw new AppError(
        409,
        'DUPLICATE_USER_CODE',
        `User ID "${normalizedCode}" is already in use.`,
      );
    }

    const user = await tx.user.create({
      data: {
        userCode: normalizedCode,
        fullName: trimmedName,
        initials,
        passwordHash,
        role: params.role,
        isActive: true,
      },
      select: SAFE_ADMIN_USER_SELECT,
    });

    await writeAuditLog(
      {
        actorId: params.actorId,
        action: 'ADMIN_USER_CREATED',
        entityType: 'USER',
        entityId: user.id,
        metadata: { userCode: user.userCode, role: user.role },
        ipAddress: params.ipAddress,
      },
      tx,
    );

    return user;
  });
}

export async function updateAdminUser(params: {
  actorId: string;
  userId: string;
  userCode?: string;
  fullName?: string;
  role?: UserRole;
  ipAddress?: string | null;
}) {
  return prisma.$transaction(async (tx) => {
    const existing = await tx.user.findUnique({
      where: { id: params.userId },
      select: { id: true, userCode: true, fullName: true, role: true },
    });

    if (!existing) {
      throw new AppError(404, 'NOT_FOUND', 'Team member not found');
    }

    const nextCode = params.userCode
      ? params.userCode.trim().toUpperCase()
      : existing.userCode;
    const nextName = params.fullName
      ? params.fullName.trim()
      : existing.fullName;

    if (nextCode !== existing.userCode) {
      const conflict = await tx.user.findUnique({
        where: { userCode: nextCode },
        select: { id: true },
      });
      if (conflict) {
        throw new AppError(
          409,
          'DUPLICATE_USER_CODE',
          `User ID "${nextCode}" is already in use.`,
        );
      }
    }

    const updated = await tx.user.update({
      where: { id: existing.id },
      data: {
        userCode: nextCode,
        fullName: nextName,
        initials: deriveInitials(nextName),
        ...(params.role ? { role: params.role } : {}),
      },
      select: SAFE_ADMIN_USER_SELECT,
    });

    await writeAuditLog(
      {
        actorId: params.actorId,
        action: 'ADMIN_USER_UPDATED',
        entityType: 'USER',
        entityId: updated.id,
        metadata: {
          userCode: updated.userCode,
          role: updated.role,
        },
        ipAddress: params.ipAddress,
      },
      tx,
    );

    return updated;
  });
}

export async function resetAdminUserPassword(params: {
  actorId: string;
  userId: string;
  newPassword: string;
  ipAddress?: string | null;
}) {
  const passwordHash = await hashPassword(params.newPassword);

  return prisma.$transaction(async (tx) => {
    const existing = await tx.user.findUnique({
      where: { id: params.userId },
      select: { id: true, userCode: true },
    });

    if (!existing) {
      throw new AppError(404, 'NOT_FOUND', 'Team member not found');
    }

    await tx.user.update({
      where: { id: existing.id },
      data: {
        passwordHash,
        failedLoginAttempts: 0,
        lockedUntil: null,
      },
    });

    await tx.refreshToken.updateMany({
      where: { userId: existing.id, revokedAt: null },
      data: { revokedAt: new Date() },
    });

    await writeAuditLog(
      {
        actorId: params.actorId,
        action: 'ADMIN_USER_PASSWORD_RESET',
        entityType: 'USER',
        entityId: existing.id,
        metadata: { userCode: existing.userCode },
        ipAddress: params.ipAddress,
      },
      tx,
    );

    return { reset: true };
  });
}

export async function toggleAdminUserStatus(params: {
  actorId: string;
  userId: string;
  isActive: boolean;
  ipAddress?: string | null;
}) {
  if (params.userId === params.actorId) {
    throw new AppError(
      400,
      'SELF_DEACTIVATION_FORBIDDEN',
      'You cannot deactivate your own Principal account.',
    );
  }

  return prisma.$transaction(async (tx) => {
    const existing = await tx.user.findUnique({
      where: { id: params.userId },
      select: { id: true, userCode: true, isActive: true },
    });

    if (!existing) {
      throw new AppError(404, 'NOT_FOUND', 'Team member not found');
    }

    if (params.isActive && !existing.isActive) {
      const activeCount = await tx.user.count({ where: { isActive: true } });
      if (activeCount >= MAX_FIRM_USERS) {
        throw new AppError(
          400,
          'MAX_USERS_REACHED',
          `Maximum firm limit of ${MAX_FIRM_USERS} active users has been reached.`,
        );
      }
    }

    const updated = await tx.user.update({
      where: { id: existing.id },
      data: { isActive: params.isActive },
      select: SAFE_ADMIN_USER_SELECT,
    });

    if (!params.isActive) {
      await tx.refreshToken.updateMany({
        where: { userId: existing.id, revokedAt: null },
        data: { revokedAt: new Date() },
      });
    }

    await writeAuditLog(
      {
        actorId: params.actorId,
        action: 'ADMIN_USER_STATUS_TOGGLED',
        entityType: 'USER',
        entityId: updated.id,
        metadata: { userCode: updated.userCode, isActive: updated.isActive },
        ipAddress: params.ipAddress,
      },
      tx,
    );

    return updated;
  });
}

export async function listAdminClients(params: {
  search?: string;
  entityType?: string;
}) {
  const where: Prisma.ClientWhereInput = {};

  if (params.entityType && params.entityType !== 'All') {
    where.entityType = params.entityType;
  }

  if (params.search) {
    where.OR = [
      { name: { contains: params.search, mode: 'insensitive' } },
      { clientCode: { contains: params.search, mode: 'insensitive' } },
      { gstin: { contains: params.search, mode: 'insensitive' } },
      { pan: { contains: params.search, mode: 'insensitive' } },
    ];
  }

  return prisma.client.findMany({
    where,
    orderBy: [{ isActive: 'desc' }, { clientCode: 'asc' }],
  });
}

export async function createAdminClient(params: {
  actorId: string;
  clientCode: string;
  name: string;
  entityType: string;
  gstin?: string | null;
  pan?: string | null;
  isActive?: boolean;
  ipAddress?: string | null;
}) {
  const clientCode = params.clientCode.trim().toUpperCase();
  const gstin = params.gstin?.trim() ? params.gstin.trim().toUpperCase() : null;
  const pan = params.pan?.trim() ? params.pan.trim().toUpperCase() : null;

  return prisma.$transaction(async (tx) => {
    const client = await tx.client.create({
      data: {
        clientCode,
        name: params.name.trim(),
        entityType: params.entityType.trim(),
        gstin,
        pan,
        isActive: params.isActive ?? true,
      },
    });

    await writeAuditLog(
      {
        actorId: params.actorId,
        action: 'ADMIN_CLIENT_SAVED',
        entityType: 'CLIENT',
        entityId: client.id,
        metadata: { mode: 'CREATE', clientCode: client.clientCode },
        ipAddress: params.ipAddress,
      },
      tx,
    );

    return client;
  });
}

export async function updateAdminClient(params: {
  actorId: string;
  clientId: string;
  clientCode?: string;
  name?: string;
  entityType?: string;
  gstin?: string | null;
  pan?: string | null;
  isActive?: boolean;
  ipAddress?: string | null;
}) {
  return prisma.$transaction(async (tx) => {
    const existing = await tx.client.findUnique({ where: { id: params.clientId } });
    if (!existing) {
      throw new AppError(404, 'NOT_FOUND', 'Client not found');
    }

    const client = await tx.client.update({
      where: { id: existing.id },
      data: {
        ...(params.clientCode !== undefined
          ? { clientCode: params.clientCode.trim().toUpperCase() }
          : {}),
        ...(params.name !== undefined ? { name: params.name.trim() } : {}),
        ...(params.entityType !== undefined
          ? { entityType: params.entityType.trim() }
          : {}),
        ...(params.gstin !== undefined
          ? {
              gstin: params.gstin?.trim()
                ? params.gstin.trim().toUpperCase()
                : null,
            }
          : {}),
        ...(params.pan !== undefined
          ? { pan: params.pan?.trim() ? params.pan.trim().toUpperCase() : null }
          : {}),
        ...(params.isActive !== undefined ? { isActive: params.isActive } : {}),
      },
    });

    await writeAuditLog(
      {
        actorId: params.actorId,
        action: 'ADMIN_CLIENT_SAVED',
        entityType: 'CLIENT',
        entityId: client.id,
        metadata: {
          mode: 'UPDATE',
          clientCode: client.clientCode,
          isActive: client.isActive,
        },
        ipAddress: params.ipAddress,
      },
      tx,
    );

    return client;
  });
}

export async function listAdminPredefinedWorks(params: { category?: string }) {
  const where: Prisma.PredefinedWorkWhereInput = {};
  if (params.category && params.category !== 'All') {
    where.category = params.category;
  }

  return prisma.predefinedWork.findMany({
    where,
    orderBy: [{ isActive: 'desc' }, { code: 'asc' }],
  });
}

export async function createAdminPredefinedWork(params: {
  actorId: string;
  code: string;
  title: string;
  category: string;
  defaultPriority: TaskPriority;
  estDays: number;
  isActive?: boolean;
  ipAddress?: string | null;
}) {
  return prisma.$transaction(async (tx) => {
    const work = await tx.predefinedWork.create({
      data: {
        code: params.code.trim().toUpperCase(),
        title: params.title.trim(),
        category: params.category.trim(),
        defaultPriority: params.defaultPriority,
        estDays: params.estDays,
        isActive: params.isActive ?? true,
      },
    });

    await writeAuditLog(
      {
        actorId: params.actorId,
        action: 'ADMIN_PREDEFINED_WORK_SAVED',
        entityType: 'PREDEFINED_WORK',
        entityId: work.id,
        metadata: { mode: 'CREATE', code: work.code },
        ipAddress: params.ipAddress,
      },
      tx,
    );

    return work;
  });
}

export async function updateAdminPredefinedWork(params: {
  actorId: string;
  workId: string;
  code?: string;
  title?: string;
  category?: string;
  defaultPriority?: TaskPriority;
  estDays?: number;
  isActive?: boolean;
  ipAddress?: string | null;
}) {
  return prisma.$transaction(async (tx) => {
    const existing = await tx.predefinedWork.findUnique({
      where: { id: params.workId },
    });
    if (!existing) {
      throw new AppError(404, 'NOT_FOUND', 'Predefined work template not found');
    }

    const work = await tx.predefinedWork.update({
      where: { id: existing.id },
      data: {
        ...(params.code !== undefined
          ? { code: params.code.trim().toUpperCase() }
          : {}),
        ...(params.title !== undefined ? { title: params.title.trim() } : {}),
        ...(params.category !== undefined
          ? { category: params.category.trim() }
          : {}),
        ...(params.defaultPriority !== undefined
          ? { defaultPriority: params.defaultPriority }
          : {}),
        ...(params.estDays !== undefined ? { estDays: params.estDays } : {}),
        ...(params.isActive !== undefined ? { isActive: params.isActive } : {}),
      },
    });

    await writeAuditLog(
      {
        actorId: params.actorId,
        action: 'ADMIN_PREDEFINED_WORK_SAVED',
        entityType: 'PREDEFINED_WORK',
        entityId: work.id,
        metadata: { mode: 'UPDATE', code: work.code, isActive: work.isActive },
        ipAddress: params.ipAddress,
      },
      tx,
    );

    return work;
  });
}

export async function bulkImportAdminClients(params: {
  actorId: string;
  rows: Array<{
    clientCode: string;
    name: string;
    entityType: string;
    gstin?: string | null;
    pan?: string | null;
  }>;
  ipAddress?: string | null;
}) {
  return prisma.$transaction(async (tx) => {
    const existing = await tx.client.findMany({
      select: { clientCode: true },
    });
    const existingCodes = new Set(existing.map((c) => c.clientCode.toUpperCase()));
    const seenBatchCodes = new Set<string>();

    const toCreate: Prisma.ClientCreateManyInput[] = [];
    const errors: Array<{ row: number; clientCode: string; reason: string }> = [];
    let skippedCount = 0;

    params.rows.forEach((row, index) => {
      const rowNumber = index + 1;
      const code = row.clientCode.trim().toUpperCase();

      if (existingCodes.has(code)) {
        skippedCount += 1;
        errors.push({
          row: rowNumber,
          clientCode: code,
          reason: 'Client code already exists',
        });
        return;
      }

      if (seenBatchCodes.has(code)) {
        skippedCount += 1;
        errors.push({
          row: rowNumber,
          clientCode: code,
          reason: 'Duplicate client code in import CSV',
        });
        return;
      }

      seenBatchCodes.add(code);
      toCreate.push({
        clientCode: code,
        name: row.name.trim(),
        entityType: row.entityType.trim(),
        gstin: row.gstin?.trim() ? row.gstin.trim().toUpperCase() : null,
        pan: row.pan?.trim() ? row.pan.trim().toUpperCase() : null,
        isActive: true,
      });
    });

    let createdCount = 0;
    if (toCreate.length > 0) {
      const result = await tx.client.createMany({
        data: toCreate,
        skipDuplicates: true,
      });
      createdCount = result.count;
    }

    await writeAuditLog(
      {
        actorId: params.actorId,
        action: 'ADMIN_CLIENTS_BULK_IMPORTED',
        entityType: 'CLIENT',
        entityId: null,
        metadata: {
          createdCount,
          skippedCount,
          totalSubmitted: params.rows.length,
        },
        ipAddress: params.ipAddress,
      },
      tx,
    );

    return {
      createdCount,
      skippedCount,
      errors,
    };
  });
}

export async function listAdminAuditLogs(params: {
  page: number;
  limit: number;
  action?: string;
}) {
  const where: Prisma.AuditLogWhereInput = {};
  if (params.action && params.action !== 'ALL') {
    where.action = params.action;
  }

  const skip = (params.page - 1) * params.limit;

  const [logs, total, distinctActions] = await Promise.all([
    prisma.auditLog.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      skip,
      take: params.limit,
      include: {
        actor: {
          select: {
            id: true,
            userCode: true,
            fullName: true,
            role: true,
          },
        },
      },
    }),
    prisma.auditLog.count({ where }),
    prisma.auditLog.findMany({
      distinct: ['action'],
      orderBy: { action: 'asc' },
      select: { action: true },
    }),
  ]);

  return {
    logs,
    total,
    page: params.page,
    limit: params.limit,
    totalPages: Math.max(1, Math.ceil(total / params.limit)),
    actions: distinctActions.map((entry) => entry.action),
  };
}
