export function normalizeTaskStatus(status?: string | null) {
  return typeof status === 'string' ? status.trim().toUpperCase() : '';
}

export function isCompletedTaskStatus(status?: string | null) {
  const normalized = normalizeTaskStatus(status);
  return normalized === 'COMPLETED' || normalized === 'COMPLETED_TASK' || normalized === 'DONE';
}

export function shouldShowOverdueState(task: { status?: string | null; dueDate?: string | Date | null }) {
  if (!task.dueDate) return false;
  if (isCompletedTaskStatus(task.status)) return false;

  const due = new Date(task.dueDate);
  if (Number.isNaN(due.getTime())) return false;

  const now = new Date();
  const dueDateOnly = new Date(due.getFullYear(), due.getMonth(), due.getDate());
  const todayDateOnly = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  return todayDateOnly.getTime() > dueDateOnly.getTime();
}
