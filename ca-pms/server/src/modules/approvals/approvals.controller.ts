import { NextFunction, Request, Response } from 'express';
import { sendSuccess } from '../../utils/apiResponse';
import {
  ApproveTaskBody,
  ListApprovalsQuery,
  RequestRevisionBody,
} from './approvals.schema';
import {
  approveSubmittedTask,
  listSubmittedApprovals,
  requestTaskRevision,
} from './approvals.service';

export async function listApprovalsController(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const query = req.query as unknown as ListApprovalsQuery;
    const data = await listSubmittedApprovals({
      approvalStatus: query.approvalStatus,
    });
    sendSuccess(res, data);
  } catch (err) {
    next(err);
  }
}

export async function approveTaskController(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const { taskId } = req.params as { taskId: string };
    const body = (req.body ?? {}) as ApproveTaskBody;
    const task = await approveSubmittedTask({
      taskId,
      actorId: req.user!.id,
      note: body.note,
      ipAddress: req.ip,
    });
    sendSuccess(res, { task });
  } catch (err) {
    next(err);
  }
}

export async function requestRevisionController(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const { taskId } = req.params as { taskId: string };
    const body = req.body as RequestRevisionBody;
    const task = await requestTaskRevision({
      taskId,
      actorId: req.user!.id,
      note: body.note,
      ipAddress: req.ip,
    });
    sendSuccess(res, { task });
  } catch (err) {
    next(err);
  }
}
