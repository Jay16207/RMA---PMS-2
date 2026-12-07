import {
  ApprovalStatus,
  Prisma,
  RemarkEventType,
  TaskPriority,
  TaskWorkflowStatus,
  UserRole,
  WorkStage,
} from '@prisma/client';
import { prisma } from '../../config/prisma';
import { AppError } from '../../utils/apiResponse';
import { writeAuditLog } from '../../utils/audit';

const TASK_USER_SELECT = {
  id: true,
  userCode: true,
  fullName: true,
  initials: true,
  role: true,
} as const;

const TASK_LIST_INCLUDE = {
  client: {
    select: {
      id: true,
      clientCode: true,
      name: true,
      entityType: true,
    },
  },
  assignedTo: { select: TASK_USER_SELECT },
  assignedBy: { select: TASK_USER_SELECT },
  approver: { select: TASK_USER_SELECT },
  _count: {
    select: { remarkTrail: true },
  },
} as const;

const TASK_DETAIL_INCLUDE = {
  ...TASK_LIST_INCLUDE,
  client: {
    select: {
      id: true,
      clientCode: true,
      name: true,
      entityType: true,
      gstin: true,
      pan: true,
    },
  },
  predefinedWork: {
    select: { id: true, code: true, title: true, category: true },
  },
  remarkTrail: {
    orderBy: { createdAt: 'desc' as const },
    include: {
      author: { select: TASK_USER_SELECT },
    },
  },
} as const;

const PRIORITY_LABELS: Record<TaskPriority, string> = {
  CRITICAL: 'Critical',
  HIGH: 'High',
  REGULAR: 'Regular',
};

const WORK_STAGE_LABELS: Record<WorkStage, string> = {
  STARTED: 'Started',
  IN_PROGRESS: 'In Progress',
  COMPLETED: 'Completed',
};

export async function getPendingTaskSummary(userId: string) {
  const [criticalCount, highCount, regularCount, criticalTasks, highTasks, regularTasks] =
    await Promise.all([
      prisma.task.count({
        where: { assignedToId: userId, workflowStatus: 'PENDING', priority: 'CRITICAL' },
      }),
      prisma.task.count({
        where: { assignedToId: userId, workflowStatus: 'PENDING', priority: 'HIGH' },
      }),
      prisma.task.count({
        where: { assignedToId: userId, workflowStatus: 'PENDING', priority: 'REGULAR' },
      }),
      prisma.task.findMany({
        where: { assignedToId: userId, workflowStatus: 'PENDING', priority: 'CRITICAL' },
        orderBy: { dueDate: 'asc' },
        take: 3,
        include: TASK_LIST_INCLUDE,
      }),
      prisma.task.findMany({
        where: { assignedToId: userId, workflowStatus: 'PENDING', priority: 'HIGH' },
        orderBy: { dueDate: 'asc' },
        take: 3,
        include: TASK_LIST_INCLUDE,
      }),
      prisma.task.findMany({
        where: { assignedToId: userId, workflowStatus: 'PENDING', priority: 'REGULAR' },
        orderBy: { dueDate: 'asc' },
        take: 3,
        include: TASK_LIST_INCLUDE,
      }),
    ]);

  return {
    counts: {
      CRITICAL: criticalCount,
      HIGH: highCount,
      REGULAR: regularCount,
      total: criticalCount + highCount + regularCount,
    },
    previews: {
      CRITICAL: criticalTasks,
      HIGH: highTasks,
      REGULAR: regularTasks,
    },
  };
}

