import { z } from 'zod';

function isSafeWorkingPaperReference(value: string): boolean {
  const trimmed = value.trim();
  if (!trimmed) {
    return true;
  }
  if (/[\r\n\0<>]/.test(trimmed)) {
    return false;
  }
  if (/^https?:\/\//i.test(trimmed)) {
    try {
      const parsed = new URL(trimmed);
      return parsed.protocol === 'http:' || parsed.protocol === 'https:';
    } catch {
      return false;
    }
  }
  // Block dangerous URI schemes (javascript:, data:, vbscript:, file:, etc.) while allowing Windows drive paths (C:\...) and UNC/folder paths.
  if (/^[a-zA-Z]{2,}[a-zA-Z0-9+.-]*:/i.test(trimmed)) {
    return false;
  }
  return true;
}

const optionalFilingReferenceSchema = z
  .string()
  .trim()
  .max(120, 'Filing reference cannot exceed 120 characters')
  .optional();

const nullableFilingReferenceSchema = z
  .string()
  .trim()
  .max(120, 'Filing reference cannot exceed 120 characters')
  .nullable()
  .optional();

const optionalWorkingPaperUrlSchema = z
  .string()
  .trim()
  .max(500, 'Working paper link or path cannot exceed 500 characters')
  .refine(
    isSafeWorkingPaperReference,
    'Working paper link must be an http:// or https:// URL or a plain folder path',
  )
  .optional();

const nullableWorkingPaperUrlSchema = z
  .string()
  .trim()
  .max(500, 'Working paper link or path cannot exceed 500 characters')
  .refine(
    (val) => isSafeWorkingPaperReference(val),
    'Working paper link must be an http:// or https:// URL or a plain folder path',
  )
  .nullable()
  .optional();

export const taskIdParamsSchema = z
  .object({
    id: z.string().trim().min(1),
  })
  .strict();

export const listTasksQuerySchema = z
  .object({
    workflowStatus: z.enum(['PENDING', 'SUBMITTED', 'COMPLETED']).optional(),
    priority: z.enum(['CRITICAL', 'HIGH', 'REGULAR']).optional(),
    category: z.string().trim().max(50).optional(),
    month: z
      .string()
      .trim()
      .regex(/^\d{4}-(0[1-9]|1[0-2])$/, 'Month filter must be YYYY-MM')
      .optional(),
    approvalStatus: z
      .enum([
        'NONE',
        'PENDING_MANAGER',
        'PENDING_PRINCIPAL',
        'REVISION_REQUESTED',
        'APPROVED',
      ])
      .optional(),
    search: z.string().trim().max(100).optional(),
  })
  .strict();

export const batchCreateTasksBodySchema = z
  .object({
    clientIds: z
      .array(z.string().trim().min(1))
      .min(1, 'Select at least one client')
      .max(200, 'Cannot create tasks for more than 200 clients at once'),
    assignedToId: z.string().trim().min(1).optional(),
    mode: z.enum(['predefined', 'custom']),
    predefinedWorkId: z.string().trim().min(1).optional(),
    customTitle: z.string().trim().max(160).optional(),
    customCategory: z.string().trim().max(50).optional(),
    priority: z.enum(['CRITICAL', 'HIGH', 'REGULAR']),
    dueDate: z
      .string()
      .trim()
      .min(1, 'Due date is required')
      .refine((v) => !Number.isNaN(Date.parse(v)), 'Invalid due date'),
    period: z.string().trim().min(1, 'Period / FY is required').max(60),
    remarks: z.string().trim().max(1000).optional(),
  })
  .strict()
  .superRefine((data, ctx) => {
    if (data.mode === 'predefined' && !data.predefinedWorkId) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['predefinedWorkId'],
        message: 'Please select a predefined work item',
      });
    }
    if (data.mode === 'custom') {
      if (!data.customTitle || data.customTitle.trim().length < 3) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['customTitle'],
          message: 'Work title must be at least 3 characters',
        });
      }
      if (!data.customCategory || data.customCategory.trim().length === 0) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['customCategory'],
          message: 'Category is required for custom work',
        });
      }
    }
  });

export const updateStageBodySchema = z
  .object({
    workStage: z.enum(['STARTED', 'IN_PROGRESS', 'COMPLETED']),
    remark: z.string().trim().max(1000).optional(),
  })
  .strict();

export const addRemarkBodySchema = z
  .object({
    body: z.string().trim().min(1, 'Remark cannot be empty').max(1500),
  })
  .strict();

export const submitTaskBodySchema = z
  .object({
    approverId: z.string().trim().min(1, 'Approver is required'),
    submissionNote: z.string().trim().min(1, 'Submission remark is required').max(1500),
    filingReference: optionalFilingReferenceSchema,
    workingPaperUrl: optionalWorkingPaperUrlSchema,
  })
  .strict();

export const completeTaskBodySchema = z
  .object({
    note: z.string().trim().max(1000).optional(),
    filingReference: optionalFilingReferenceSchema,
    workingPaperUrl: optionalWorkingPaperUrlSchema,
  })
  .strict()
  .optional()
  .default({});

export const updateTaskBodySchema = z
  .object({
    assignedToId: z.string().trim().min(1).optional(),
    priority: z.enum(['CRITICAL', 'HIGH', 'REGULAR']).optional(),
    dueDate: z
      .string()
      .trim()
      .min(1, 'Due date cannot be empty')
      .refine((v) => !Number.isNaN(Date.parse(v)), 'Invalid due date')
      .optional(),
    period: z.string().trim().min(1, 'Period / FY cannot be empty').max(60).optional(),
    filingReference: nullableFilingReferenceSchema,
    workingPaperUrl: nullableWorkingPaperUrlSchema,
  })
  .strict()
  .refine(
    (data) =>
      data.assignedToId !== undefined ||
      data.priority !== undefined ||
      data.dueDate !== undefined ||
      data.period !== undefined ||
      data.filingReference !== undefined ||
      data.workingPaperUrl !== undefined,
    { message: 'Provide at least one field to update' },
  );
