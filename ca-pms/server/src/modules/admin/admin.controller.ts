import { NextFunction, Request, Response } from 'express';
import { z } from 'zod';
import { sendSuccess } from '../../utils/apiResponse';
import {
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
import {
  bulkImportAdminClients,
  createAdminClient,
  createAdminPredefinedWork,
  createAdminUser,
  listAdminAuditLogs,
  listAdminClients,
  listAdminPredefinedWorks,
  listAdminUsers,
  resetAdminUserPassword,
  toggleAdminUserStatus,
  updateAdminClient,
  updateAdminPredefinedWork,
  updateAdminUser,
} from './admin.service';

export async function listAdminUsersController(
  _req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const data = await listAdminUsers();
    sendSuccess(res, data);
  } catch (err) {
    next(err);
  }
}

export async function createAdminUserController(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const body = req.body as z.infer<typeof createUserBodySchema>;
    const user = await createAdminUser({
      actorId: req.user!.id,
      userCode: body.userCode,
      fullName: body.fullName,
      role: body.role,
      password: body.password,
      ipAddress: req.ip,
    });
    sendSuccess(res, { user }, 201);
  } catch (err) {
    next(err);
  }
}

export async function updateAdminUserController(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const { id } = req.params as { id: string };
    const body = req.body as z.infer<typeof updateUserBodySchema>;
    const user = await updateAdminUser({
      actorId: req.user!.id,
      userId: id,
      userCode: body.userCode,
      fullName: body.fullName,
      role: body.role,
      ipAddress: req.ip,
    });
    sendSuccess(res, { user });
  } catch (err) {
    next(err);
  }
}

export async function resetAdminUserPasswordController(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const { id } = req.params as { id: string };
    const body = req.body as z.infer<typeof resetUserPasswordBodySchema>;
    const result = await resetAdminUserPassword({
      actorId: req.user!.id,
      userId: id,
      newPassword: body.newPassword,
      ipAddress: req.ip,
    });
    sendSuccess(res, result);
  } catch (err) {
    next(err);
  }
}

export async function toggleAdminUserStatusController(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const { id } = req.params as { id: string };
    const body = req.body as z.infer<typeof toggleUserStatusBodySchema>;
    const user = await toggleAdminUserStatus({
      actorId: req.user!.id,
      userId: id,
      isActive: body.isActive,
      ipAddress: req.ip,
    });
    sendSuccess(res, { user });
  } catch (err) {
    next(err);
  }
}

export async function listAdminClientsController(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const query = req.query as z.infer<typeof listAdminClientsQuerySchema>;
    const clients = await listAdminClients({
      search: query.search,
      entityType: query.entityType,
    });
    sendSuccess(res, { clients });
  } catch (err) {
    next(err);
  }
}

export async function createAdminClientController(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const body = req.body as z.infer<typeof createClientBodySchema>;
    const client = await createAdminClient({
      actorId: req.user!.id,
      clientCode: body.clientCode,
      name: body.name,
      entityType: body.entityType,
      gstin: body.gstin,
      pan: body.pan,
      isActive: body.isActive,
      ipAddress: req.ip,
    });
    sendSuccess(res, { client }, 201);
  } catch (err) {
    next(err);
  }
}

export async function updateAdminClientController(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const { id } = req.params as { id: string };
    const body = req.body as z.infer<typeof updateClientBodySchema>;
    const client = await updateAdminClient({
      actorId: req.user!.id,
      clientId: id,
      clientCode: body.clientCode,
      name: body.name,
      entityType: body.entityType,
      gstin: body.gstin,
      pan: body.pan,
      isActive: body.isActive,
      ipAddress: req.ip,
    });
    sendSuccess(res, { client });
  } catch (err) {
    next(err);
  }
}

export async function listAdminPredefinedWorksController(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const query = req.query as z.infer<typeof listAdminPredefinedWorksQuerySchema>;
    const works = await listAdminPredefinedWorks({ category: query.category });
    sendSuccess(res, { works });
  } catch (err) {
    next(err);
  }
}

export async function createAdminPredefinedWorkController(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const body = req.body as z.infer<typeof createPredefinedWorkBodySchema>;
    const work = await createAdminPredefinedWork({
      actorId: req.user!.id,
      code: body.code,
      title: body.title,
      category: body.category,
      defaultPriority: body.defaultPriority,
      estDays: body.estDays,
      isActive: body.isActive,
      ipAddress: req.ip,
    });
    sendSuccess(res, { work }, 201);
  } catch (err) {
    next(err);
  }
}

export async function updateAdminPredefinedWorkController(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const { id } = req.params as { id: string };
    const body = req.body as z.infer<typeof updatePredefinedWorkBodySchema>;
    const work = await updateAdminPredefinedWork({
      actorId: req.user!.id,
      workId: id,
      code: body.code,
      title: body.title,
      category: body.category,
      defaultPriority: body.defaultPriority,
      estDays: body.estDays,
      isActive: body.isActive,
      ipAddress: req.ip,
    });
    sendSuccess(res, { work });
  } catch (err) {
    next(err);
  }
}

export async function bulkImportAdminClientsController(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const body = req.body as z.infer<typeof bulkImportClientsBodySchema>;
    const result = await bulkImportAdminClients({
      actorId: req.user!.id,
      rows: body.rows,
      ipAddress: req.ip,
    });
    sendSuccess(res, result, 201);
  } catch (err) {
    next(err);
  }
}

export async function listAdminAuditLogsController(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const query = req.query as unknown as z.infer<typeof listAuditLogsQuerySchema>;
    const data = await listAdminAuditLogs({
      page: Number(query.page) || 1,
      limit: Number(query.limit) || 50,
      action: query.action,
    });
    sendSuccess(res, data);
  } catch (err) {
    next(err);
  }
}