export async function listUserTasks(params: {
  userId: string;
  workflowStatus?: TaskWorkflowStatus;
  priority?: TaskPriority;
  category?: string;
  month?: string;
  approvalStatus?: ApprovalStatus;
  search?: string;
}) {
  const where: Prisma.TaskWhereInput = {
    assignedToId: params.userId,
  };

  if (params.workflowStatus) {
    where.workflowStatus = params.workflowStatus;
  }

  if (params.priority) {
    where.priority = params.priority;
  }

  if (params.category && params.category !== 'All') {
    where.category = params.category;
  }

  if (params.approvalStatus) {
    where.approvalStatus = params.approvalStatus;
  }

  if (params.month) {
    const [yearPart, monthPart] = params.month.split('-');
    const year = Number(yearPart);
    const monthIndex = Number(monthPart) - 1;
    const start = new Date(year, monthIndex, 1);
    const end = new Date(year, monthIndex + 1, 1);

    if (params.workflowStatus === 'COMPLETED') {
      where.completedAt = { gte: start, lt: end };
    } else {
      where.dueDate = { gte: start, lt: end };
    }
  }

  if (params.search) {
    where.OR = [
      { title: { contains: params.search, mode: 'insensitive' } },
      { taskCode: { contains: params.search, mode: 'insensitive' } },
      { period: { contains: params.search, mode: 'insensitive' } },
      { client: { name: { contains: params.search, mode: 'insensitive' } } },
      { client: { clientCode: { contains: params.search, mode: 'insensitive' } } },
    ];
  }

  const orderBy: Prisma.TaskOrderByWithRelationInput[] =
    params.workflowStatus === 'COMPLETED'
      ? [{ completedAt: 'desc' }, { updatedAt: 'desc' }]
      : params.workflowStatus === 'SUBMITTED'
        ? [{ submittedAt: 'desc' }, { updatedAt: 'desc' }]
        : [{ priority: 'asc' }, { dueDate: 'asc' }];

  return prisma.task.findMany({
    where,
    orderBy,
    include: TASK_LIST_INCLUDE,
  });
}

export async function getTaskDetails(params: {
  taskId: string;
  userId: string;
  userRole: UserRole;
}) {
  const task = await prisma.task.findUnique({
    where: { id: params.taskId },
    include: TASK_DETAIL_INCLUDE,
  });

  if (!task) {
    throw new AppError(404, 'NOT_FOUND', 'Task not found');
  }

  const isAssignee = task.assignedToId === params.userId;
  const isLead = params.userRole === 'PRINCIPAL' || params.userRole === 'MANAGER';

  if (!isAssignee && !isLead) {
    throw new AppError(404, 'NOT_FOUND', 'Task not found');
  }

  return task;
}

async function allocateTaskCodes(tx: Prisma.TransactionClient, count: number): Promise<string[]> {
  const existing = await tx.task.findMany({
    where: { taskCode: { startsWith: 'TSK-' } },
    select: { taskCode: true },
  });

  let maxNum = 200;
  for (const row of existing) {
    const match = /^TSK-(\d+)$/.exec(row.taskCode);
    if (match?.[1]) {
      const n = Number(match[1]);
      if (Number.isFinite(n) && n > maxNum) {
        maxNum = n;
      }
    }
  }

  const codes: string[] = [];
  for (let i = 1; i <= count; i++) {
    codes.push(`TSK-${maxNum + i}`);
  }
  return codes;
}

