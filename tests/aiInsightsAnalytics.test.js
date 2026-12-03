import test from 'node:test';
import assert from 'node:assert/strict';
import {
  aggregateAIData,
  buildPatientQueries,
  buildFallbackOutput,
  getPeriodRange,
  makeCacheKey,
  validateAIOutput
} from '../server/services/aiInsightsAnalytics.js';
import { COGNITIVE_GAMES } from '../server/constants/games.js';

const patientId = 'patient-a';
const otherPatientId = 'patient-b';
const now = new Date('2026-12-02T12:00:00.000Z');
const game = COGNITIVE_GAMES.find((item) => item.gameId === 'basket');
const fixtureSessions = [
  { _id: 's1', patientId, gameId: 'basket', playedAt: new Date('2026-12-01T10:00:00Z'), accuracy: 80, responseTime: 30, correctAnswers: 4, incorrectAnswers: 1, attempts: 5 },
  { _id: 's2', patientId, gameId: 'basket', playedAt: new Date('2026-12-02T10:00:00Z'), accuracy: 90, responseTime: 24, correctAnswers: 9, incorrectAnswers: 1, attempts: 10 },
  { _id: 's3', patientId, gameId: 'sequence', playedAt: new Date('2026-12-02T11:00:00Z'), accuracy: 60, responseTime: 42, correctAnswers: 3, incorrectAnswers: 2, attempts: 5 },
  { _id: 'other', patientId: otherPatientId, gameId: 'basket', playedAt: new Date('2026-12-02T11:30:00Z'), accuracy: 100, responseTime: 1, correctAnswers: 20, incorrectAnswers: 0, attempts: 20 }
];

function aggregate(sessions = fixtureSessions, language = 'English') {
  return aggregateAIData({
    patientId, sessions, allRecentSessions: sessions,
    progress: [{ patientId, gameId: 'basket', currentLevel: 2 }],
    tasks: [{ _id: 'task1', patientId, title: 'Daily walk', completed: false }],
    games: COGNITIVE_GAMES,
    start: new Date('2026-12-01T00:00:00Z'), end: new Date('2026-12-02T23:59:59Z'), now, language
  });
}

test('aggregates real sessions separately for each game and filters other patients', () => {
  const { metrics } = aggregate();
  assert.equal(metrics.totalSessions, 3);
  assert.equal(metrics.totalGamesPlayed, 2);
  assert.equal(metrics.averageAccuracy, 76.7);
  const basket = metrics.games.find((item) => item.gameId === 'basket');
  const sequence = metrics.games.find((item) => item.gameId === 'sequence');
  assert.equal(basket.sessions, 2);
  assert.equal(basket.accuracy, 85);
  assert.equal(basket.correctAnswers, 13);
  assert.equal(basket.incorrectAnswers, 2);
  assert.equal(basket.attempts, 15);
  assert.equal(basket.currentDifficulty, 2);
  assert.equal(basket.accuracyTrend.length, 2);
  assert.equal(sequence.sessions, 1);
  assert.equal(sequence.accuracy, 60);
});

test('patient database query builders include patient scope for every data source', () => {
  const queries = buildPatientQueries(patientId, new Date(0), now);
  for (const query of Object.values(queries)) assert.equal(query.patientId, patientId);
});

test('weekly, month-to-date, and custom report date filters are bounded and deterministic', () => {
  const weekly = getPeriodRange('weekly_report', { now });
  assert.equal(weekly.start.toISOString(), '2026-11-26T00:00:00.000Z');
  assert.equal(weekly.end.toISOString(), '2026-12-02T23:59:59.999Z');
  const monthly = getPeriodRange('monthly_report', { now });
  assert.equal(monthly.start.toISOString(), '2026-12-01T00:00:00.000Z');
  const custom = getPeriodRange('custom_report', { startDate: '2026-11-01', endDate: '2026-11-30', now });
  assert.equal(custom.start.toISOString(), '2026-11-01T00:00:00.000Z');
  assert.equal(custom.end.toISOString(), '2026-11-30T23:59:59.999Z');
  assert.throws(() => getPeriodRange('custom_report', { startDate: '2026-12-02', endDate: '2026-12-01', now }), /invalid/i);
  assert.throws(() => getPeriodRange('custom_report', { startDate: '2024-01-01', endDate: '2026-12-01', now }), /366 days/i);
});

