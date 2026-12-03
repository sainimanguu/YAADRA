import { createHash } from 'node:crypto';
import { getAIProviderConfig, requestStructuredAI } from './aiProvider.js';

const TREND_OBSERVATIONS = {
  activity_recorded: {
    English: 'Activity was recorded on some archived days in this period.',
    Hindi: 'इस अवधि के कुछ संग्रहित दिनों में गतिविधि रिकॉर्ड हुई।',
    Assamese: 'এই সময়ছোৱাৰ কিছুমান আৰ্কাইভ কৰা দিনত কাৰ্যকলাপ লিপিবদ্ধ হৈছিল।'
  },
  regular_activity: {
    English: 'Activity was recorded on each archived day in this period.',
    Hindi: 'इस अवधि के हर संग्रहित दिन गतिविधि रिकॉर्ड हुई।',
    Assamese: 'এই সময়ছোৱাৰ প্ৰতিটো আৰ্কাইভ কৰা দিনত কাৰ্যকলাপ লিপিবদ্ধ হৈছিল।'
  },
  games_recorded: {
    English: 'Game sessions were recorded in this period.',
    Hindi: 'इस अवधि में खेल सत्र रिकॉर्ड किए गए।',
    Assamese: 'এই সময়ছোৱাত খেলৰ অধিৱেশন লিপিবদ্ধ হৈছিল।'
  },
  activities_completed: {
    English: 'Planned activities were completed in this period.',
    Hindi: 'इस अवधि में नियोजित गतिविधियाँ पूरी की गईं।',
    Assamese: 'এই সময়ছোৱাত পৰিকল্পিত কাৰ্যকলাপ সম্পূৰ্ণ কৰা হৈছিল।'
  },
  no_participation_recorded: {
    English: 'No completed activity or game session was recorded on these archived days.',
    Hindi: 'इन संग्रहित दिनों में पूरी की गई गतिविधि या खेल सत्र रिकॉर्ड नहीं हुआ।',
    Assamese: 'এই আৰ্কাইভ কৰা দিনকেইটাত সম্পূৰ্ণ কৰা কাৰ্যকলাপ বা খেলৰ অধিৱেশন লিপিবদ্ধ হোৱা নাছিল।'
  }
};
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
  English: 'Activity was recorded on {activeDays} of {days} archived days, with {completedActivities} completed planned activities and {gamesPlayed} game sessions.',
  Hindi: '{days} संग्रहीत दिनों में से {activeDays} दिनों के लिए गतिविधि दर्ज हुई। इस अवधि में {completedActivities} नियोजित गतिविधियाँ पूरी हुईं और {gamesPlayed} खेल सत्र दर्ज हुए।',
  Assamese: '{days}টা সংৰক্ষিত দিনৰ ভিতৰত {activeDays}টা দিনত কাৰ্যকলাপ লিপিবদ্ধ হৈছে। এই সময়ছোৱাত {completedActivities}টা নিৰ্ধাৰিত কাৰ্যকলাপ সম্পূৰ্ণ হৈছে আৰু {gamesPlayed}টা খেলৰ অধিৱেশন লিপিবদ্ধ হৈছে।'
};

export function summarizeDailyRecords(records = []) {
  const days = [...records]
    .filter((record) => record.archiveStatus === 'archived')
    .sort((a, b) => a.activityDate.localeCompare(b.activityDate));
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

export async function generateDailyTrendObservation(metrics, language = 'English', sourceVersion = '') {
  if (!metrics.enoughData) {
    return { text: 'Not enough activity data available to generate a reliable trend.', status: 'insufficient_data', source: 'data' };
  }
  const providerConfig = getAIProviderConfig();
  const cacheKey = createHash('sha256').update(JSON.stringify({ sourceVersion, metrics, language, provider: providerConfig.provider, model: providerConfig.configured ? providerConfig.model : 'data-template-v1' })).digest('hex');
  const cached = readCachedTrend(cacheKey);
  if (cached) return cached;
  const fallback = fallbackObservation(metrics, language);
  if (!providerConfig.configured) {
    const result = { text: fallback, status: 'pending', source: 'data_fallback' };
    cacheTrend(cacheKey, result);
    return result;
  }

  try {
    const allowedTypes = [];
    if (metrics.activityDays > 0) allowedTypes.push(metrics.activityDays === metrics.days ? 'regular_activity' : 'activity_recorded');
    if (metrics.totalGamesPlayed > 0) allowedTypes.push('games_recorded');
    if (metrics.completedActivities > 0) allowedTypes.push('activities_completed');
    if (!allowedTypes.length) allowedTypes.push('no_participation_recorded');
    const aiResult = await requestStructuredAI({
      instructions: 'Choose one allowed observation type that is supported by the computed metrics. Return the structured type only, with no free text. Do not make medical claims or infer cognitive change.',
      input: {
          days: metrics.days,
          activityDays: metrics.activityDays,
          plannedDaysWithMeasuredProgress: metrics.plannedDays,
          completedPlannedActivities: metrics.completedActivities,
          gameSessions: metrics.totalGamesPlayed,
          completedGameSessions: metrics.completedGameSessions,
          games: metrics.games.map(({ gameId, sessions, completedSessions, averageAccuracy, averageResponseTime }) => ({ gameId, sessions, completedSessions, averageAccuracy, averageResponseTime }))
      },
      schema: { type: 'object', additionalProperties: false, required: ['type'], properties: { type: { type: 'string', enum: allowedTypes } } },
      timeoutMs: 20000
    });
    const type = aiResult.output.type;
    if (!allowedTypes.includes(type) || !TREND_OBSERVATIONS[type]) throw new Error('AI trend observation failed validation.');
    const result = { text: TREND_OBSERVATIONS[type][language] || TREND_OBSERVATIONS[type].English, status: 'ready', source: aiResult.provider, modelVersion: aiResult.model };
    cacheTrend(cacheKey, result);
    return result;
  } catch {
    const result = { text: fallback, status: 'pending', source: 'data_fallback' };
    cacheTrend(cacheKey, result);
    return result;
  }
}
