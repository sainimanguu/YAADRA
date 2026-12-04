import { createHash } from 'node:crypto';
import { getAIProviderConfig, requestStructuredAI } from './aiProvider.js';

const TREND_CACHE_TTL = 6 * 60 * 60 * 1000;
const trendObservationCache = new Map();

function readCachedTrend(key) {
  const cached = trendObservationCache.get(key);
  if (!cached) return null;
  if (cached.expiresAt <= Date.now()) { trendObservationCache.delete(key); return null; }
  return cached.value;
}

function cacheTrend(key, value) {
  const ttl = value.status === 'ready' ? TREND_CACHE_TTL : 5 * 60 * 1000;
  trendObservationCache.set(key, { value, expiresAt: Date.now() + ttl });
  while (trendObservationCache.size > 1000) trendObservationCache.delete(trendObservationCache.keys().next().value);
}

const FALLBACK_COPY = {
  English: 'Activity was recorded on {activeDays} of {days} dates, with {completedActivities} completed planned activities and {gamesPlayed} game sessions.',
  Hindi: '{days} तारीखों में से {activeDays} तारीखों पर गतिविधि दर्ज हुई। इस अवधि में {completedActivities} नियोजित गतिविधियाँ पूरी हुईं और {gamesPlayed} खेल सत्र दर्ज हुए।',
  Assamese: '{days}টা তাৰিখৰ ভিতৰত {activeDays}টা তাৰিখত কাৰ্যকলাপ লিপিবদ্ধ হৈছে। এই সময়ছোৱাত {completedActivities}টা নিৰ্ধাৰিত কাৰ্যকলাপ সম্পূৰ্ণ হৈছে আৰু {gamesPlayed}টা খেলৰ অধিৱেশন লিপিবদ্ধ হৈছে।'
};

export function summarizeDailyRecords(records = [], { includeOpen = false } = {}) {
  const byDate = new Map();
  const revisionTime = (record) => {
    const updated = Date.parse(record.updatedAt || '');
    const created = Date.parse(record.createdAt || '');
    return Number.isFinite(updated) ? updated : Number.isFinite(created) ? created : 0;
  };
  for (const record of records) {
    if (record.archiveStatus !== 'archived' && !(includeOpen && record.archiveStatus === 'open')) continue;
    const previous = byDate.get(record.activityDate);
    const isArchived = record.archiveStatus === 'archived';
    const previousIsArchived = previous?.archiveStatus === 'archived';
    if (!previous || (isArchived && !previousIsArchived) || (isArchived === previousIsArchived && revisionTime(record) > revisionTime(previous))) {
      byDate.set(record.activityDate, record);
    }
  }
  const days = [...byDate.values()].sort((a, b) => a.activityDate.localeCompare(b.activityDate));
  const activityDays = days.filter((record) => record.completedActivitiesCount > 0 || record.gamesPlayed > 0);
  const progressRecords = days.filter((record) => Number.isFinite(record.dailyProgressPercentage));
  const games = new Map();
  const activities = new Map();
  for (const day of days) {
    for (const game of day.gamePerformanceSummary || []) {
      const aggregate = games.get(game.gameId) || { gameId: game.gameId, gameName: game.gameName, sessions: 0, completedSessions: 0, accuracyTotal: 0, accuracySessions: 0, responseTotal: 0, responseSessions: 0, attemptsTotal: 0, attemptsSessions: 0 };
      aggregate.sessions += Number(game.sessions) || 0;
      aggregate.completedSessions += Number(game.completedSessions) || 0;
      if (Number.isFinite(game.averageAccuracy)) { aggregate.accuracyTotal += game.averageAccuracy * game.sessions; aggregate.accuracySessions += game.sessions; }
      if (Number.isFinite(game.averageResponseTime)) { aggregate.responseTotal += game.averageResponseTime * game.sessions; aggregate.responseSessions += game.sessions; }
      if (Number.isFinite(game.averageAttempts)) { aggregate.attemptsTotal += game.averageAttempts * game.sessions; aggregate.attemptsSessions += game.sessions; }
      games.set(game.gameId, aggregate);
    }
    for (const name of day.completedActivityNames || []) activities.set(name, (activities.get(name) || 0) + 1);
  }
  const activityDurations = days.map((day) => day.totalActivityDurationSeconds).filter(Number.isFinite);
  const totalGamesPlayed = days.reduce((sum, day) => sum + (Number(day.gamesPlayed) || 0), 0);
  const completedActivities = days.reduce((sum, day) => sum + (Number(day.completedActivitiesCount) || 0), 0);
  return {
    days: days.length,
    activityDays: activityDays.length,
    averageDailyProgress: progressRecords.length
      ? Number((progressRecords.reduce((sum, day) => sum + day.dailyProgressPercentage, 0) / progressRecords.length).toFixed(1))
      : null,
    plannedDays: progressRecords.length,
    completedActivities,
    totalGamesPlayed,
    completedGameSessions: days.reduce((sum, day) => sum + (Number(day.completedGameSessions) || 0), 0),
    totalActivityDurationSeconds: activityDurations.length ? activityDurations.reduce((sum, value) => sum + value, 0) : null,
    daily: days.map((day) => ({
      activityDate: day.activityDate,
      dailyProgressPercentage: day.dailyProgressPercentage,
      plannedActivitiesCount: day.plannedActivitiesCount,
      completedActivitiesCount: day.completedActivitiesCount,
      gamesPlayed: day.gamesPlayed,
      completedGameSessions: day.completedGameSessions,
      totalActivityDurationSeconds: day.totalActivityDurationSeconds,
      gamePerformanceSummary: day.gamePerformanceSummary || [],
      mainHighlights: day.mainHighlights || [],
      aiObservation: day.aiObservation || { status: 'pending', text: '' }
    })),
    games: [...games.values()].map((game) => ({
      gameId: game.gameId,
      gameName: game.gameName,
      sessions: game.sessions,
      completedSessions: game.completedSessions,
      averageAccuracy: game.accuracySessions ? Number((game.accuracyTotal / game.accuracySessions).toFixed(1)) : null,
      averageResponseTime: game.responseSessions ? Number((game.responseTotal / game.responseSessions).toFixed(1)) : null,
      averageAttempts: game.attemptsSessions ? Number((game.attemptsTotal / game.attemptsSessions).toFixed(1)) : null
    })),
    frequentActivities: [...activities.entries()].map(([name, completedDays]) => ({ name, completedDays })).sort((a, b) => b.completedDays - a.completedDays),
    enoughData: days.length >= 2
  };
}