test('records unsupported metrics as unavailable and uses an insufficient-data fallback', () => {
  const { metrics } = aggregate([]);
  const fallback = buildFallbackOutput(metrics, metrics.facts, COGNITIVE_GAMES);
  assert.equal(metrics.totalSessions, 0);
  assert.equal(metrics.abandonedSessions, null);
  assert.ok(metrics.unavailableMetrics.some((item) => item.includes('Hint usage')));
  assert.match(fallback.summary, /not enough recorded game sessions/i);
  assert.equal(fallback.recommendations.length, 0);
});

test('validates AI suggestions against existing game IDs, evidence, and recommendation types', () => {
  const { facts } = aggregate();
  const result = validateAIOutput({
    summary: 'Recorded activity is shown in the measured metrics.',
    observations: [{ gameId: 'basket', evidenceId: 'game_basket_summary', interpretation: 'This is the recorded accuracy pattern.' }],
    recommendations: [
      { gameId: 'basket', recommendationType: 'practice', evidenceId: 'game_basket_summary', reason: 'This game has recorded results.', action: 'Offer a short activity.' },
      { gameId: 'invented', recommendationType: 'practice', evidenceId: 'game_basket_summary', reason: 'Reason', action: 'Action' },
      { gameId: 'basket', recommendationType: 'change_level', evidenceId: 'game_basket_summary', reason: 'Reason', action: 'Action' },
      { gameId: 'basket', recommendationType: 'practice', evidenceId: 'made_up', reason: 'Reason', action: 'Action' }
    ]
  }, facts, COGNITIVE_GAMES);
  assert.equal(result.observations.length, 1);
  assert.equal(result.recommendations.length, 1);
  assert.equal(result.recommendations[0].targetName, game.gameName);
  assert.equal(result.recommendations[0].status, 'pending');
  assert.equal(validateAIOutput({ summary: 'Dementia diagnosis.' }, facts, COGNITIVE_GAMES).summary.includes('Dementia'), false);
  assert.equal(validateAIOutput({ observations: [{ gameId: 'basket', evidenceId: 'game_basket_summary', interpretation: 'Accuracy improved across 2 sessions.' }] }, facts, COGNITIVE_GAMES).observations.length, 0);
  assert.equal(validateAIOutput({ summary: 'Accuracy improved to 90%.' }, facts, COGNITIVE_GAMES).summary.includes('90%'), false);
});

test('cache keys are stable within a date range but change when source data changes', () => {
  const start = new Date('2026-12-01T00:00:00Z');
  const end = new Date('2026-12-02T23:59:59Z');
  const base = { patientId, reportType: 'weekly_report', start, end, sourceVersion: 'v1', modelVersion: 'm1' };
  assert.equal(makeCacheKey(base), makeCacheKey({ ...base, end: new Date('2026-12-02T12:00:00Z') }));
  assert.notEqual(makeCacheKey(base), makeCacheKey({ ...base, sourceVersion: 'v2' }));
  assert.notEqual(makeCacheKey(base), makeCacheKey({ ...base, patientId: otherPatientId }));
  assert.notEqual(makeCacheKey({ ...base, language: 'Hindi' }), makeCacheKey({ ...base, language: 'English' }));
});

test('AI fallback content and game names follow the selected supported language', () => {
  const { metrics, facts } = aggregate(fixtureSessions, 'Hindi');
  const fallback = buildFallbackOutput(metrics, facts, COGNITIVE_GAMES, 'Hindi');
  assert.equal(metrics.games.find((item) => item.gameId === 'basket').gameName, 'टोकरी का खेल');
  assert.match(metrics.facts.find((item) => item.id === 'game_basket_summary').statement, /टोकरी का खेल/);
  assert.match(fallback.summary, /इस अवधि में/);
  assert.match(fallback.observations[0].interpretation, /चुनी गई अवधि/);
});
