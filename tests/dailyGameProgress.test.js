import test from 'node:test';
import assert from 'node:assert/strict';
import { advanceDailyGameProgress, resetDailyGameProgress } from '../shared/dailyGameProgress.js';
import { deriveDailyGameProgressFromSessions, reconcileDailyGameProgress } from '../server/services/dailyGameProgressLogic.js';

function dailyRow(gameId = 'basket', level = 1) {
  return {
    gameId,
    gameName: gameId,
    currentLevel: level,
    levelReached: level,
    progressPercentage: 0,
    completedSessions: 0,
    successfulSessionsInRow: 0,
    challengingSessionsInRow: 0,
    completionStatus: 'Not Started',
    expertLevelCompleted: false,
    sourceSessionIds: [],
    levelHistory: [{ level, progressPercentage: 0, completedSessions: 0, completionStatus: 'Not Started', completed: false, sourceSessionIds: [] }]
  };
}

function session(id, gameId = 'basket', level = 1, accuracy = 100) {
  return { _id: id, gameId, level, accuracy, correctAnswers: 1, incorrectAnswers: 0, attempts: 1, responseTime: 10, playedAt: new Date('2026-12-05T05:00:00Z') };
}

test('daily level progression reaches 100%, saves the completed level, and starts the next level at 0%', () => {
  let row = dailyRow();
  for (let i = 1; i <= 3; i += 1) row = advanceDailyGameProgress(row, session(`s${i}`)).progress;
  assert.equal(row.currentLevel, 2);
  assert.equal(row.levelReached, 2);
  assert.equal(row.progressPercentage, 0);
  assert.equal(row.levelHistory.find((item) => item.level === 1).progressPercentage, 100);
  assert.equal(row.levelHistory.find((item) => item.level === 1).completed, true);
  assert.equal(row.expertLevelCompleted, false);
});

test('Expert completion stops that game at Level 5 and never creates Level 6', () => {
  const row = dailyRow('basket', 5);
  row.successfulSessionsInRow = 2;
  row.progressPercentage = 67;
  const finished = advanceDailyGameProgress(row, session('expert', 'basket', 5));
  assert.equal(finished.progress.currentLevel, 5);
  assert.equal(finished.progress.progressPercentage, 100);
  assert.equal(finished.progress.expertLevelCompleted, true);
  assert.equal(finished.progress.levelHistory.some((item) => item.level === 6), false);
  assert.equal(advanceDailyGameProgress(finished.progress, session('blocked', 'basket', 5)).blocked, true);
});

test('challenging sessions reduce the active level using the configured game rule', () => {
  const row = dailyRow('sequence', 3);
  const first = advanceDailyGameProgress(row, session('low-1', 'sequence', 3, 20)).progress;
  const second = advanceDailyGameProgress(first, session('low-2', 'sequence', 3, 20)).progress;
  assert.equal(second.currentLevel, 2);
  assert.equal(second.progressPercentage, 0);
});

test('a previous level session cannot move a concurrently advanced daily level backwards', () => {
  const row = dailyRow('sequence', 2);
  const rowWithStreak = { ...row, successfulSessionsInRow: 1, completedSessions: 1, levelHistory: [...row.levelHistory, { level: 2, progressPercentage: 0, completedSessions: 0, completionStatus: 'Not Started', completed: false, sourceSessionIds: [] }] };
  const result = advanceDailyGameProgress(rowWithStreak, session('late-l1', 'sequence', 1));
  assert.equal(result.progress.currentLevel, 2);
  assert.equal(result.progress.successfulSessionsInRow, 1);
});

test('new-day reset returns each game to Level 1 without mutating the previous date', () => {
  const yesterday = [
    { ...dailyRow('basket', 5), levelReached: 5, progressPercentage: 100, expertLevelCompleted: true, completedSessions: 14 },
    { ...dailyRow('sequence', 3), levelReached: 3, progressPercentage: 67, completedSessions: 7 }
  ];
  const today = resetDailyGameProgress(yesterday);
  assert.deepEqual(today.map((row) => [row.gameId, row.currentLevel, row.progressPercentage, row.completedSessions, row.expertLevelCompleted]), [
    ['basket', 1, 0, 0, false], ['sequence', 1, 0, 0, false]
  ]);
  assert.equal(yesterday[0].currentLevel, 5);
  assert.equal(yesterday[0].expertLevelCompleted, true);
});

test('archived game history is derived from only the saved sessions for that activity date', () => {
  const rows = deriveDailyGameProgressFromSessions([
    session('one', 'sequence', 1), session('two', 'sequence', 1), session('three', 'sequence', 1),
    session('other-game', 'basket', 1, 60)
  ]);
  const sequence = rows.find((row) => row.gameId === 'sequence');
  const basket = rows.find((row) => row.gameId === 'basket');
  assert.equal(sequence.currentLevel, 2);
  assert.equal(sequence.levelHistory.find((entry) => entry.level === 1).progressPercentage, 100);
  assert.equal(sequence.sourceSessionIds.length, 3);
  assert.equal(basket.currentLevel, 1);
  assert.equal(basket.progressPercentage, 0);
});

test('archive reconciliation preserves caregiver level changes and only folds in unsaved sessions', () => {
  const saved = dailyRow('sequence', 3);
  saved.completedSessions = 4;
  saved.levelReached = 3;
  saved.successfulSessionsInRow = 1;
  saved.progressPercentage = 33;
  saved.sourceSessionIds = ['s1', 's2', 's3', 's4'];
  saved.levelHistory = [
    { level: 1, progressPercentage: 100, completedSessions: 3, completionStatus: 'Completed', completed: true, sourceSessionIds: ['s1', 's2', 's3'] },
    { level: 2, progressPercentage: 0, completedSessions: 0, completionStatus: 'Not Started', completed: false, sourceSessionIds: [] },
    { level: 3, progressPercentage: 33, completedSessions: 1, completionStatus: 'In Progress', completed: false, sourceSessionIds: ['s4'] }
  ];

  const reconciled = reconcileDailyGameProgress([saved], [
    session('s1', 'sequence', 1), session('s2', 'sequence', 1), session('s3', 'sequence', 1),
    session('s4', 'sequence', 3), session('late', 'sequence', 1)
  ]).find((row) => row.gameId === 'sequence');

  assert.equal(reconciled.currentLevel, 3);
  assert.equal(reconciled.completedSessions, 5);
  assert.equal(reconciled.levelHistory.find((entry) => entry.level === 1).progressPercentage, 100);
  assert.equal(reconciled.levelHistory.find((entry) => entry.level === 3).completedSessions, 1);
  assert.deepEqual(reconciled.sourceSessionIds, ['s1', 's2', 's3', 's4', 'late']);
});
