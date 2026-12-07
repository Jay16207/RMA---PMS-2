import { z } from 'zod';

export const loginBodySchema = z
  .object({
    userCode: z
      .string()
      .trim()
      .min(2, 'User ID is required')
      .max(32, 'User ID is too long'),
    password: z
      .string()
      .min(1, 'Password is required')
      .max(128, 'Password is too long'),
  })
  .strict();

export const changePasswordBodySchema = z
  .object({
    currentPassword: z
      .string()
      .min(1, 'Current password is required')
      .max(128, 'Password is too long'),
    newPassword: z
      .string()
      .min(8, 'New password must be at least 8 characters long')
      .max(128, 'Password is too long'),
  })
  .strict();

export type LoginBody = z.infer<typeof loginBodySchema>;
export type ChangePasswordBody = z.infer<typeof changePasswordBodySchema>;
