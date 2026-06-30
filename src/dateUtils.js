export function toDate(value) {
  if (!value) return null;
  const date = new Date(`${value}T00:00:00`);
  return Number.isNaN(date.getTime()) ? null : date;
}

export function toInputDate(date) {
  if (!date) return '';
  return date.toISOString().slice(0, 10);
}

export function addDays(date, days) {
  const next = new Date(date);
  next.setDate(next.getDate() + days);
  return next;
}

export function diffDays(start, end) {
  const ms = 24 * 60 * 60 * 1000;
  return Math.round((end - start) / ms);
}

export function formatShortDate(date) {
  return date.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
}

export function getTimelineRange(tasks) {
  const datedTasks = tasks
    .filter((task) => task.type !== 'routine')
    .flatMap((task) => [toDate(task.startDate), toDate(task.endDate)])
    .filter(Boolean);

  if (datedTasks.length === 0) {
    const today = new Date();
    const start = addDays(today, -3);
    const end = addDays(today, 90);
    return { start, end };
  }

  const min = new Date(Math.min(...datedTasks.map((date) => date.getTime())));
  const max = new Date(Math.max(...datedTasks.map((date) => date.getTime())));
  return { start: addDays(min, -3), end: addDays(max, 7) };
}