export async function createBatchTasks(params: {
  userId: string;
  userRole: UserRole;
  assignedToId?: string;
  clientIds: string[];
  mode: 'predefined' | 'custom';
  predefinedWorkId?: string;
  customTitle?: string;
  customCategory?: string;
  priority: TaskPriority;
  dueDate: string;
  period: string;
  remarks?: string;
  ipAddress?: string | null;
}) {
  const uniqueClientIds = Array.from(new Set(params.clientIds));
  const parsedDueDate = new Date(params.dueDate);
  if (Number.isNaN(parsedDueDate.getTime())) {
    throw new AppError(400, 'VALIDATION_ERROR', 'Invalid due date');
  }

  const isLead = params.userRole === 'PRINCIPAL' || params.userRole === 'MANAGER';
  if (!isLead && params.assignedToId && params.assignedToId !== params.userId) {
    throw new AppError(
      403,
      'FORBIDDEN',
      'Only Principals or Managers can allot tasks to other team members',
    );
  }

  return prisma.$transaction(async (tx) => {
    let targetAssigneeId = params.userId;
    let targetAssigneeName: string | null = null;

    if (isLead && params.assignedToId && params.assignedToId !== params.userId) {
      const targetUser = await tx.user.findFirst({
        where: { id: params.assignedToId, isActive: true },
        select: { id: true, fullName: true },
      });
      if (!targetUser) {
        throw new AppError(
          400,
          'INVALID_ASSIGNEE',
          'Target assignee must be an active team member',
        );
      }
      targetAssigneeId = targetUser.id;
      targetAssigneeName = targetUser.fullName;
    }

    const clients = await tx.client.findMany({
      where: { id: { in: uniqueClientIds }, isActive: true },
      select: { id: true, name: true },
    });

    if (clients.length !== uniqueClientIds.length) {
      throw new AppError(400, 'INVALID_CLIENT', 'One or more selected clients are invalid or inactive');
    }

    let title: string;
    let category: string;
    let predefinedWorkId: string | null = null;

    if (params.mode === 'predefined') {
      const work = await tx.predefinedWork.findFirst({
        where: { id: params.predefinedWorkId, isActive: true },
      });
      if (!work) {
        throw new AppError(404, 'NOT_FOUND', 'Selected predefined work was not found');
      }
      title = work.title;
      category = work.category;
      predefinedWorkId = work.id;
    } else {
      title = params.customTitle!.trim();
      category = params.customCategory!.trim();
    }

    const initialRemarkBody = params.remarks?.trim()
      ? params.remarks.trim()
      : targetAssigneeName
        ? `Task allotted to ${targetAssigneeName}.`
        : 'Task created and initialized.';

    const codes = await allocateTaskCodes(tx, uniqueClientIds.length);
    const createdTasks = [];

    for (let i = 0; i < uniqueClientIds.length; i++) {
      const clientId = uniqueClientIds[i]!;
      const taskCode = codes[i]!;
      const task = await tx.task.create({
        data: {
          taskCode,
          clientId,
          predefinedWorkId,
          title,
          category,
          period: params.period.trim(),
          priority: params.priority,
          workflowStatus: 'PENDING',
          workStage: 'STARTED',
          approvalStatus: 'NONE',
          dueDate: parsedDueDate,
          assignedToId: targetAssigneeId,
          assignedById: params.userId,
          latestRemark: initialRemarkBody,
          remarkTrail: {
            create: {
              authorId: params.userId,
              workStageSnapshot: 'STARTED',
              eventType: RemarkEventType.REMARK,
              body: initialRemarkBody,
            },
          },
        },
        include: TASK_LIST_INCLUDE,
      });
      createdTasks.push(task);
    }

    await writeAuditLog(
      {
        actorId: params.userId,
        action: 'TASK_CREATED_BATCH',
        entityType: 'TASK',
        entityId: createdTasks[0]?.id ?? null,
        metadata: {
          count: createdTasks.length,
          mode: params.mode,
          title,
          assignedToId: targetAssigneeId,
          taskCodes: createdTasks.map((t) => t.taskCode),
        },
        ipAddress: params.ipAddress,
      },
      tx,
    );

    return createdTasks;
  });
}

