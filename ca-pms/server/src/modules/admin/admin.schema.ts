import { z } from 'zod';

export const adminIdParamsSchema = z
  .object({
    id: z.string().trim().min(1),
  })
  .strict();

export const createUserBodySchema = z
  .object({
    userCode: z
      .string()
      .trim()
      .min(2, 'User ID must be at least 2 characters')
      .max(32, 'User ID cannot exceed 32 characters'),
    fullName: z
      .string()
      .trim()
      .min(2, 'Full name is required')
      .max(100, 'Full name cannot exceed 100 characters'),
    role: z.enum(['ARTICLE_ASSISTANT', 'ACCOUNTANT', 'MANAGER', 'PRINCIPAL']),
    password: z
      .string()
      .min(8, 'Password must be at least 8 characters long')
      .max(128, 'Password is too long'),
  })
  .strict();

export const updateUserBodySchema = z
  .object({
    userCode: z
      .string()
      .trim()
      .min(2, 'User ID must be at least 2 characters')
      .max(32)
      .optional(),
    fullName: z
      .string()
      .trim()
      .min(2, 'Full name is required')
      .max(100)
      .optional(),
    role: z
      .enum(['ARTICLE_ASSISTANT', 'ACCOUNTANT', 'MANAGER', 'PRINCIPAL'])
      .optional(),
  })
  .strict()
  .refine(
    (data) =>
      data.userCode !== undefined ||
      data.fullName !== undefined ||
      data.role !== undefined,
    'At least one field must be provided to update',
  );

export const resetUserPasswordBodySchema = z
  .object({
    newPassword: z
      .string()
      .min(8, 'New password must be at least 8 characters long')
      .max(128, 'Password is too long'),
  })
  .strict();

export const toggleUserStatusBodySchema = z
  .object({
    isActive: z.boolean(),
  })
  .strict();

export const listAdminClientsQuerySchema = z
  .object({
    search: z.string().trim().max(100).optional(),
    entityType: z.string().trim().max(50).optional(),
  })
  .strict();

export const createClientBodySchema = z
  .object({
    clientCode: z
      .string()
      .trim()
      .min(2, 'Client code is required')
      .max(32),
    name: z
      .string()
      .trim()
      .min(2, 'Client name is required')
      .max(160),
    entityType: z.string().trim().min(2, 'Entity type is required').max(50),
    gstin: z.string().trim().max(20).nullable().optional(),
    pan: z.string().trim().max(20).nullable().optional(),
    isActive: z.boolean().optional(),
  })
  .strict();

export const updateClientBodySchema = z
  .object({
    clientCode: z.string().trim().min(2).max(32).optional(),
    name: z.string().trim().min(2).max(160).optional(),
    entityType: z.string().trim().min(2).max(50).optional(),
    gstin: z.string().trim().max(20).nullable().optional(),
    pan: z.string().trim().max(20).nullable().optional(),
    isActive: z.boolean().optional(),
  })
  .strict();

export const listAdminPredefinedWorksQuerySchema = z
  .object({
    category: z.string().trim().max(50).optional(),
  })
  .strict();

export const createPredefinedWorkBodySchema = z
  .object({
    code: z.string().trim().min(2, 'Work code is required').max(32),
    title: z.string().trim().min(3, 'Title is required').max(160),
    category: z.string().trim().min(2, 'Category is required').max(50),
    defaultPriority: z.enum(['CRITICAL', 'HIGH', 'REGULAR']),
    estDays: z.coerce.number().int().min(1).max(365),
    isActive: z.boolean().optional(),
  })
  .strict();

export const updatePredefinedWorkBodySchema = z
  .object({
    code: z.string().trim().min(2).max(32).optional(),
    title: z.string().trim().min(3).max(160).optional(),
    category: z.string().trim().min(2).max(50).optional(),
    defaultPriority: z.enum(['CRITICAL', 'HIGH', 'REGULAR']).optional(),
    estDays: z.coerce.number().int().min(1).max(365).optional(),
    isActive: z.boolean().optional(),
  })
  .strict();

export const bulkImportClientRowSchema = z
  .object({
    clientCode: z.string().trim().min(2, 'Client code is required').max(32),
    name: z.string().trim().min(2, 'Client name is required').max(160),
    entityType: z.string().trim().min(2, 'Entity type is required').max(50),
    gstin: z.string().trim().max(20).nullable().optional(),
    pan: z.string().trim().max(20).nullable().optional(),
  })
  .strict();

export const bulkImportClientsBodySchema = z
  .object({
    rows: z
      .array(bulkImportClientRowSchema)
      .min(1, 'Provide at least one client row')
      .max(300, 'Cannot import more than 300 clients at once'),
  })
  .strict();

export const listAuditLogsQuerySchema = z
  .object({
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(100).default(50),
    action: z.string().trim().max(80).optional(),
  })
  .strict();
