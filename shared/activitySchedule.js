const UNSCHEDULED_VALUES = new Set(['', 'all day', 'any time', 'unscheduled']);

export function parseScheduledTime(value) {
  const text = String(value ?? '').trim();
  if (UNSCHEDULED_VALUES.has(text.toLowerCase())) return null;

  const match = text.match(/^(\d{1,2})(?::([0-5]\d))?\s*(a\.?m\.?|p\.?m\.?)?$/i);
  if (!match) return null;
  let hour = Number(match[1]);
  const minute = Number(match[2] || 0);
  const meridiem = match[3]?.replaceAll('.', '').toLowerCase();
  if (meridiem) {
    if (hour < 1 || hour > 12) return null;
    if (meridiem === 'pm' && hour !== 12) hour += 12;
    if (meridiem === 'am' && hour === 12) hour = 0;
  } else if (hour < 0 || hour > 23) {
    return null;
  }
  return { hour, minute, minuteOfDay: hour * 60 + minute };
}

export function getZonedDateTimeParts(value = new Date(), timezone = 'Asia/Kolkata') {
  const date = value instanceof Date ? value : new Date(value);
  const formatter = new Intl.DateTimeFormat('en-CA', {
    timeZone: timezone || 'Asia/Kolkata',
    year: 'numeric', month: '2-digit', day: '2-digit',
    hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23'
  });
  const parts = Object.fromEntries(formatter.formatToParts(date).map(({ type, value: part }) => [type, part]));
  return {
    activityDate: `${parts.year}-${parts.month}-${parts.day}`,
    hour: Number(parts.hour),
    minute: Number(parts.minute),
    second: Number(parts.second)
  };
}

export function getScheduledActivityStatus({ task, now = new Date(), timezone = 'Asia/Kolkata', activityDate } = {}) {
  if (task?.completed) return 'completed';
  const scheduled = parseScheduledTime(task?.time);
  if (!scheduled) return 'pending';

  const current = getZonedDateTimeParts(now, timezone);
  const targetDate = activityDate || current.activityDate;
  if (current.activityDate < targetDate) return 'upcoming';
  if (current.activityDate > targetDate) return 'overdue';
  const currentMinute = current.hour * 60 + current.minute;
  if (currentMinute < scheduled.minuteOfDay) return 'upcoming';
  if (currentMinute === scheduled.minuteOfDay) return 'due';
  return 'overdue';
}

export function isScheduledCompletionAllowed({ scheduledTime, completedAt = new Date(), timezone = 'Asia/Kolkata' } = {}) {
  const scheduled = parseScheduledTime(scheduledTime);
  if (!scheduled) return true;
  const completed = getZonedDateTimeParts(completedAt, timezone);
  return completed.hour * 60 + completed.minute >= scheduled.minuteOfDay;
}

export function isCompletionTimestampNotFuture(completedAt, serverNow = new Date()) {
  const timestamp = completedAt instanceof Date ? completedAt : new Date(completedAt);
  const now = serverNow instanceof Date ? serverNow : new Date(serverNow);
  return Number.isFinite(timestamp.getTime()) && Number.isFinite(now.getTime()) && timestamp.getTime() <= now.getTime();
}

export function getActivityReminderIdentifier(patientId, taskId, activityDate, reminderType) {
  return `${String(patientId)}:${String(taskId)}:${activityDate}:${reminderType}`;
}

export function getDailyCompletionState(tasks = [], plannedCount = tasks.length) {
  const planned = Number(plannedCount);
  if (!Number.isFinite(planned) || planned <= 0) return 'empty';
  return tasks.length === planned && tasks.every((task) => task.completed) ? 'complete' : 'incomplete';
}