export async function updateTaskByLead(params: {
  taskId: string;
  actorId: string;
  assignedToId?: string;
  priority?: TaskPriority;
  dueDate?: string;
  period?: string;
  filingReference?: string | null;
  workingPaperUrl?: string | null;
  ipAddress?: string | null;
}) {
  return prisma.$transaction(async (tx) => {
    const task = await tx.task.findUnique({
      where: { id: params.taskId },
      include: {
        assignedTo: { select: { id: true, fullName: true } },
      },
    });

    if (!task) {
      throw new AppError(404, 'NOT_FOUND', 'Task not found');
    }

    if (task.workflowStatus !== 'PENDING') {
      throw new AppError(
        409,
        'INVALID_WORKFLOW_STATE',
        'Only Pending tasks can be edited or reassigned',
      );
    }

    const updateData: Prisma.TaskUncheckedUpdateInput = {};
    const changes: string[] = [];

    if (params.assignedToId !== undefined && params.assignedToId !== task.assignedToId) {
      const targetUser = await tx.user.findFirst({
        where: { id: params.assignedToId, isActive: true },
        select: { id: true, fullName: true },
      });
      if (!targetUser) {
        throw new AppError(
          400,
          'INVALID_ASSIGNEE',
          'Target assignee must be an active team member',
        );
      }
      updateData.assignedToId = targetUser.id;
      changes.push(`Reassigned to ${targetUser.fullName}`);
    }

    if (params.priority !== undefined && params.priority !== task.priority) {
      updateData.priority = params.priority;
      changes.push(`Priority set to ${PRIORITY_LABELS[params.priority]}`);
    }

    if (params.dueDate !== undefined) {
      const parsedDueDate = new Date(params.dueDate);
      if (Number.isNaN(parsedDueDate.getTime())) {
        throw new AppError(400, 'VALIDATION_ERROR', 'Invalid due date');
      }
      const nextDateIso = parsedDueDate.toISOString().slice(0, 10);
      const currentDateIso = task.dueDate.toISOString().slice(0, 10);
      if (nextDateIso !== currentDateIso) {
        updateData.dueDate = parsedDueDate;
        changes.push(`Due date set to ${nextDateIso}`);
      }
    }

    if (params.period !== undefined && params.period.trim() !== task.period) {
      const trimmedPeriod = params.period.trim();
      updateData.period = trimmedPeriod;
      changes.push(`Period updated to ${trimmedPeriod}`);
    }

    if (params.filingReference !== undefined) {
      const normalizedRef = params.filingReference?.trim() || null;
      if (normalizedRef !== task.filingReference) {
        updateData.filingReference = normalizedRef;
        changes.push(
          normalizedRef
            ? `Filing reference set to ${normalizedRef}`
            : 'Filing reference cleared',
        );
      }
    }

    if (params.workingPaperUrl !== undefined) {
      const normalizedUrl = params.workingPaperUrl?.trim() || null;
      if (normalizedUrl !== task.workingPaperUrl) {
        updateData.workingPaperUrl = normalizedUrl;
        changes.push(normalizedUrl ? 'Working paper link updated' : 'Working paper link cleared');
      }
    }

    if (changes.length === 0) {
      return tx.task.findUniqueOrThrow({
        where: { id: task.id },
        include: TASK_DETAIL_INCLUDE,
      });
    }

    const summaryBody = `${changes.join('; ')}.`;

    await tx.taskRemark.create({
      data: {
        taskId: task.id,
        authorId: params.actorId,
        workStageSnapshot: task.workStage,
        eventType: RemarkEventType.STATUS_CHANGE,
        body: summaryBody,
      },
    });

    const updated = await tx.task.update({
      where: { id: task.id },
      data: {
        ...updateData,
        latestRemark: summaryBody,
      },
      include: TASK_DETAIL_INCLUDE,
    });

    await writeAuditLog(
      {
        actorId: params.actorId,
        action: 'TASK_UPDATED_BY_LEAD',
        entityType: 'TASK',
        entityId: task.id,
        metadata: {
          taskCode: task.taskCode,
          changes,
          assignedToId: updateData.assignedToId,
          priority: updateData.priority,
        },
        ipAddress: params.ipAddress,
      },
      tx,
    );

    return updated;
  });
}

export async function updateTaskWorkStage(params: {
  taskId: string;
  userId: string;
  userRole: UserRole;
  workStage: WorkStage;
  remark?: string;
  ipAddress?: string | null;
}) {
  const isLead = params.userRole === 'PRINCIPAL' || params.userRole === 'MANAGER';
  return prisma.$transaction(async (tx) => {
    const task = await tx.task.findFirst({
      where: isLead ? { id: params.taskId } : { id: params.taskId, assignedToId: params.userId },
    });

    if (!task) {
      throw new AppError(404, 'NOT_FOUND', 'Task not found');
    }

    if (task.workflowStatus !== 'PENDING') {
      throw new AppError(
        409,
        'INVALID_WORKFLOW_STATE',
        'Work stage can only be updated while the task is Pending',
      );
    }

    const stageLabel = WORK_STAGE_LABELS[params.workStage];
    const remarkBody = params.remark?.trim()
      ? params.remark.trim()
      : `Work stage changed to ${stageLabel}.`;

    await tx.taskRemark.create({
      data: {
        taskId: task.id,
        authorId: params.userId,
        workStageSnapshot: params.workStage,
        eventType: RemarkEventType.STATUS_CHANGE,
        body: remarkBody,
      },
    });

    const updated = await tx.task.update({
      where: { id: task.id },
      data: {
        workStage: params.workStage,
        latestRemark: remarkBody,
      },
      include: TASK_DETAIL_INCLUDE,
    });

    const isCrossTeamLead = isLead && task.assignedToId !== params.userId;

    await writeAuditLog(
      {
        actorId: params.userId,
        action: isCrossTeamLead
          ? params.userRole === 'PRINCIPAL'
            ? 'PRINCIPAL_STAGE_UPDATED'
            : 'MANAGER_STAGE_UPDATED'
          : 'TASK_STAGE_UPDATED',
        entityType: 'TASK',
        entityId: task.id,
        metadata: { from: task.workStage, to: params.workStage },
        ipAddress: params.ipAddress,
      },
      tx,
    );

    return updated;
  });
}

