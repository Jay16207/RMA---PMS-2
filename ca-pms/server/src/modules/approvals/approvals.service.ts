import { ApprovalStatus, RemarkEventType } from '@prisma/client';
import { prisma } from '../../config/prisma';
import { AppError } from '../../utils/apiResponse';
import { writeAuditLog } from '../../utils/audit';

const SAFE_USER_PROJECTION = {
  id: true,
  userCode: true,
  fullName: true,
  initials: true,
  role: true,
} as const;

const APPROVAL_TASK_INCLUDE = {
  client: {
    select: {
      id: true,
      clientCode: true,
      name: true,
      entityType: true,
    },
  },
  assignedTo: { select: SAFE_USER_PROJECTION },
  assignedBy: { select: SAFE_USER_PROJECTION },
  approver: { select: SAFE_USER_PROJECTION },
  remarkTrail: {
    orderBy: { createdAt: 'desc' as const },
    include: {
      author: { select: SAFE_USER_PROJECTION },
    },
  },
} as const;

export async function listSubmittedApprovals(params: {
  approvalStatus: 'ALL' | 'PENDING_PRINCIPAL' | 'PENDING_MANAGER' | 'REVISION_REQUESTED';
}) {
  const [tasks, pendingPrincipal, pendingManager, revisionRequested, totalSubmitted] =
    await Promise.all([
      prisma.task.findMany({
        where: {
          workflowStatus: 'SUBMITTED',
          ...(params.approvalStatus !== 'ALL'
            ? { approvalStatus: params.approvalStatus as ApprovalStatus }
            : {}),
        },
        orderBy: [{ submittedAt: 'desc' }, { updatedAt: 'desc' }],
        include: APPROVAL_TASK_INCLUDE,
      }),
      prisma.task.count({
        where: { workflowStatus: 'SUBMITTED', approvalStatus: 'PENDING_PRINCIPAL' },
      }),
      prisma.task.count({
        where: { workflowStatus: 'SUBMITTED', approvalStatus: 'PENDING_MANAGER' },
      }),
      prisma.task.count({
        where: { workflowStatus: 'SUBMITTED', approvalStatus: 'REVISION_REQUESTED' },
      }),
      prisma.task.count({
        where: { workflowStatus: 'SUBMITTED' },
      }),
    ]);

  return {
    tasks,
    counts: {
      ALL: totalSubmitted,
      PENDING_PRINCIPAL: pendingPrincipal,
      PENDING_MANAGER: pendingManager,
      REVISION_REQUESTED: revisionRequested,
    },
  };
}

export async function approveSubmittedTask(params: {
  taskId: string;
  actorId: string;
  note?: string;
  ipAddress?: string | null;
}) {
  return prisma.$transaction(async (tx) => {
    const task = await tx.task.findUnique({
      where: { id: params.taskId },
    });

    if (!task) {
      throw new AppError(404, 'NOT_FOUND', 'Submitted task not found');
    }

    if (task.workflowStatus !== 'SUBMITTED') {
      throw new AppError(
        409,
        'INVALID_WORKFLOW_STATE',
        'Only Submitted tasks can be approved from the queue',
      );
    }

    const approvalNote = params.note?.trim()
      ? params.note.trim()
      : 'Work reviewed and approved.';
    const now = new Date();

    await tx.taskRemark.create({
      data: {
        taskId: task.id,
        authorId: params.actorId,
        workStageSnapshot: 'COMPLETED',
        eventType: RemarkEventType.APPROVED,
        body: approvalNote,
      },
    });

    const updated = await tx.task.update({
      where: { id: task.id },
      data: {
        workflowStatus: 'COMPLETED',
        workStage: 'COMPLETED',
        approvalStatus: 'APPROVED',
        approverId: params.actorId,
        completedAt: now,
        latestRemark: approvalNote,
      },
      include: APPROVAL_TASK_INCLUDE,
    });

    await writeAuditLog(
      {
        actorId: params.actorId,
        action: 'APPROVAL_TASK_APPROVED',
        entityType: 'TASK',
        entityId: task.id,
        metadata: { taskCode: task.taskCode, assigneeId: task.assignedToId },
        ipAddress: params.ipAddress,
      },
      tx,
    );

    return updated;
  });
}

export async function requestTaskRevision(params: {
  taskId: string;
  actorId: string;
  note: string;
  ipAddress?: string | null;
}) {
  return prisma.$transaction(async (tx) => {
    const task = await tx.task.findUnique({
      where: { id: params.taskId },
    });

    if (!task) {
      throw new AppError(404, 'NOT_FOUND', 'Submitted task not found');
    }

    if (task.workflowStatus !== 'SUBMITTED') {
      throw new AppError(
        409,
        'INVALID_WORKFLOW_STATE',
        'Revision can only be requested for Submitted tasks',
      );
    }

    await tx.taskRemark.create({
      data: {
        taskId: task.id,
        authorId: params.actorId,
        workStageSnapshot: task.workStage,
        eventType: RemarkEventType.REVISION_REQUESTED,
        body: params.note,
      },
    });

    const updated = await tx.task.update({
      where: { id: task.id },
      data: {
        workflowStatus: 'SUBMITTED',
        approvalStatus: 'REVISION_REQUESTED',
        approverId: params.actorId,
        submissionNote: params.note,
        latestRemark: `Revision requested: ${params.note}`,
      },
      include: APPROVAL_TASK_INCLUDE,
    });

    await writeAuditLog(
      {
        actorId: params.actorId,
        action: 'APPROVAL_REVISION_REQUESTED',
        entityType: 'TASK',
        entityId: task.id,
        metadata: { taskCode: task.taskCode, assigneeId: task.assignedToId },
        ipAddress: params.ipAddress,
      },
      tx,
    );

    return updated;
  });
}
