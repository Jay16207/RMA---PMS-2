import { TaskWorkflowStatus } from '../types/api';

/**
 * Returns true if the task is still open (Pending) and its due date calendar day
 * falls strictly before today's local midnight.
 */
export function isTaskOverdue(
  dueDateIso: string,
  workflowStatus: TaskWorkflowStatus = 'PENDING',
): boolean {
  if (workflowStatus === 'COMPLETED') {
    return false;
  }
  const due = new Date(dueDateIso);
  if (Number.isNaN(due.getTime())) {
    return false;
  }
  const dueDay = new Date(due.getFullYear(), due.getMonth(), due.getDate()).getTime();
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  return dueDay < today;
}

/**
 * Returns true only when the reference string uses http:// or https:// so folder
 * paths (e.g. \\NAS\Clients\...) are displayed safely without broken or unsafe hrefs.
 */
export function isExternalHttpUrl(value: string): boolean {
  return /^https?:\/\//i.test(value.trim());
}