export async function addTaskRemark(params: {
  taskId: string;
  userId: string;
  userRole: UserRole;
  body: string;
  ipAddress?: string | null;
}) {
  const isLead = params.userRole === 'PRINCIPAL' || params.userRole === 'MANAGER';
  return prisma.$transaction(async (tx) => {
    const task = await tx.task.findFirst({
      where: isLead ? { id: params.taskId } : { id: params.taskId, assignedToId: params.userId },
    });

    if (!task) {
      throw new AppError(404, 'NOT_FOUND', 'Task not found');
    }

    if (task.workflowStatus === 'COMPLETED' && !isLead) {
      throw new AppError(
        409,
        'TASK_READ_ONLY',
        'Cannot add remarks to an already completed and approved task',
      );
    }

    const remark = await tx.taskRemark.create({
      data: {
        taskId: task.id,
        authorId: params.userId,
        workStageSnapshot: task.workStage,
        eventType: RemarkEventType.REMARK,
        body: params.body,
      },
      include: {
        author: { select: TASK_USER_SELECT },
      },
    });

    await tx.task.update({
      where: { id: task.id },
      data: { latestRemark: params.body },
    });

    const isCrossTeamLead = isLead && task.assignedToId !== params.userId;

    await writeAuditLog(
      {
        actorId: params.userId,
        action: isCrossTeamLead
          ? params.userRole === 'PRINCIPAL'
            ? 'PRINCIPAL_REMARK_ADDED_ON_TEAM_TASK'
            : 'MANAGER_REMARK_ADDED_ON_TEAM_TASK'
          : 'TASK_REMARK_ADDED',
        entityType: 'TASK',
        entityId: task.id,
        metadata: { remarkId: remark.id },
        ipAddress: params.ipAddress,
      },
      tx,
    );

    return remark;
  });
}

export async function completeTaskAsPrincipal(params: {
  taskId: string;
  userId: string;
  note?: string;
  filingReference?: string;
  workingPaperUrl?: string;
  ipAddress?: string | null;
}) {
  return prisma.$transaction(async (tx) => {
    const task = await tx.task.findFirst({
      where: { id: params.taskId, assignedToId: params.userId },
    });

    if (!task) {
      throw new AppError(404, 'NOT_FOUND', 'Task not found');
    }

    if (task.workflowStatus !== 'PENDING') {
      throw new AppError(
        409,
        'INVALID_WORKFLOW_STATE',
        'Only Pending tasks can be moved directly to Completed Work',
      );
    }

    const completionNote = params.note?.trim()
      ? params.note.trim()
      : 'Completed directly by Principal.';
    const now = new Date();
    const nextFilingRef = params.filingReference?.trim();
    const nextWorkingPaperUrl = params.workingPaperUrl?.trim();

    await tx.taskRemark.create({
      data: {
        taskId: task.id,
        authorId: params.userId,
        workStageSnapshot: 'COMPLETED',
        eventType: RemarkEventType.APPROVED,
        body: completionNote,
      },
    });

    const updated = await tx.task.update({
      where: { id: task.id },
      data: {
        workflowStatus: 'COMPLETED',
        workStage: 'COMPLETED',
        approvalStatus: 'APPROVED',
        approverId: params.userId,
        completedAt: now,
        latestRemark: completionNote,
        ...(nextFilingRef ? { filingReference: nextFilingRef } : {}),
        ...(nextWorkingPaperUrl ? { workingPaperUrl: nextWorkingPaperUrl } : {}),
      },
      include: TASK_LIST_INCLUDE,
    });

    await writeAuditLog(
      {
        actorId: params.userId,
        action: 'PRINCIPAL_TASK_COMPLETED',
        entityType: 'TASK',
        entityId: task.id,
        metadata: {
          taskCode: task.taskCode,
          ...(nextFilingRef ? { filingReference: nextFilingRef } : {}),
        },
        ipAddress: params.ipAddress,
      },
      tx,
    );

    return updated;
  });
}

