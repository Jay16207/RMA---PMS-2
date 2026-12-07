import { NextFunction, Request, Response, Router } from 'express';
import { Prisma } from '@prisma/client';
import { z } from 'zod';
import { prisma } from '../../config/prisma';
import { requireAuth } from '../../middleware/auth.middleware';
import { validateRequest } from '../../middleware/validate.middleware';
import { sendSuccess } from '../../utils/apiResponse';

const clientsQuerySchema = z
  .object({
    search: z.string().trim().max(100).optional(),
    entityType: z.string().trim().max(50).optional(),
  })
  .strict();

const clientsRouter = Router();

clientsRouter.use(requireAuth);

clientsRouter.get(
  '/',
  validateRequest({ query: clientsQuerySchema }),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { search, entityType } = req.query as z.infer<typeof clientsQuerySchema>;

      const where: Prisma.ClientWhereInput = {
        isActive: true,
      };

      if (entityType && entityType !== 'All') {
        where.entityType = entityType;
      }

      if (search) {
        where.OR = [
          { name: { contains: search, mode: 'insensitive' } },
          { clientCode: { contains: search, mode: 'insensitive' } },
          { gstin: { contains: search, mode: 'insensitive' } },
          { pan: { contains: search, mode: 'insensitive' } },
        ];
      }

      const clients = await prisma.client.findMany({
        where,
        orderBy: { clientCode: 'asc' },
        select: {
          id: true,
          clientCode: true,
          name: true,
          entityType: true,
          gstin: true,
          pan: true,
        },
      });

      sendSuccess(res, { clients });
    } catch (err) {
      next(err);
    }
  },
);

export { clientsRouter };
