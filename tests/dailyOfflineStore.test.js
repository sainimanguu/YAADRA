import test from 'node:test';
import assert from 'node:assert/strict';
import { buildLocalArchive } from '../src/services/offlineDailyStore.js';

test('offline archive is patient and date scoped and preserves measured metrics', () => {
  const summary = buildLocalArchive({
    patientId: 'patient-a',
    dailyDay: { activityDate: '2026-12-02', timezone: 'Asia/Kolkata' },
    dailyTasks: [
      { id: 'task-1', title: 'Water', completed: true },
      { id: 'task-2', title: 'Puzzle', completed: false }
    ],
    sessions: [
      { id: 'session-1', patientId: 'patient-a', activityDate: '2026-12-02', gameId: 'basket', gameName: 'Basket', accuracy: 100, score: 100, responseTime: 20, durationSeconds: 20, attempts: 2, passed: true },
      { id: 'session-2', patientId: 'patient-a', activityDate: '2026-12-03', gameId: 'sequence', gameName: 'Sequence', accuracy: 50, responseTime: 10, durationSeconds: 10, passed: false },
      { id: 'session-3', patientId: 'patient-b', activityDate: '2026-12-02', gameId: 'sequence', gameName: 'Sequence', accuracy: 50, responseTime: 10, durationSeconds: 10, passed: false }
    ]
  });

  assert.equal(summary.patientId, 'patient-a');
  assert.equal(summary.activityDate, '2026-12-02');
  assert.equal(summary.plannedActivitiesCount, 2);
  assert.equal(summary.completedActivitiesCount, 1);
  assert.equal(summary.dailyProgressPercentage, 50);
  assert.equal(summary.gamesPlayed, 1);
  assert.equal(summary.completedGameSessions, 1);
  assert.equal(summary.totalActivityDurationSeconds, 20);
  assert.equal(summary.gamePerformanceSummary[0].gameId, 'basket');
  assert.equal(summary.aiObservation.status, 'pending');
});

test('offline archive handles an empty daily plan without dividing by zero', () => {
  const summary = buildLocalArchive({
    patientId: 'patient-a',
    dailyDay: { activityDate: '2026-12-02' },
    dailyTasks: []
  });
  assert.equal(summary.plannedActivitiesCount, 0);
  assert.equal(summary.completedActivitiesCount, 0);
  assert.equal(summary.dailyProgressPercentage, null);
  assert.equal(summary.totalActivityDurationSeconds, null);
});

test('offline archive marks missing historical plans and durations as unavailable', () => {
  const summary = buildLocalArchive({
    patientId: 'patient-a',
    dailyDay: { activityDate: '2026-12-01' },
    dailyTasks: [],
    sessions: [{ patientId: 'patient-a', activityDate: '2026-12-01', gameId: 'basket', gameName: 'Basket', responseTime: 12, durationSeconds: null }],
    planCaptured: false
  });
  assert.equal(summary.planCaptured, false);
  assert.equal(summary.plannedActivitiesCount, null);
  assert.equal(summary.completedActivitiesCount, null);
  assert.equal(summary.dailyProgressPercentage, null);
  assert.equal(summary.totalActivityDurationSeconds, null);
  assert.equal(summary.gamePerformanceSummary[0].durationSeconds, null);
});
