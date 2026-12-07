import { NextFunction, Request, Response, Router } from 'express';
import { prisma } from '../../config/prisma';
import { requireAuth } from '../../middleware/auth.middleware';
import { sendSuccess } from '../../utils/apiResponse';
import { MESSAGE_INCLUDE } from '../messages/messages.service';

const dashboardRouter = Router();

dashboardRouter.use(requireAuth);

dashboardRouter.get('/', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const userId = req.user!.id;
    const isLead =
      req.user!.role === 'PRINCIPAL' || req.user!.role === 'MANAGER';
    const isApprover = isLead;
    const now = new Date();
    const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);
    const startOfNextMonth = new Date(now.getFullYear(), now.getMonth() + 1, 1);

    const [
      unreadMessageCount,
      recentMessages,
      reminders,
      notes,
      pendingTasksPreview,
      completedThisMonth,
      myWorkPending,
      completedTotal,
      submittedTotal,
      firmPendingCount,
      approvalsCount,
    ] = await Promise.all([
      prisma.message.count({
        where: { recipientId: userId, isRead: false },
      }),
      prisma.message.findMany({
        where: { recipientId: userId },
        orderBy: { createdAt: 'desc' },
        take: 6,
        include: MESSAGE_INCLUDE,
      }),
      prisma.reminder.findMany({
        where: { userId },
        orderBy: [{ isDone: 'asc' }, { createdAt: 'desc' }],
      }),
      prisma.note.findMany({
        where: { userId },
        orderBy: { updatedAt: 'desc' },
      }),
      prisma.task.findMany({
        where: { assignedToId: userId, workflowStatus: 'PENDING' },
        orderBy: [{ priority: 'asc' }, { dueDate: 'asc' }],
        take: 6,
        include: {
          client: { select: { id: true, clientCode: true, name: true, entityType: true } },
          assignedBy: {
            select: { id: true, userCode: true, fullName: true, initials: true, role: true },
          },
        },
      }),
      prisma.task.findMany({
        where: {
          assignedToId: userId,
          workflowStatus: 'COMPLETED',
          completedAt: { gte: startOfMonth, lt: startOfNextMonth },
        },
        orderBy: { completedAt: 'desc' },
        take: 6,
        include: {
          client: { select: { id: true, clientCode: true, name: true, entityType: true } },
          approver: {
            select: { id: true, userCode: true, fullName: true, initials: true, role: true },
          },
        },
      }),
      prisma.task.count({
        where: { assignedToId: userId, workflowStatus: 'PENDING' },
      }),
      prisma.task.count({
        where: { assignedToId: userId, workflowStatus: 'COMPLETED' },
      }),
      prisma.task.count({
        where: { assignedToId: userId, workflowStatus: 'SUBMITTED' },
      }),
      isLead
        ? prisma.task.count({ where: { workflowStatus: 'PENDING' } })
        : Promise.resolve(null),
      isApprover
        ? prisma.task.count({ where: { workflowStatus: 'SUBMITTED' } })
        : Promise.resolve(null),
    ]);

    sendSuccess(res, {
      unreadMessageCount,
      recentMessages,
      reminders,
      notes,
      pendingTasksPreview,
      completedThisMonth,
      ...(firmPendingCount !== null ? { firmPendingCount } : {}),
      ...(approvalsCount !== null ? { approvalsCount } : {}),
      tabCounts: {
        myWorkPending,
        completedTotal,
        submittedTotal,
        unreadMessages: unreadMessageCount,
        ...(firmPendingCount !== null ? { firmPendingCount } : {}),
        ...(approvalsCount !== null ? { approvalsCount } : {}),
      },
    });
  } catch (err) {
    next(err);
  }
});

dashboardRouter.get('/counts', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const userId = req.user!.id;
    const isLead =
      req.user!.role === 'PRINCIPAL' || req.user!.role === 'MANAGER';
    const isApprover = isLead;
    const [
      myWorkPending,
      completedTotal,
      submittedTotal,
      unreadMessages,
      firmPendingCount,
      approvalsCount,
    ] = await Promise.all([
      prisma.task.count({ where: { assignedToId: userId, workflowStatus: 'PENDING' } }),
      prisma.task.count({ where: { assignedToId: userId, workflowStatus: 'COMPLETED' } }),
      prisma.task.count({ where: { assignedToId: userId, workflowStatus: 'SUBMITTED' } }),
      prisma.message.count({ where: { recipientId: userId, isRead: false } }),
      isLead
        ? prisma.task.count({ where: { workflowStatus: 'PENDING' } })
        : Promise.resolve(null),
      isApprover
        ? prisma.task.count({ where: { workflowStatus: 'SUBMITTED' } })
        : Promise.resolve(null),
    ]);

    sendSuccess(res, {
      myWorkPending,
      completedTotal,
      submittedTotal,
      unreadMessages,
      ...(firmPendingCount !== null ? { firmPendingCount } : {}),
      ...(approvalsCount !== null ? { approvalsCount } : {}),
    });
  } catch (err) {
    next(err);
  }
});

export { dashboardRouter };