function fallbackObservation(metrics, language) {
  const template = FALLBACK_COPY[language] || FALLBACK_COPY.English;
  return template.replace(/\{(\w+)\}/g, (_, key) => ({
    activeDays: metrics.activityDays,
    days: metrics.days,
    completedActivities: metrics.completedActivities,
    gamesPlayed: metrics.totalGamesPlayed
  }[key] ?? '0'));
}

const blockedAIClaims = /\d|dementia|diagnos\w*|improv\w*|declin\w*|deteriorat\w*|worsen\w*|regress\w*|cognitive/i;

function buildTrendEvidence(metrics) {
  const evidence = [{
    id: 'activity_summary',
    statement: `Activity was recorded on ${metrics.activityDays} of ${metrics.days} dates; ${metrics.completedActivities} planned activities were completed and ${metrics.totalGamesPlayed} game sessions were recorded.`
  }];
  for (const game of metrics.games) {
    if (game.sessions > 0) {
      evidence.push({
        id: `game_${game.gameId}_summary`,
        gameId: game.gameId,
        statement: `${game.gameName}: ${game.sessions} recorded sessions, ${game.completedSessions} completed sessions, ${game.averageAccuracy == null ? 'accuracy not recorded' : `${game.averageAccuracy}% average accuracy`}, and ${game.averageResponseTime == null ? 'response time not recorded' : `${game.averageResponseTime} seconds average response time`}.`
      });
    }
    for (const [field, evidenceName, metricLabel, unit, tolerance] of [
      ['averageAccuracy', 'accuracy', 'accuracy', '%', 0.5],
      ['averageResponseTime', 'response_time', 'response time', ' seconds', 0.25]
    ]) {
      const points = metrics.daily.flatMap((day) => {
        const dailyGame = (day.gamePerformanceSummary || []).find((item) => item.gameId === game.gameId);
        return dailyGame && Number.isFinite(dailyGame[field]) ? [{ date: day.activityDate, value: dailyGame[field] }] : [];
      });
      if (points.length < 2) continue;
      const first = points[0];
      const last = points.at(-1);
      const delta = last.value - first.value;
      const direction = Math.abs(delta) <= tolerance ? 'remained stable' : delta > 0 ? 'increased' : 'decreased';
      evidence.push({
        id: `game_${game.gameId}_${evidenceName}_trend`,
        gameId: game.gameId,
        statement: `${game.gameName} ${metricLabel} ${direction} from ${first.value}${unit} on ${first.date} to ${last.value}${unit} on ${last.date}.`
      });
    }
  }
  return evidence;
}

function buildTrendObservationInput(metrics, evidence) {
  return {
    dateWiseRecords: metrics.daily.map((day) => ({
      activityDate: day.activityDate,
      dailyProgressPercentage: day.dailyProgressPercentage,
      plannedActivitiesCount: day.plannedActivitiesCount,
      completedActivitiesCount: day.completedActivitiesCount,
      gamesPlayed: day.gamesPlayed,
      completedGameSessions: day.completedGameSessions,
      totalActivityDurationSeconds: day.totalActivityDurationSeconds,
      gamePerformance: (day.gamePerformanceSummary || []).map(({ gameId, sessions, completedSessions, averageAccuracy, averageResponseTime }) => ({ gameId, sessions, completedSessions, averageAccuracy, averageResponseTime }))
    })),
    gameTotals: metrics.games.map(({ gameId, sessions, completedSessions, averageAccuracy, averageResponseTime, averageAttempts }) => ({ gameId, sessions, completedSessions, averageAccuracy, averageResponseTime, averageAttempts })),
    verifiedEvidence: evidence.map(({ id, gameId, statement }) => ({ evidenceId: id, ...(gameId ? { gameId } : {}), statement }))
  };
}

