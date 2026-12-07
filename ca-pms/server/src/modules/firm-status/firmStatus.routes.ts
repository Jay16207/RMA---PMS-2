import { Router } from 'express';
import { requireAuth } from '../../middleware/auth.middleware';
import { requireRole } from '../../middleware/rbac.middleware';
import { validateRequest } from '../../middleware/validate.middleware';
import {
  getFirmStatusSummaryController,
  listFirmStatusTasksController,
} from './firmStatus.controller';
import { firmStatusTasksQuerySchema } from './firmStatus.schema';

const firmStatusRouter = Router();

firmStatusRouter.use(requireAuth, requireRole('PRINCIPAL', 'MANAGER'));

firmStatusRouter.get('/summary', getFirmStatusSummaryController);
firmStatusRouter.get(
  '/tasks',
  validateRequest({ query: firmStatusTasksQuerySchema }),
  listFirmStatusTasksController,
);

export { firmStatusRouter };
