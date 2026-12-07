import { z } from 'zod';

export const approvalTaskParamsSchema = z
  .object({
    taskId: z.string().trim().min(1),
  })
  .strict();

export const listApprovalsQuerySchema = z
  .object({
    approvalStatus: z
      .enum(['ALL', 'PENDING_PRINCIPAL', 'PENDING_MANAGER', 'REVISION_REQUESTED'])
      .default('ALL'),
  })
  .strict();

export const approveTaskBodySchema = z
  .object({
    note: z.string().trim().max(1000).optional(),
  })
  .strict()
  .optional()
  .default({});

export const requestRevisionBodySchema = z
  .object({
    note: z
      .string()
      .trim()
      .min(3, 'Revision instructions must be at least 3 characters')
      .max(1500),
  })
  .strict();

export type ListApprovalsQuery = z.infer<typeof listApprovalsQuerySchema>;
export type ApproveTaskBody = z.infer<typeof approveTaskBodySchema>;
export type RequestRevisionBody = z.infer<typeof requestRevisionBodySchema>;
