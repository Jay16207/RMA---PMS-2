import { NextFunction, Request, Response, Router } from 'express';
import { z } from 'zod';
import { requireAuth } from '../../middleware/auth.middleware';
import { requireRole } from '../../middleware/rbac.middleware';
import { validateRequest } from '../../middleware/validate.middleware';
import { sendSuccess } from '../../utils/apiResponse';
import {
  addRemarkBodySchema,
  batchCreateTasksBodySchema,
  completeTaskBodySchema,
  listTasksQuerySchema,
  submitTaskBodySchema,
  taskIdParamsSchema,
  updateStageBodySchema,
  updateTaskBodySchema,
} from './tasks.schema';
import {
  addTaskRemark,
  completeTaskAsPrincipal,
  createBatchTasks,
  getPendingTaskSummary,
  getTaskDetails,
  listUserTasks,
  submitTaskForApproval,
  updateTaskByLead,
  updateTaskWorkStage,
  withdrawSubmittedTask,
} from './tasks.service';

const tasksRouter = Router();

tasksRouter.use(requireAuth);

tasksRouter.get('/summary', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const summary = await getPendingTaskSummary(req.user!.id);
    sendSuccess(res, summary);
  } catch (err) {
    next(err);
  }
});

tasksRouter.get(
  '/',
  validateRequest({ query: listTasksQuerySchema }),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const query = req.query as z.infer<typeof listTasksQuerySchema>;
      const tasks = await listUserTasks({
        userId: req.user!.id,
        workflowStatus: query.workflowStatus,
        priority: query.priority,
        category: query.category,
        month: query.month,
        approvalStatus: query.approvalStatus,
        search: query.search,
      });
      sendSuccess(res, { tasks });
    } catch (err) {
      next(err);
    }
  },
);

tasksRouter.post(
  '/batch',
  validateRequest({ body: batchCreateTasksBodySchema }),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const body = req.body as z.infer<typeof batchCreateTasksBodySchema>;
      const tasks = await createBatchTasks({
        userId: req.user!.id,
        userRole: req.user!.role,
        assignedToId: body.assignedToId,
        clientIds: body.clientIds,
        mode: body.mode,
        predefinedWorkId: body.predefinedWorkId,
        customTitle: body.customTitle,
        customCategory: body.customCategory,
        priority: body.priority,
        dueDate: body.dueDate,
        period: body.period,
        remarks: body.remarks,
        ipAddress: req.ip,
      });
      sendSuccess(res, { tasks, count: tasks.length }, 201);
    } catch (err) {
      next(err);
    }
  },
);

tasksRouter.get(
  '/:id',
  validateRequest({ params: taskIdParamsSchema }),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { id } = req.params as z.infer<typeof taskIdParamsSchema>;
      const task = await getTaskDetails({
        taskId: id,
        userId: req.user!.id,
        userRole: req.user!.role,
      });
      sendSuccess(res, { task });
    } catch (err) {
      next(err);
    }
  },
);

tasksRouter.patch(
  '/:id',
  requireRole('PRINCIPAL', 'MANAGER'),
  validateRequest({ params: taskIdParamsSchema, body: updateTaskBodySchema }),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { id } = req.params as z.infer<typeof taskIdParamsSchema>;
      const body = req.body as z.infer<typeof updateTaskBodySchema>;
      const task = await updateTaskByLead({
        taskId: id,
        actorId: req.user!.id,
        assignedToId: body.assignedToId,
        priority: body.priority,
        dueDate: body.dueDate,
        period: body.period,
        filingReference: body.filingReference,
        workingPaperUrl: body.workingPaperUrl,
        ipAddress: req.ip,
      });
      sendSuccess(res, { task });
    } catch (err) {
      next(err);
    }
  },
);

tasksRouter.patch(
  '/:id/stage',
  validateRequest({ params: taskIdParamsSchema, body: updateStageBodySchema }),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { id } = req.params as z.infer<typeof taskIdParamsSchema>;
      const body = req.body as z.infer<typeof updateStageBodySchema>;
      const task = await updateTaskWorkStage({
        taskId: id,
        userId: req.user!.id,
        userRole: req.user!.role,
        workStage: body.workStage,
        remark: body.remark,
        ipAddress: req.ip,
      });
      sendSuccess(res, { task });
    } catch (err) {
      next(err);
    }
  },
);

tasksRouter.post(
  '/:id/remarks',
  validateRequest({ params: taskIdParamsSchema, body: addRemarkBodySchema }),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { id } = req.params as z.infer<typeof taskIdParamsSchema>;
      const body = req.body as z.infer<typeof addRemarkBodySchema>;
      const remark = await addTaskRemark({
        taskId: id,
        userId: req.user!.id,
        userRole: req.user!.role,
        body: body.body,
        ipAddress: req.ip,
      });
      sendSuccess(res, { remark }, 201);
    } catch (err) {
      next(err);
    }
  },
);

tasksRouter.post(
  '/:id/complete',
  requireRole('PRINCIPAL'),
  validateRequest({ params: taskIdParamsSchema, body: completeTaskBodySchema }),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { id } = req.params as z.infer<typeof taskIdParamsSchema>;
      const body = (req.body ?? {}) as z.infer<typeof completeTaskBodySchema>;
      const task = await completeTaskAsPrincipal({
        taskId: id,
        userId: req.user!.id,
        note: body.note,
        filingReference: body.filingReference,
        workingPaperUrl: body.workingPaperUrl,
        ipAddress: req.ip,
      });
      sendSuccess(res, { task });
    } catch (err) {
      next(err);
    }
  },
);

tasksRouter.post(
  '/:id/submit',
  validateRequest({ params: taskIdParamsSchema, body: submitTaskBodySchema }),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { id } = req.params as z.infer<typeof taskIdParamsSchema>;
      const body = req.body as z.infer<typeof submitTaskBodySchema>;
      const task = await submitTaskForApproval({
        taskId: id,
        userId: req.user!.id,
        approverId: body.approverId,
        submissionNote: body.submissionNote,
        filingReference: body.filingReference,
        workingPaperUrl: body.workingPaperUrl,
        ipAddress: req.ip,
      });
      sendSuccess(res, { task });
    } catch (err) {
      next(err);
    }
  },
);

tasksRouter.post(
  '/:id/withdraw',
  validateRequest({ params: taskIdParamsSchema }),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { id } = req.params as z.infer<typeof taskIdParamsSchema>;
      const task = await withdrawSubmittedTask({
        taskId: id,
        userId: req.user!.id,
        ipAddress: req.ip,
      });
      sendSuccess(res, { task });
    } catch (err) {
      next(err);
    }
  },
);

export { tasksRouter };
