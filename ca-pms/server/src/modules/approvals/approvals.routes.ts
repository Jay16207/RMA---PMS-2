import { Router } from 'express';
import { requireAuth } from '../../middleware/auth.middleware';
import { requireRole } from '../../middleware/rbac.middleware';
import { validateRequest } from '../../middleware/validate.middleware';
import {
  approveTaskController,
  listApprovalsController,
  requestRevisionController,
} from './approvals.controller';
import {
  approvalTaskParamsSchema,
  approveTaskBodySchema,
  listApprovalsQuerySchema,
  requestRevisionBodySchema,
} from './approvals.schema';

const approvalsRouter = Router();

approvalsRouter.use(requireAuth, requireRole('PRINCIPAL', 'MANAGER'));

approvalsRouter.get(
  '/',
  validateRequest({ query: listApprovalsQuerySchema }),
  listApprovalsController,
);

approvalsRouter.post(
  '/:taskId/approve',
  validateRequest({ params: approvalTaskParamsSchema, body: approveTaskBodySchema }),
  approveTaskController,
);

approvalsRouter.post(
  '/:taskId/request-revision',
  validateRequest({
    params: approvalTaskParamsSchema,
    body: requestRevisionBodySchema,
  }),
  requestRevisionController,
);

export { approvalsRouter };
