import { z } from 'zod';

export const firmStatusTasksQuerySchema = z
  .object({
    status: z.enum(['PENDING', 'COMPLETED']).default('PENDING'),
    search: z.string().trim().max(100).optional(),
    assigneeId: z.string().trim().min(1).optional(),
    category: z.string().trim().max(50).optional(),
    priority: z.enum(['CRITICAL', 'HIGH', 'REGULAR']).optional(),
  })
  .strict();

export type FirmStatusTasksQuery = z.infer<typeof firmStatusTasksQuerySchema>;
