import { NextFunction, Request, Response } from 'express';
import { sendSuccess } from '../../utils/apiResponse';
import { FirmStatusTasksQuery } from './firmStatus.schema';
import { getFirmStatusSummary, listFirmStatusTasks } from './firmStatus.service';

export async function getFirmStatusSummaryController(
  _req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const summary = await getFirmStatusSummary();
    sendSuccess(res, summary);
  } catch (err) {
    next(err);
  }
}

export async function listFirmStatusTasksController(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const query = req.query as unknown as FirmStatusTasksQuery;
    const data = await listFirmStatusTasks({
      status: query.status,
      search: query.search,
      assigneeId: query.assigneeId,
      category: query.category,
      priority: query.priority,
    });
    sendSuccess(res, data);
  } catch (err) {
    next(err);
  }
}
