import { UserRole } from '@prisma/client';
import { prisma } from '../../config/prisma';
import { AppError } from '../../utils/apiResponse';
import { writeAuditLog } from '../../utils/audit';
import { hashPassword } from '../../utils/password';

export const MAX_ACTIVE_FIRM_USERS = 10;

export async function assertFirmUserCapacity(): Promise<void> {
  const activeCount = await prisma.user.count({
    where: { isActive: true },
  });

  if (activeCount >= MAX_ACTIVE_FIRM_USERS) {
    throw new AppError(
      403,
      'FIRM_USER_LIMIT_REACHED',
      `Maximum firm capacity of ${MAX_ACTIVE_FIRM_USERS} active users has been reached.`,
    );
  }
}

export async function createFirmUser(params: {
  actorId: string;
  userCode: string;
  fullName: string;
  initials: string;
  email?: string | null;
  password: string;
  role: UserRole;
  ipAddress?: string | null;
}) {
  await assertFirmUserCapacity();

  const passwordHash = await hashPassword(params.password);

  return prisma.$transaction(async (tx) => {
    const activeCount = await tx.user.count({ where: { isActive: true } });
    if (activeCount >= MAX_ACTIVE_FIRM_USERS) {
      throw new AppError(
        403,
        'FIRM_USER_LIMIT_REACHED',
        `Maximum firm capacity of ${MAX_ACTIVE_FIRM_USERS} active users has been reached.`,
      );
    }

    const user = await tx.user.create({
      data: {
        userCode: params.userCode.trim().toUpperCase(),
        fullName: params.fullName.trim(),
        initials: params.initials.trim().toUpperCase(),
        email: params.email ? params.email.trim().toLowerCase() : null,
        passwordHash,
        role: params.role,
        isActive: true,
      },
      select: {
        id: true,
        userCode: true,
        fullName: true,
        initials: true,
        email: true,
        role: true,
        isActive: true,
      },
    });

    await writeAuditLog(
      {
        actorId: params.actorId,
        action: 'USER_CREATED',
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

export async function listActiveTeamMembers() {
  return prisma.user.findMany({
    where: { isActive: true },
    orderBy: [{ role: 'asc' }, { fullName: 'asc' }],
    select: {
      id: true,
      userCode: true,
      fullName: true,
      initials: true,
      role: true,
    },
  });
}
