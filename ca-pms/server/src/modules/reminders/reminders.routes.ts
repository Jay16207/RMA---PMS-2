import { NextFunction, Request, Response, Router } from 'express';
import { z } from 'zod';
import { prisma } from '../../config/prisma';
import { requireAuth } from '../../middleware/auth.middleware';
import { validateRequest } from '../../middleware/validate.middleware';
import { AppError, sendSuccess } from '../../utils/apiResponse';
import { writeAuditLog } from '../../utils/audit';

const idParamsSchema = z
  .object({
    id: z.string().trim().min(1),
  })
  .strict();

const createReminderBodySchema = z
  .object({
    text: z.string().trim().min(1, 'Reminder text is required').max(240),
    dueLabel: z.string().trim().min(1, 'Due time/label is required').max(80),
  })
  .strict();

const toggleReminderBodySchema = z
  .object({
    isDone: z.boolean(),
  })
  .strict();

const remindersRouter = Router();

remindersRouter.use(requireAuth);

remindersRouter.get('/', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const reminders = await prisma.reminder.findMany({
      where: { userId: req.user!.id },
      orderBy: [{ isDone: 'asc' }, { createdAt: 'desc' }],
    });
    sendSuccess(res, { reminders });
  } catch (err) {
    next(err);
  }
});

remindersRouter.post(
  '/',
  validateRequest({ body: createReminderBodySchema }),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const body = req.body as z.infer<typeof createReminderBodySchema>;
      const reminder = await prisma.reminder.create({
        data: {
          userId: req.user!.id,
          text: body.text,
          dueLabel: body.dueLabel,
          isDone: false,
        },
      });

      await writeAuditLog({
        actorId: req.user!.id,
        action: 'REMINDER_CREATED',
        entityType: 'REMINDER',
        entityId: reminder.id,
        ipAddress: req.ip,
      });

      sendSuccess(res, { reminder }, 201);
    } catch (err) {
      next(err);
    }
  },
);

remindersRouter.patch(
  '/:id',
  validateRequest({ params: idParamsSchema, body: toggleReminderBodySchema }),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { id } = req.params as z.infer<typeof idParamsSchema>;
      const body = req.body as z.infer<typeof toggleReminderBodySchema>;

      const existing = await prisma.reminder.findFirst({
        where: { id, userId: req.user!.id },
      });

      if (!existing) {
        return next(new AppError(404, 'NOT_FOUND', 'Reminder not found'));
      }

      const reminder = await prisma.reminder.update({
        where: { id: existing.id },
        data: { isDone: body.isDone },
      });

      sendSuccess(res, { reminder });
    } catch (err) {
      next(err);
    }
  },
);

remindersRouter.delete(
  '/:id',
  validateRequest({ params: idParamsSchema }),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { id } = req.params as z.infer<typeof idParamsSchema>;

      const existing = await prisma.reminder.findFirst({
        where: { id, userId: req.user!.id },
      });

      if (!existing) {
        return next(new AppError(404, 'NOT_FOUND', 'Reminder not found'));
      }

      await prisma.reminder.delete({ where: { id: existing.id } });
      sendSuccess(res, { deleted: true });
    } catch (err) {
      next(err);
    }
  },
);

export { remindersRouter };
