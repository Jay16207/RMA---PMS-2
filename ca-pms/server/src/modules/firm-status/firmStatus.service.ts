import { Prisma, TaskPriority } from '@prisma/client';
import { prisma } from '../../config/prisma';

const SAFE_ASSIGNEE_SELECT = {
  id: true,
  userCode: true,
  fullName: true,
  role: true,
} as const;

const FIRM_TASK_INCLUDE = {
  client: {
    select: {
      id: true,
      clientCode: true,
      name: true,
      entityType: true,
    },
  },
  assignedTo: { select: SAFE_ASSIGNEE_SELECT },
  assignedBy: { select: SAFE_ASSIGNEE_SELECT },
  approver: { select: SAFE_ASSIGNEE_SELECT },
  _count: {
    select: { remarkTrail: true },
  },
} as const;

export async function getFirmStatusSummary() {
  const now = new Date();
  const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);
  const startOfNextMonth = new Date(now.getFullYear(), now.getMonth() + 1, 1);

  const [
    pendingCount,
    criticalPendingCount,
    completedCount,
    completedThisMonthCount,
    pendingPreview,
    completedPreview,
  ] = await Promise.all([
    prisma.task.count({
      where: { workflowStatus: 'PENDING' },
    }),
    prisma.task.count({
      where: { workflowStatus: 'PENDING', priority: 'CRITICAL' },
    }),
    prisma.task.count({
      where: { workflowStatus: 'COMPLETED' },
    }),
    prisma.task.count({
      where: {
        workflowStatus: 'COMPLETED',
        completedAt: { gte: startOfMonth, lt: startOfNextMonth },
      },
    }),
    prisma.task.findMany({
      where: { workflowStatus: 'PENDING' },
      orderBy: { dueDate: 'asc' },
      take: 4,
      include: FIRM_TASK_INCLUDE,
    }),
    prisma.task.findMany({
      where: { workflowStatus: 'COMPLETED' },
      orderBy: { completedAt: 'desc' },
      take: 4,
      include: FIRM_TASK_INCLUDE,
    }),
  ]);

  return {
    pendingCount,
    criticalPendingCount,
    completedCount,
    completedThisMonthCount,
    pendingPreview,
    completedPreview,
  };
}

export async function listFirmStatusTasks(params: {
  status: 'PENDING' | 'COMPLETED';
  search?: string;
  assigneeId?: string;
  category?: string;
  priority?: TaskPriority;
}) {
  const where: Prisma.TaskWhereInput = {
    workflowStatus: params.status,
  };

  if (params.assigneeId && params.assigneeId !== 'ALL') {
    where.assignedToId = params.assigneeId;
  }

  if (params.category && params.category !== 'All') {
    where.category = params.category;
  }

  if (params.priority) {
    where.priority = params.priority;
  }

  if (params.search) {
    where.OR = [
      { title: { contains: params.search, mode: 'insensitive' } },
      { taskCode: { contains: params.search, mode: 'insensitive' } },
      { period: { contains: params.search, mode: 'insensitive' } },
      { client: { name: { contains: params.search, mode: 'insensitive' } } },
      { client: { clientCode: { contains: params.search, mode: 'insensitive' } } },
      { assignedTo: { fullName: { contains: params.search, mode: 'insensitive' } } },
      { assignedTo: { userCode: { contains: params.search, mode: 'insensitive' } } },
    ];
  }

  const orderBy: Prisma.TaskOrderByWithRelationInput[] =
    params.status === 'PENDING'
      ? [{ dueDate: 'asc' }, { priority: 'asc' }]
      : [{ completedAt: 'desc' }, { updatedAt: 'desc' }];

  const [tasks, pendingCount, completedCount] = await Promise.all([
    prisma.task.findMany({
      where,
      orderBy,
      include: FIRM_TASK_INCLUDE,
    }),
    prisma.task.count({ where: { workflowStatus: 'PENDING' } }),
    prisma.task.count({ where: { workflowStatus: 'COMPLETED' } }),
  ]);

  return { tasks, pendingCount, completedCount };
}
