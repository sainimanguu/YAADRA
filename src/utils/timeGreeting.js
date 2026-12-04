export const GREETING_KEYS = Object.freeze({ morning: 'greetingMorning', afternoon: 'greetingAfternoon', evening: 'greetingEvening' });

export function getTimeGreetingKey(value = new Date(), timezone = 'Asia/Kolkata') {
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return GREETING_KEYS.morning;
  let parts;
  try {
    parts = new Intl.DateTimeFormat('en-US', {
      timeZone: timezone || 'Asia/Kolkata',
      hour: '2-digit',
      minute: '2-digit',
      hourCycle: 'h23'
    }).formatToParts(date);
  } catch {
    parts = new Intl.DateTimeFormat('en-US', {
      timeZone: 'Asia/Kolkata', hour: '2-digit', minute: '2-digit', hourCycle: 'h23'
    }).formatToParts(date);
  }
  const values = Object.fromEntries(parts.map(({ type, value: part }) => [type, part]));
  const minutes = Number(values.hour) * 60 + Number(values.minute);
  if (minutes < 5 * 60) return GREETING_KEYS.evening;
  if (minutes < 12 * 60) return GREETING_KEYS.morning;
  if (minutes < 17 * 60) return GREETING_KEYS.afternoon;
  return GREETING_KEYS.evening;
}
