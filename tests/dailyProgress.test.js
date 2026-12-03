import test from 'node:test';
import assert from 'node:assert/strict';
import {
  calculateDailyStatistics,
  getActivityDate,
  getActivityDateBounds,
  isValidActivityDate,
  shiftActivityDate
} from '../server/services/dailyProgressService.js';
import DailySummary from '../server/models/DailySummary.js';
import DailyActivityCompletion from '../server/models/DailyActivityCompletion.js';
import GameSession from '../server/models/GameSession.js';

test('calendar dates use the patient timezone across midnight', () => {
  assert.equal(getActivityDate(new Date('2026-12-03T18:29:59.000Z'), 'Asia/Kolkata'), '2026-12-03');
  assert.equal(getActivityDate(new Date('2026-12-03T18:30:00.000Z'), 'Asia/Kolkata'), '2026-12-04');
});

test('local day boundaries account for daylight saving time', () => {
  const bounds = getActivityDateBounds('2026-03-08', 'America/New_York');
  assert.equal((bounds.end - bounds.start) / 3_600_000, 23);
});

test('date arithmetic handles month ends, leap days and invalid dates', () => {
  assert.equal(shiftActivityDate('2024-02-28', 1), '2024-02-29');
  assert.equal(shiftActivityDate('2024-02-29', 1), '2024-03-01');
  assert.equal(shiftActivityDate('2026-12-31', 1), '2027-01-01');
  assert.equal(isValidActivityDate('2024-02-29'), true);
  assert.equal(isValidActivityDate('2025-02-29'), false);
  assert.equal(isValidActivityDate('2026-13-01'), false);
});

test('daily checklist progress uses the captured patient-day plan and links source records', () => {
  const stats = calculateDailyStatistics({
    day: {
      patientId: 'patient-a',
      activityDate: '2026-12-02',
      planCaptured: true,
      plannedActivities: [
        { taskId: 'task-1', title: 'Water' },
        { taskId: 'task-2', title: 'Puzzle' }
      ]
    },
    completions: [{ _id: 'completion-1', taskId: 'task-1', completed: true, updatedAt: new Date('2026-12-02T10:00:00Z') }],
    sessions: [{
      _id: 'session-1', gameId: 'basket', gameName: 'Basket', accuracy: 80, score: 80,
      responseTime: 15, durationSeconds: 15, passed: false, playedAt: new Date('2026-12-02T11:00:00Z')
    }]
  });

  assert.equal(stats.plannedActivitiesCount, 2);
  assert.equal(stats.completedActivitiesCount, 1);
  assert.equal(stats.dailyProgressPercentage, 50);
  assert.equal(stats.gamesPlayed, 1);
  assert.equal(stats.completedGameSessions, 1);
  assert.deepEqual(stats.completedActivityNames, ['Water']);
  assert.deepEqual(stats.sourceSessionIds, ['session-1']);
  assert.deepEqual(stats.sourceActivityCompletionIds, ['completion-1']);
  assert.equal(stats.gamePerformanceSummary[0].averageAccuracy, 80);
  assert.equal(stats.totalActivityDurationSeconds, 15);
});

test('zero or uncaptured plans and unavailable session durations are not fabricated', () => {
  const empty = calculateDailyStatistics({ day: { planCaptured: true, plannedActivities: [] } });
  assert.equal(empty.plannedActivitiesCount, 0);
  assert.equal(empty.dailyProgressPercentage, null);
  assert.equal(empty.totalActivityDurationSeconds, null);

  const uncaptured = calculateDailyStatistics({
    day: { planCaptured: false, plannedActivities: [] },
    sessions: [{ _id: 's-1', gameId: 'sequence', gameName: 'Sequence', accuracy: 100, score: 100, responseTime: 2, durationSeconds: null, passed: true }]
  });
  assert.equal(uncaptured.plannedActivitiesCount, null);
  assert.equal(uncaptured.dailyProgressPercentage, null);
  assert.equal(uncaptured.totalActivityDurationSeconds, null);
  assert.equal(uncaptured.gamePerformanceSummary[0].durationSeconds, null);
});

test('daily summaries, task completions and offline game sessions have idempotency indexes', () => {
  const summaryIndexes = DailySummary.schema.indexes();
  const completionIndexes = DailyActivityCompletion.schema.indexes();
  const sessionIndexes = GameSession.schema.indexes();
  assert.ok(summaryIndexes.some(([keys, options]) => keys.patientId === 1 && keys.activityDate === 1 && options.unique));
  assert.ok(completionIndexes.some(([keys, options]) => keys.patientId === 1 && keys.taskId === 1 && keys.activityDate === 1 && options.unique));
  assert.ok(sessionIndexes.some(([keys, options]) => keys.patientId === 1 && keys.operationId === 1 && options.unique));
});
