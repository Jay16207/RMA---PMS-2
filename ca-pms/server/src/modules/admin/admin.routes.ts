import { Router } from 'express';
import { requireAuth } from '../../middleware/auth.middleware';
import { requireRole } from '../../middleware/rbac.middleware';
import { validateRequest } from '../../middleware/validate.middleware';
import {
  bulkImportAdminClientsController,
  createAdminClientController,
  createAdminPredefinedWorkController,
  createAdminUserController,
  listAdminAuditLogsController,
  listAdminClientsController,
  listAdminPredefinedWorksController,
  listAdminUsersController,
  resetAdminUserPasswordController,
  toggleAdminUserStatusController,
  updateAdminClientController,
  updateAdminPredefinedWorkController,
  updateAdminUserController,
} from './admin.controller';
import {
  adminIdParamsSchema,
  bulkImportClientsBodySchema,
  createClientBodySchema,
  createPredefinedWorkBodySchema,
  createUserBodySchema,
  listAdminClientsQuerySchema,
  listAdminPredefinedWorksQuerySchema,
  listAuditLogsQuerySchema,
  resetUserPasswordBodySchema,
  toggleUserStatusBodySchema,
  updateClientBodySchema,
  updatePredefinedWorkBodySchema,
  updateUserBodySchema,
} from './admin.schema';

const adminRouter = Router();

adminRouter.use(requireAuth, requireRole('PRINCIPAL'));

// Team & Passwords
adminRouter.get('/users', listAdminUsersController);
adminRouter.post(
  '/users',
  validateRequest({ body: createUserBodySchema }),
  createAdminUserController,
);
adminRouter.patch(
  '/users/:id',
  validateRequest({ params: adminIdParamsSchema, body: updateUserBodySchema }),
  updateAdminUserController,
);
adminRouter.post(
  '/users/:id/reset-password',
  validateRequest({
    params: adminIdParamsSchema,
    body: resetUserPasswordBodySchema,
  }),
  resetAdminUserPasswordController,
);
adminRouter.patch(
  '/users/:id/status',
  validateRequest({
    params: adminIdParamsSchema,
    body: toggleUserStatusBodySchema,
  }),
  toggleAdminUserStatusController,
);

// Client Master
adminRouter.get(
  '/clients',
  validateRequest({ query: listAdminClientsQuerySchema }),
  listAdminClientsController,
);
adminRouter.post(
  '/clients/bulk',
  validateRequest({ body: bulkImportClientsBodySchema }),
  bulkImportAdminClientsController,
);
adminRouter.post(
  '/clients',
  validateRequest({ body: createClientBodySchema }),
  createAdminClientController,
);
adminRouter.patch(
  '/clients/:id',
  validateRequest({ params: adminIdParamsSchema, body: updateClientBodySchema }),
  updateAdminClientController,
);

// Predefined Works
adminRouter.get(
  '/predefined-works',
  validateRequest({ query: listAdminPredefinedWorksQuerySchema }),
  listAdminPredefinedWorksController,
);
adminRouter.post(
  '/predefined-works',
  validateRequest({ body: createPredefinedWorkBodySchema }),
  createAdminPredefinedWorkController,
);
adminRouter.patch(
  '/predefined-works/:id',
  validateRequest({
    params: adminIdParamsSchema,
    body: updatePredefinedWorkBodySchema,
  }),
  updateAdminPredefinedWorkController,
);

// Audit Logs (Read-only)
adminRouter.get(
  '/audit-logs',
  validateRequest({ query: listAuditLogsQuerySchema }),
  listAdminAuditLogsController,
);

export { adminRouter };
