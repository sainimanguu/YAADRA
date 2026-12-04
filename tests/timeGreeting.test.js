import test from 'node:test';
import assert from 'node:assert/strict';
import { getTimeGreetingKey } from '../src/utils/timeGreeting.js';

const local = (hour, minute) => new Date(Date.UTC(2026, 11, 3, hour - 5, minute - 30));

test('time greeting follows the configured Asia/Kolkata boundaries', () => {
  assert.equal(getTimeGreetingKey(local(8, 0)), 'greetingMorning');
  assert.equal(getTimeGreetingKey(local(11, 59)), 'greetingMorning');
  assert.equal(getTimeGreetingKey(local(12, 0)), 'greetingAfternoon');
  assert.equal(getTimeGreetingKey(local(16, 59)), 'greetingAfternoon');
  assert.equal(getTimeGreetingKey(local(17, 0)), 'greetingEvening');
  assert.equal(getTimeGreetingKey(local(21, 0)), 'greetingEvening');
  assert.equal(getTimeGreetingKey(local(0, 0)), 'greetingEvening');
  assert.equal(getTimeGreetingKey(local(4, 59)), 'greetingEvening');
  assert.equal(getTimeGreetingKey(local(5, 0)), 'greetingMorning');
});

test('time greeting respects a patient timezone and falls back safely for invalid zones', () => {
  const instant = new Date('2026-12-04T16:00:00Z');
  assert.equal(getTimeGreetingKey(instant, 'UTC'), 'greetingAfternoon');
  assert.equal(getTimeGreetingKey(instant, 'invalid/timezone'), 'greetingEvening');
});
