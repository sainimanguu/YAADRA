import test from 'node:test';
import assert from 'node:assert/strict';
import { addCalendarDays, addCalendarMonths, getMonthRange, getWeekRange, resolveTrendDateRange } from '../shared/trendDates.js';

test('daily trend range is exactly one calendar date', () => {
  assert.deepEqual(resolveTrendDateRange({ mode: 'daily', selectedDate: '2026-12-02', startDate: '2026-12-01', endDate: '2026-12-03' }), {
    startDate: '2026-12-02', endDate: '2026-12-02'
  });
});

test('weekly trend ranges begin Monday and end Sunday across month boundaries', () => {
  assert.deepEqual(getWeekRange('2026-12-02'), { startDate: '2026-11-30', endDate: '2026-12-06' });
  assert.deepEqual(resolveTrendDateRange({ mode: 'weekly', selectedDate: '2027-01-01' }), { startDate: '2026-12-28', endDate: '2027-01-03' });
});

test('monthly ranges and navigation handle leap years and year changes', () => {
  assert.deepEqual(getMonthRange('2024-02-29'), { startDate: '2024-02-01', endDate: '2024-02-29' });
  assert.equal(addCalendarDays('2026-12-31', 1), '2027-01-01');
  assert.equal(addCalendarMonths('2027-01-31', 1), '2027-02-28');
  assert.deepEqual(getMonthRange('2027-01-31'), { startDate: '2027-01-01', endDate: '2027-01-31' });
});
