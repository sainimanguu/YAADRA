import test from 'node:test';
import assert from 'node:assert/strict';
import { generateDailyTrendObservation, summarizeDailyRecords } from '../server/services/dailyTrendService.js';

test('trend metrics keep each cognitive game separate and use archived daily records only', () => {
  const metrics = summarizeDailyRecords([
    { activityDate: '2026-12-02', archiveStatus: 'archived', dailyProgressPercentage: 50, completedActivitiesCount: 1, gamesPlayed: 2, completedGameSessions: 1, gamePerformanceSummary: [
      { gameId: 'basket', gameName: 'Basket', sessions: 2, completedSessions: 1, averageAccuracy: 80, averageResponseTime: 10 },
      { gameId: 'sequence', gameName: 'Sequence', sessions: 1, completedSessions: 1, averageAccuracy: 100, averageResponseTime: 5 }
    ] },
    { activityDate: '2026-12-03', archiveStatus: 'archived', dailyProgressPercentage: 100, completedActivitiesCount: 2, gamesPlayed: 1, completedGameSessions: 1, gamePerformanceSummary: [
      { gameId: 'basket', gameName: 'Basket', sessions: 1, completedSessions: 1, averageAccuracy: 100, averageResponseTime: 8 }
    ] },
    { activityDate: '2026-12-04', archiveStatus: 'open', dailyProgressPercentage: 100, completedActivitiesCount: 3, gamesPlayed: 9, gamePerformanceSummary: [] }
  ]);

  assert.equal(metrics.days, 2);
  assert.equal(metrics.activityDays, 2);
  assert.equal(metrics.averageDailyProgress, 75);
  assert.equal(metrics.totalGamesPlayed, 3);
  assert.equal(metrics.games.length, 2);
  assert.equal(metrics.games.find((game) => game.gameId === 'basket').averageAccuracy, 86.7);
  assert.equal(metrics.games.find((game) => game.gameId === 'sequence').averageAccuracy, 100);
  assert.equal(metrics.enoughData, true);
});

test('insufficient trend data returns the required message without calling an AI provider', async () => {
  const result = await generateDailyTrendObservation(summarizeDailyRecords([
    { activityDate: '2026-12-02', archiveStatus: 'archived', gamesPlayed: 0, completedActivitiesCount: 0, gamePerformanceSummary: [] }
  ]), 'English');
  assert.equal(result.status, 'insufficient_data');
  assert.equal(result.text, 'Not enough activity data available to generate a reliable trend.');
});

test('trend observation uses the configured Gemini provider and validates its allowed type', async () => {
  const originalFetch = globalThis.fetch;
  const originalProvider = process.env.AI_PROVIDER;
  const originalGeminiKey = process.env.GEMINI_API_KEY;
  let capturedBody;
  try {
    process.env.AI_PROVIDER = 'gemini';
    process.env.GEMINI_API_KEY = 'fake-gemini-server-key';
    globalThis.fetch = async (_url, init) => {
      capturedBody = JSON.parse(init.body);
      return new Response(JSON.stringify({ output_text: '{"type":"regular_activity"}', usage: {} }), { status: 200 });
    };
    const metrics = summarizeDailyRecords([
      { activityDate: '2026-12-01', archiveStatus: 'archived', dailyProgressPercentage: 50, completedActivitiesCount: 1, gamesPlayed: 1, gamePerformanceSummary: [] },
      { activityDate: '2026-12-02', archiveStatus: 'archived', dailyProgressPercentage: 100, completedActivitiesCount: 1, gamesPlayed: 0, gamePerformanceSummary: [] }
    ]);
    const result = await generateDailyTrendObservation(metrics, 'English', 'gemini-provider-test');
    assert.equal(capturedBody.model, 'gemini-3.5-flash-lite');
    assert.equal(capturedBody.response_format.mime_type, 'application/json');
    assert.equal(result.status, 'ready');
    assert.equal(result.source, 'gemini');
  } finally {
    globalThis.fetch = originalFetch;
    if (originalProvider === undefined) delete process.env.AI_PROVIDER;
    else process.env.AI_PROVIDER = originalProvider;
    if (originalGeminiKey === undefined) delete process.env.GEMINI_API_KEY;
    else process.env.GEMINI_API_KEY = originalGeminiKey;
  }
});
