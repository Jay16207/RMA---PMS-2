import { NextFunction, Request, Response, Router } from 'express';
import { Prisma } from '@prisma/client';
import { z } from 'zod';
import { prisma } from '../../config/prisma';
import { requireAuth } from '../../middleware/auth.middleware';
import { validateRequest } from '../../middleware/validate.middleware';
import { sendSuccess } from '../../utils/apiResponse';

const predefinedWorksQuerySchema = z
  .object({
    category: z.string().trim().max(50).optional(),
  })
  .strict();

const predefinedWorksRouter = Router();

predefinedWorksRouter.use(requireAuth);

predefinedWorksRouter.get(
  '/',
  validateRequest({ query: predefinedWorksQuerySchema }),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { category } = req.query as z.infer<typeof predefinedWorksQuerySchema>;

      const where: Prisma.PredefinedWorkWhereInput = {
        isActive: true,
      };

      if (category && category !== 'All') {
        where.category = category;
      }

      const works = await prisma.predefinedWork.findMany({
        where,
        orderBy: { code: 'asc' },
        select: {
          id: true,
          code: true,
          title: true,
          category: true,
          defaultPriority: true,
          estDays: true,
        },
      });

      sendSuccess(res, { works });
    } catch (err) {
      next(err);
    }
  },
);

export { predefinedWorksRouter };