export async function submitTaskForApproval(params: {
  taskId: string;
  userId: string;
  approverId: string;
  submissionNote: string;
  filingReference?: string;
  workingPaperUrl?: string;
  ipAddress?: string | null;
}) {
  return prisma.$transaction(async (tx) => {
    const task = await tx.task.findFirst({
      where: { id: params.taskId, assignedToId: params.userId },
    });

    if (!task) {
      throw new AppError(404, 'NOT_FOUND', 'Task not found');
    }

    if (task.workflowStatus !== 'PENDING') {
      throw new AppError(
        409,
        'INVALID_WORKFLOW_STATE',
        'Only Pending tasks can be submitted for approval',
      );
    }

    const approver = await tx.user.findFirst({
      where: {
        id: params.approverId,
        isActive: true,
        role: { in: ['MANAGER', 'PRINCIPAL'] },
      },
      select: { id: true, fullName: true, role: true },
    });

    if (!approver) {
      throw new AppError(
        400,
        'INVALID_APPROVER',
        'Approver must be an active Manager or Principal',
      );
    }

    const approvalStatus: ApprovalStatus =
      approver.role === 'PRINCIPAL' ? 'PENDING_PRINCIPAL' : 'PENDING_MANAGER';
    const roleLabel = approver.role === 'PRINCIPAL' ? 'Principal' : 'Manager';
    const nextFilingRef = params.filingReference?.trim();
    const nextWorkingPaperUrl = params.workingPaperUrl?.trim();

    await tx.taskRemark.create({
      data: {
        taskId: task.id,
        authorId: params.userId,
        workStageSnapshot: task.workStage,
        eventType: RemarkEventType.SUBMITTED,
        body: `Submitted to ${approver.fullName} (${roleLabel}): ${params.submissionNote}`,
      },
    });

    const updated = await tx.task.update({
      where: { id: task.id },
      data: {
        workflowStatus: 'SUBMITTED',
        approverId: approver.id,
        approvalStatus,
        submissionNote: params.submissionNote,
        latestRemark: params.submissionNote,
        submittedAt: new Date(),
        ...(nextFilingRef ? { filingReference: nextFilingRef } : {}),
        ...(nextWorkingPaperUrl ? { workingPaperUrl: nextWorkingPaperUrl } : {}),
      },
      include: TASK_LIST_INCLUDE,
    });

    await writeAuditLog(
      {
        actorId: params.userId,
        action: 'TASK_SUBMITTED',
        entityType: 'TASK',
        entityId: task.id,
        metadata: {
          approverId: approver.id,
          approvalStatus,
          ...(nextFilingRef ? { filingReference: nextFilingRef } : {}),
        },
        ipAddress: params.ipAddress,
      },
      tx,
    );

    return updated;
  });
}

export async function withdrawSubmittedTask(params: {
  taskId: string;
  userId: string;
  ipAddress?: string | null;
}) {
  return prisma.$transaction(async (tx) => {
    const task = await tx.task.findFirst({
      where: { id: params.taskId, assignedToId: params.userId },
    });

    if (!task) {
      throw new AppError(404, 'NOT_FOUND', 'Task not found');
    }

    if (task.workflowStatus !== 'SUBMITTED') {
      throw new AppError(
        409,
        'INVALID_WORKFLOW_STATE',
        'Only Submitted tasks can be withdrawn',
      );
    }

    const withdrawNote = 'Task withdrawn from approval queue back to Pending Work.';

    await tx.taskRemark.create({
      data: {
        taskId: task.id,
        authorId: params.userId,
        workStageSnapshot: task.workStage,
        eventType: RemarkEventType.WITHDRAWN,
        body: withdrawNote,
      },
    });

    const updated = await tx.task.update({
      where: { id: task.id },
      data: {
        workflowStatus: 'PENDING',
        approvalStatus: 'NONE',
        approverId: null,
        submittedAt: null,
        latestRemark: withdrawNote,
      },
      include: TASK_LIST_INCLUDE,
    });

    await writeAuditLog(
      {
        actorId: params.userId,
        action: 'TASK_WITHDRAWN',
        entityType: 'TASK',
        entityId: task.id,
        ipAddress: params.ipAddress,
      },
      tx,
    );

    return updated;
  });
}
