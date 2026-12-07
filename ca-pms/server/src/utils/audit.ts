import { Prisma } from '@prisma/client';
import { prisma } from '../config/prisma';
import { logger } from './logger';

export interface AuditLogInput {
  actorId?: string | null;
  action: string;
  entityType:
    | 'USER'
    | 'TASK'
    | 'MESSAGE'
    | 'REMINDER'
    | 'NOTE'
    | 'CLIENT'
    | 'PREDEFINED_WORK';
  entityId?: string | null;
  metadata?: Prisma.InputJsonValue;
  ipAddress?: string | null;
}

export async function writeAuditLog(
  input: AuditLogInput,
  tx?: Prisma.TransactionClient,
): Promise<void> {
  const client = tx ?? prisma;
  try {
    await client.auditLog.create({
      data: {
        actorId: input.actorId ?? null,
        action: input.action,
        entityType: input.entityType,
        entityId: input.entityId ?? null,
        metadata: input.metadata ?? Prisma.JsonNull,
        ipAddress: input.ipAddress ?? null,
      },
    });
  } catch (err) {
    if (tx) {
      throw err;
    }
    logger.error({ err, action: input.action }, 'Failed to write audit log');
  }
}
