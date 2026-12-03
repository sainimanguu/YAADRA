const REMINDER_STORAGE_KEY = 'yaadra_activity_reminders_v1';
const RETAIN_MS = 30 * 24 * 60 * 60 * 1000;

export function markActivityReminderSeen(identifier, storage, now = Date.now()) {
  let targetStorage = storage;
  if (targetStorage === undefined) {
    try { targetStorage = globalThis.localStorage; } catch { targetStorage = null; }
  }
  let reminders = {};
  try {
    reminders = JSON.parse(targetStorage?.getItem(REMINDER_STORAGE_KEY) || '{}');
  } catch {
    reminders = {};
  }
  if (reminders[identifier]) return false;
  reminders[identifier] = now;
  const cutoff = now - RETAIN_MS;
  reminders = Object.fromEntries(Object.entries(reminders).filter(([, savedAt]) => Number(savedAt) >= cutoff));
  try {
    targetStorage?.setItem(REMINDER_STORAGE_KEY, JSON.stringify(reminders));
  } catch {
    // The hook keeps an in-memory set as a fallback if browser storage is unavailable.
  }
  return true;
}
