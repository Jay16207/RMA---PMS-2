import { z } from 'zod';

export const messageIdParamsSchema = z
  .object({
    id: z.string().trim().min(1),
  })
  .strict();

export const listMessagesQuerySchema = z
  .object({
    filter: z.enum(['all', 'unread']).default('all'),
    search: z.string().trim().max(100).optional(),
  })
  .strict();

export const createMessageBodySchema = z
  .object({
    recipientId: z.string().trim().min(1, 'Recipient is required'),
    subject: z.string().trim().min(1, 'Subject is required').max(160),
    body: z.string().trim().min(1, 'Message body is required').max(3000),
  })
  .strict();

export const markMessageReadBodySchema = z
  .object({
    isRead: z.boolean(),
  })
  .strict();

export const replyMessageBodySchema = z
  .object({
    body: z.string().trim().min(1, 'Reply cannot be empty').max(2000),
  })
  .strict();
