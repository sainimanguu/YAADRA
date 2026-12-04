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

test('open current-day records can be included without mixing into archived-only history', () => {
  const source = [
    { activityDate: '2026-12-03', archiveStatus: 'archived', gamesPlayed: 1, completedActivitiesCount: 1, gamePerformanceSummary: [] },
    { activityDate: '2026-12-04', archiveStatus: 'open', gamesPlayed: 2, completedActivitiesCount: 0, gamePerformanceSummary: [] }
  ];
  assert.equal(summarizeDailyRecords(source).days, 1);
  const current = summarizeDailyRecords(source, { includeOpen: true });
  assert.equal(current.days, 2);
  assert.equal(current.totalGamesPlayed, 3);
});

test('duplicate patient-day summaries count once and archived data wins over an open duplicate', () => {
  const metrics = summarizeDailyRecords([
    { activityDate: '2026-12-02', archiveStatus: 'open', gamesPlayed: 9, completedActivitiesCount: 8, updatedAt: '2026-12-02T18:00:00Z', gamePerformanceSummary: [] },
    { activityDate: '2026-12-02', archiveStatus: 'archived', gamesPlayed: 2, completedActivitiesCount: 1, updatedAt: '2026-12-02T19:00:00Z', gamePerformanceSummary: [] },
    { activityDate: '2026-12-03', archiveStatus: 'archived', gamesPlayed: 1, completedActivitiesCount: 1, updatedAt: '2026-12-03T19:00:00Z', gamePerformanceSummary: [] }
  ], { includeOpen: true });

  assert.equal(metrics.days, 2);
  assert.equal(metrics.daily.length, 2);
  assert.equal(metrics.totalGamesPlayed, 3);
  assert.equal(metrics.completedActivities, 2);
  assert.equal(metrics.daily[0].gamesPlayed, 2);
  assert.equal(metrics.daily[0].completedActivitiesCount, 1);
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
      return new Response(JSON.stringify({
        output_text: JSON.stringify({
          summary: 'Recorded participation appears across the selected dates.',
          gameObservations: [{ evidenceId: 'game_basket_accuracy_trend', text: 'Recorded accuracy moved upward across the available dates.' }],
          suggestion: 'A caregiver can offer another short practice session.',
          suggestionEvidenceId: 'game_basket_accuracy_trend',
          evidenceIds: ['activity_summary', 'game_basket_accuracy_trend']
        }),
        usage: {}
      }), { status: 200 });
    };
    const metrics = summarizeDailyRecords([
      { activityDate: '2026-12-01', archiveStatus: 'archived', dailyProgressPercentage: 50, completedActivitiesCount: 1, gamesPlayed: 1, gamePerformanceSummary: [{ gameId: 'basket', gameName: 'Basket Game', sessions: 1, completedSessions: 1, averageAccuracy: 80, averageResponseTime: 10 }] },
      { activityDate: '2026-12-02', archiveStatus: 'archived', dailyProgressPercentage: 100, completedActivitiesCount: 0, gamesPlayed: 1, gamePerformanceSummary: [{ gameId: 'basket', gameName: 'Basket Game', sessions: 1, completedSessions: 1, averageAccuracy: 90, averageResponseTime: 8 }] }
    ]);
    const result = await generateDailyTrendObservation(metrics, 'English', 'gemini-provider-test');
    assert.equal(capturedBody.model, 'gemini-3.5-flash-lite');
    assert.equal(capturedBody.response_format.mime_type, 'application/json');
    assert.match(capturedBody.input, /dateWiseRecords/);
    assert.match(capturedBody.input, /game_basket_accuracy_trend/);
    assert.equal(result.status, 'ready');
    assert.equal(result.source, 'gemini');
    assert.equal(result.details[0].gameId, 'basket');
  } finally {
    globalThis.fetch = originalFetch;
    if (originalProvider === undefined) delete process.env.AI_PROVIDER;
    else process.env.AI_PROVIDER = originalProvider;
    if (originalGeminiKey === undefined) delete process.env.GEMINI_API_KEY;
    else process.env.GEMINI_API_KEY = originalGeminiKey;
  }
});