export async function generateDailyTrendObservation(metrics, language = 'English', sourceVersion = '', mode = 'custom') {
  const enoughForObservation = mode === 'daily'
    ? metrics.days >= 1 && metrics.activityDays > 0
    : metrics.enoughData;
  if (!enoughForObservation) {
    return { text: 'Not enough activity data available to generate a reliable trend.', status: 'insufficient_data', source: 'data' };
  }
  const providerConfig = getAIProviderConfig();
  const cacheKey = createHash('sha256').update(JSON.stringify({ sourceVersion, mode, metrics, language, provider: providerConfig.provider, model: providerConfig.configured ? providerConfig.model : 'data-template-v1' })).digest('hex');
  const cached = readCachedTrend(cacheKey);
  if (cached) return cached;
  const fallback = fallbackObservation(metrics, language);
  const evidence = buildTrendEvidence(metrics);
  if (!providerConfig.configured) {
    const result = { text: fallback, details: [], suggestion: '', evidence, status: 'pending', source: 'data_fallback' };
    cacheTrend(cacheKey, result);
    return result;
  }

  try {
    const evidenceIds = evidence.map((item) => item.id);
    const gameEvidenceIds = evidence.filter((item) => item.gameId).map((item) => item.id);
    const aiResult = await requestStructuredAI({
      instructions: [
        'Write a concise caregiver-facing trend observation from the supplied verified date-wise records and evidence statements.',
        'Explain only measured patterns in activity participation and individual games. If evidence shows a metric increased, decreased, or remained stable, describe that direction accurately.',
        'Use only the supplied evidence IDs and records. Do not invent dates, scores, sessions, games, activities, reasons, or missing values.',
        'Return a short summary, up to four game-specific observations, and one practical caregiver suggestion. Every game observation must cite an evidenceId for that same game. The suggestion must cite an evidenceId.',
        'Do not include digits or numeric values in generated prose; the verified chart and metrics display those separately.',
        'Do not diagnose, make medical claims, or describe cognitive improvement, decline, or ability.',
        `Write all prose in ${language}.`
      ].join(' '),
      input: buildTrendObservationInput(metrics, evidence),
      schema: {
        type: 'object', additionalProperties: false,
        required: ['summary', 'gameObservations', 'suggestion', 'suggestionEvidenceId', 'evidenceIds'],
        properties: {
          summary: { type: 'string' },
          gameObservations: {
            type: 'array',
            items: {
              type: 'object', additionalProperties: false, required: ['evidenceId', 'text'],
              properties: { evidenceId: { type: 'string', enum: gameEvidenceIds.length ? gameEvidenceIds : ['activity_summary'] }, text: { type: 'string' } }
            }
          },
          suggestion: { type: 'string' },
          suggestionEvidenceId: { type: 'string', enum: evidenceIds },
          evidenceIds: { type: 'array', items: { type: 'string', enum: evidenceIds } }
        }
      },
      timeoutMs: 20000
    });
    const output = aiResult.output;
    const evidenceById = new Map(evidence.map((item) => [item.id, item]));
    const validEvidenceIds = new Set(Array.isArray(output.evidenceIds) ? output.evidenceIds : []);
    const safeText = (value, min, max) => typeof value === 'string' && value.trim().length >= min && value.trim().length <= max && !blockedAIClaims.test(value) ? value.trim() : '';
    const summary = safeText(output.summary, 20, 360);
    const suggestion = safeText(output.suggestion, 20, 240);
    const details = (Array.isArray(output.gameObservations) ? output.gameObservations : []).flatMap((item) => {
      const entry = evidenceById.get(item.evidenceId);
      const text = safeText(item.text, 15, 240);
      if (!entry?.gameId || !text || !validEvidenceIds.has(entry.id)) return [];
      return [{ gameId: entry.gameId, evidenceId: entry.id, text }];
    }).slice(0, 4);
    if (!summary || !suggestion || !validEvidenceIds.size || [...validEvidenceIds].some((id) => !evidenceById.has(id))) {
      throw new Error('AI trend observation failed validation.');
    }
    if (Array.isArray(output.gameObservations) && output.gameObservations.length !== details.length) {
      throw new Error('AI game trend observation failed validation.');
    }
    if (!evidenceById.has(output.suggestionEvidenceId) || !validEvidenceIds.has(output.suggestionEvidenceId)) {
      throw new Error('AI trend suggestion lacks supporting data.');
    }
    const result = { text: summary, details, suggestion, evidence: [...validEvidenceIds].map((id) => evidenceById.get(id)), status: 'ready', source: aiResult.provider, modelVersion: aiResult.model };
    cacheTrend(cacheKey, result);
    return result;
  } catch {
    const result = { text: fallback, details: [], suggestion: '', evidence, status: 'pending', source: 'data_fallback' };
    cacheTrend(cacheKey, result);
    return result;
  }
}
