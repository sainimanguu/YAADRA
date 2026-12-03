import test from 'node:test';
import assert from 'node:assert/strict';
import {
  getActivityReminderIdentifier,
  getDailyCompletionState,
  getScheduledActivityStatus,
  isCompletionTimestampNotFuture,
  isScheduledCompletionAllowed,
  parseScheduledTime
} from '../shared/activitySchedule.js';
import { markActivityReminderSeen } from '../src/services/activityReminderStore.js';

test('scheduled time parser accepts 12-hour and 24-hour clock values', () => {
  assert.deepEqual(parseScheduledTime('06:00 PM'), { hour: 18, minute: 0, minuteOfDay: 1080 });
  assert.deepEqual(parseScheduledTime('18:00'), { hour: 18, minute: 0, minuteOfDay: 1080 });
  assert.equal(parseScheduledTime('All Day'), null);
  assert.equal(parseScheduledTime('Any time'), null);
});

test('activity status changes from upcoming to due to overdue in patient timezone', () => {
  const task = { time: '06:00 PM', completed: false };
  const common = { task, timezone: 'Asia/Kolkata', activityDate: '2026-12-03' };
  assert.equal(getScheduledActivityStatus({ ...common, now: new Date('2026-12-03T12:29:00Z') }), 'upcoming');
  assert.equal(getScheduledActivityStatus({ ...common, now: new Date('2026-12-03T12:30:00Z') }), 'due');
  assert.equal(getScheduledActivityStatus({ ...common, now: new Date('2026-12-03T12:31:00Z') }), 'overdue');
});

test('completed activities stay completed and unscheduled activities remain pending', () => {
  assert.equal(getScheduledActivityStatus({ task: { time: '06:00 PM', completed: true }, now: new Date('2026-12-03T13:00:00Z'), timezone: 'Asia/Kolkata', activityDate: '2026-12-03' }), 'completed');
  assert.equal(getScheduledActivityStatus({ task: { time: 'All Day', completed: false }, now: new Date('2026-12-03T13:00:00Z'), timezone: 'Asia/Kolkata', activityDate: '2026-12-03' }), 'pending');
});

test('server schedule check rejects 5:59 PM and allows completion at 6:00 PM or later', () => {
  assert.equal(isScheduledCompletionAllowed({ scheduledTime: '06:00 PM', completedAt: new Date('2026-12-03T12:29:59Z'), timezone: 'Asia/Kolkata' }), false);
  assert.equal(isScheduledCompletionAllowed({ scheduledTime: '06:00 PM', completedAt: new Date('2026-12-03T12:30:00Z'), timezone: 'Asia/Kolkata' }), true);
  assert.equal(isScheduledCompletionAllowed({ scheduledTime: 'All Day', completedAt: new Date('2026-12-03T00:00:00Z'), timezone: 'Asia/Kolkata' }), true);
});

test('client supplied future completion timestamps are rejected by server validation', () => {
  assert.equal(isCompletionTimestampNotFuture(new Date('2026-12-03T12:30:00Z'), new Date('2026-12-03T12:29:59Z')), false);
  assert.equal(isCompletionTimestampNotFuture(new Date('2026-12-03T12:29:59Z'), new Date('2026-12-03T12:30:00Z')), true);
});

test('completion message requires a non-empty fully completed plan', () => {
  assert.equal(getDailyCompletionState([], 0), 'empty');
  assert.equal(getDailyCompletionState([{ completed: true }], 1), 'complete');
  assert.equal(getDailyCompletionState([{ completed: true }, { completed: false }], 2), 'incomplete');
  assert.equal(getDailyCompletionState([{ completed: true }], 2), 'incomplete');
});

test('reminder IDs are patient, activity, date, and kind scoped and deduplicated', () => {
  const id = getActivityReminderIdentifier('patient-a', 'task-a', '2026-12-03', 'due');
  const memory = new Map();
  const storage = { getItem: (key) => memory.get(key), setItem: (key, value) => memory.set(key, value) };
  assert.notEqual(id, getActivityReminderIdentifier('patient-b', 'task-a', '2026-12-03', 'due'));
  assert.notEqual(id, getActivityReminderIdentifier('patient-a', 'task-a', '2026-12-04', 'due'));
  assert.equal(markActivityReminderSeen(id, storage, 1000), true);
  assert.equal(markActivityReminderSeen(id, storage, 2000), false);
});
