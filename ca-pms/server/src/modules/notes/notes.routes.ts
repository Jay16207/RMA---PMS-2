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

const createNoteBodySchema = z
  .object({
    title: z.string().trim().min(1, 'Note title is required').max(120),
    body: z.string().trim().min(1, 'Note content is required').max(2000),
  })
  .strict();

const updateNoteBodySchema = z
  .object({
    title: z.string().trim().min(1, 'Note title is required').max(120).optional(),
    body: z.string().trim().min(1, 'Note content is required').max(2000).optional(),
  })
  .strict()
  .refine((data) => data.title !== undefined || data.body !== undefined, {
    message: 'Provide title or body to update',
  });

const notesRouter = Router();

notesRouter.use(requireAuth);

notesRouter.get('/', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const notes = await prisma.note.findMany({
      where: { userId: req.user!.id },
      orderBy: { updatedAt: 'desc' },
    });
    sendSuccess(res, { notes });
  } catch (err) {
    next(err);
  }
});

notesRouter.post(
  '/',
  validateRequest({ body: createNoteBodySchema }),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const body = req.body as z.infer<typeof createNoteBodySchema>;
      const note = await prisma.note.create({
        data: {
          userId: req.user!.id,
          title: body.title,
          body: body.body,
        },
      });

      await writeAuditLog({
        actorId: req.user!.id,
        action: 'NOTE_CREATED',
        entityType: 'NOTE',
        entityId: note.id,
        ipAddress: req.ip,
      });

      sendSuccess(res, { note }, 201);
    } catch (err) {
      next(err);
    }
  },
);

notesRouter.patch(
  '/:id',
  validateRequest({ params: idParamsSchema, body: updateNoteBodySchema }),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { id } = req.params as z.infer<typeof idParamsSchema>;
      const body = req.body as z.infer<typeof updateNoteBodySchema>;
      const existing = await prisma.note.findFirst({
        where: { id, userId: req.user!.id },
      });

      if (!existing) {
        return next(new AppError(404, 'NOT_FOUND', 'Note not found'));
      }

      const note = await prisma.note.update({
        where: { id: existing.id },
        data: {
          ...(body.title !== undefined ? { title: body.title } : {}),
          ...(body.body !== undefined ? { body: body.body } : {}),
        },
      });

      await writeAuditLog({
        actorId: req.user!.id,
        action: 'NOTE_UPDATED',
        entityType: 'NOTE',
        entityId: note.id,
        ipAddress: req.ip,
      });

      sendSuccess(res, { note });
    } catch (err) {
      next(err);
    }
  },
);

notesRouter.delete(
  '/:id',
  validateRequest({ params: idParamsSchema }),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { id } = req.params as z.infer<typeof idParamsSchema>;
      const existing = await prisma.note.findFirst({
        where: { id, userId: req.user!.id },
      });

      if (!existing) {
        return next(new AppError(404, 'NOT_FOUND', 'Note not found'));
      }

      await prisma.note.delete({ where: { id: existing.id } });
      sendSuccess(res, { deleted: true });
    } catch (err) {
      next(err);
    }
  },
);

export { notesRouter };
