const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;

export function isCalendarDate(value) {
  if (typeof value !== 'string' || !ISO_DATE.test(value)) return false;
  const [year, month, day] = value.split('-').map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  return date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day;
}

function parseCalendarDate(value) {
  if (!isCalendarDate(value)) throw new RangeError('Invalid calendar date.');
  const [year, month, day] = value.split('-').map(Number);
  return new Date(Date.UTC(year, month - 1, day, 12));
}

function formatCalendarDate(date) {
  const year = date.getUTCFullYear();
  const month = String(date.getUTCMonth() + 1).padStart(2, '0');
  const day = String(date.getUTCDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function addCalendarDays(value, amount) {
  const date = parseCalendarDate(value);
  date.setUTCDate(date.getUTCDate() + amount);
  return formatCalendarDate(date);
}

export function addCalendarMonths(value, amount) {
  const date = parseCalendarDate(value);
  const target = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth() + amount, 1, 12));
  const day = Math.min(date.getUTCDate(), new Date(Date.UTC(target.getUTCFullYear(), target.getUTCMonth() + 1, 0, 12)).getUTCDate());
  target.setUTCDate(day);
  return formatCalendarDate(target);
}

export function getWeekRange(selectedDate) {
  const monday = parseCalendarDate(selectedDate);
  monday.setUTCDate(monday.getUTCDate() - ((monday.getUTCDay() + 6) % 7));
  const startDate = formatCalendarDate(monday);
  return { startDate, endDate: addCalendarDays(startDate, 6) };
}

export function getMonthRange(selectedDate) {
  const date = parseCalendarDate(selectedDate);
  const startDate = formatCalendarDate(new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), 1, 12)));
  const endDate = formatCalendarDate(new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth() + 1, 0, 12)));
  return { startDate, endDate };
}

export function resolveTrendDateRange({ mode, selectedDate, startDate, endDate }) {
  if (mode === 'daily') {
    if (!isCalendarDate(selectedDate)) throw new RangeError('Choose one valid daily date.');
    return { startDate: selectedDate, endDate: selectedDate };
  }
  if (mode === 'weekly') return getWeekRange(selectedDate);
  if (mode === 'monthly') return getMonthRange(selectedDate);
  if (!isCalendarDate(startDate) || !isCalendarDate(endDate) || startDate > endDate) {
    throw new RangeError('Choose a valid trend date range.');
  }
  return { startDate, endDate };
}

