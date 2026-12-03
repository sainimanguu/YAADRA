import { createHash } from 'node:crypto';
import { getInsightCopy, getLocalizedGame } from './aiInsightCopy.js';

export const SESSION_METRICS_UNAVAILABLE = [
  'Abandoned sessions are not recorded by the current game flow.',
  'Hint usage and per-question mistake patterns are not stored.',
  'A separate completion-time field is not stored; recorded responseTime is used.'
];

export function getPeriodRange(reportType, { startDate, endDate, now = new Date() } = {}) {
  const end = new Date(now);
  const todayStart = new Date(Date.UTC(end.getUTCFullYear(), end.getUTCMonth(), end.getUTCDate()));
  const todayEnd = new Date(todayStart.getTime() + 24 * 60 * 60 * 1000 - 1);
  if (reportType === 'weekly_report') {
    const start = new Date(todayStart);
    start.setUTCDate(start.getUTCDate() - 6);
    return { start, end: todayEnd };
  }
  if (reportType === 'monthly_report') {
    return { start: new Date(Date.UTC(end.getUTCFullYear(), end.getUTCMonth(), 1)), end: todayEnd };
  }
  if (reportType === 'custom_report') {
    if (!startDate || !endDate) throw new Error('Choose a start and end date for the custom report.');
    const start = new Date(`${startDate}T00:00:00.000Z`);
    const rangeEnd = new Date(`${endDate}T23:59:59.999Z`);
    if (Number.isNaN(start.getTime()) || Number.isNaN(rangeEnd.getTime()) || start > rangeEnd) {
      throw new Error('The custom date range is invalid.');
    }
    if (rangeEnd.getTime() - start.getTime() > 366 * 24 * 60 * 60 * 1000) {
      throw new Error('Custom reports can cover up to 366 days.');
    }
    return { start, end: rangeEnd };
  }
  if (startDate || endDate) {
    const start = new Date(startDate || new Date(end.getTime() - 30 * 24 * 60 * 60 * 1000));
    const rangeEnd = endDate ? new Date(`${endDate}T23:59:59.999Z`) : todayEnd;
    if (Number.isNaN(start.getTime()) || Number.isNaN(rangeEnd.getTime()) || start > rangeEnd) {
      throw new Error('The requested date range is invalid.');
    }
    return { start, end: rangeEnd };
  }
  const start = new Date(todayStart);
  start.setUTCDate(start.getUTCDate() - 29);
  return { start, end: todayEnd };
}

export function buildPatientQueries(patientId, start, end) {
  return {
    sessions: { patientId, playedAt: { $gte: start, $lte: end } },
    allRecentSessions: { patientId, playedAt: { $lte: end } },
    routines: { patientId },
    gameProgress: { patientId }
  };
}

function avg(items, field) {
  const values = items.map((item) => Number(item[field])).filter(Number.isFinite);
  if (!values.length) return null;
  return Number((values.reduce((sum, value) => sum + value, 0) / values.length).toFixed(1));
}

function dateKey(date, weekly) {
  const d = new Date(date);
  if (weekly) {
    const mondayOffset = (d.getUTCDay() + 6) % 7;
    d.setUTCDate(d.getUTCDate() - mondayOffset);
    return d.toISOString().slice(0, 10);
  }
  return d.toISOString().slice(0, 10);
}

export function aggregateAIData({ patientId, sessions = [], allRecentSessions = sessions, progress = [], tasks = [], games = [], start, end, now = new Date(), language = 'English' }) {
  const copy = getInsightCopy(language);
  const localizedGames = games.map((game) => getLocalizedGame(game, language));
  const selectedSessions = sessions.filter((session) =>
    String(session.patientId) === String(patientId)
    && new Date(session.playedAt) >= start
    && new Date(session.playedAt) <= end
  );
  const routineSnapshot = tasks.filter((task) => String(task.patientId) === String(patientId));
  const progressByGame = new Map(progress.filter((item) => String(item.patientId) === String(patientId)).map((item) => [item.gameId, item]));
  const latestByGame = new Map();
  const latestSessionByGame = new Map();
  for (const session of [...allRecentSessions].filter((item) => String(item.patientId) === String(patientId)).sort((a, b) => new Date(b.playedAt) - new Date(a.playedAt))) {
    if (!latestByGame.has(session.gameId)) {
      latestByGame.set(session.gameId, session.playedAt);
      latestSessionByGame.set(session.gameId, session);
    }
  }

  const facts = [];
  const gameMetrics = localizedGames.map((game) => {
    const records = selectedSessions.filter((session) => session.gameId === game.gameId).sort((a, b) => new Date(a.playedAt) - new Date(b.playedAt));
    const accuracy = avg(records, 'accuracy');
    const responseTime = avg(records, 'responseTime');
    const correctAnswersAvailable = records.some((session) => Number.isFinite(Number(session.correctAnswers)));
    const incorrectAnswersAvailable = records.some((session) => Number.isFinite(Number(session.incorrectAnswers)));
    const attemptsAvailable = records.some((session) => Number.isFinite(Number(session.attempts)));
    const latestSession = records.at(-1) || null;
    const latestPlayedAt = latestByGame.get(game.gameId) || null;
    const progressItem = progressByGame.get(game.gameId);
    const metric = {
      gameId: game.gameId,
      gameName: game.gameName,
      cognitiveDomain: game.cognitiveDomain,
      sessions: records.length,
      completedSessions: records.length,
      abandonedSessions: null,
      completionRate: null,
      accuracy,
      latestScore: latestSession ? Number(latestSession.accuracy) : null,
      averageResponseTime: responseTime,
      totalRecordedActivitySeconds: records.length ? Number(records.reduce((sum, item) => sum + (Number(item.responseTime) || 0), 0).toFixed(1)) : 0,
      correctAnswers: correctAnswersAvailable ? records.reduce((sum, item) => sum + (Number(item.correctAnswers) || 0), 0) : null,
      incorrectAnswers: incorrectAnswersAvailable ? records.reduce((sum, item) => sum + (Number(item.incorrectAnswers) || 0), 0) : null,
      attempts: attemptsAvailable ? records.reduce((sum, item) => sum + (Number(item.attempts) || 0), 0) : null,
      currentDifficulty: progressItem?.currentLevel ?? null,
      latestPlayedAt,
      history: records.map((session) => ({
        sessionId: String(session._id),
        playedAt: session.playedAt,
        level: session.level,
        accuracy: session.accuracy,
        responseTime: session.responseTime,
        correctAnswers: Number.isFinite(Number(session.correctAnswers)) ? session.correctAnswers : null,
        incorrectAnswers: Number.isFinite(Number(session.incorrectAnswers)) ? session.incorrectAnswers : null,
        attempts: Number.isFinite(Number(session.attempts)) ? session.attempts : null
      })),
      accuracyTrend: records.map((session) => ({
        period: dateKey(session.playedAt, false),
        playedAt: session.playedAt,
        accuracy: Number(session.accuracy),
        responseTime: Number(session.responseTime)
      }))
    };

    if (records.length) {
      const factId = `game_${game.gameId}_summary`;
      facts.push({
        id: factId,
        gameId: game.gameId,
        statement: copy.gameFact({ game: game.gameName, sessions: records.length, accuracy, responseTime }),
        sessions: records.length,
        accuracy,
        responseTime
      });
      if (metric.incorrectAnswers !== null) {
        facts.push({ id: `game_${game.gameId}_errors`, gameId: game.gameId, statement: copy.incorrectFact({ game: game.gameName, incorrect: metric.incorrectAnswers, sessions: records.length }), incorrectAnswers: metric.incorrectAnswers });
      }
      if (records.length > 1) {
        const first = Number(records[0].responseTime);
        const last = Number(records.at(-1).responseTime);
        facts.push({ id: `game_${game.gameId}_time_change`, gameId: game.gameId, statement: copy.timeFact({ game: game.gameName, first, last }), firstResponseTime: first, latestResponseTime: last });
      }
    }
    if (!latestPlayedAt || new Date(latestPlayedAt) < new Date(now.getTime() - 14 * 24 * 60 * 60 * 1000)) {
      const latestDate = latestPlayedAt ? new Date(latestPlayedAt).toISOString().slice(0, 10) : '';
      const suffix = latestDate ? language === 'Hindi' ? `; पिछला सत्र ${latestDate} को दर्ज हुआ` : language === 'Assamese' ? `; শেহতীয়া অধিৱেশন ${latestDate}ত লিপিবদ্ধ হৈছিল` : `; its latest recorded session was ${latestDate}` : '';
      facts.push({ id: `game_${game.gameId}_not_recent`, gameId: game.gameId, statement: copy.notRecentFact({ game: game.gameName, suffix }), latestPlayedAt });
    }
    return metric;
  });

  const byDay = new Map();
  for (const session of selectedSessions) {
    const key = dateKey(session.playedAt, end.getTime() - start.getTime() > 45 * 24 * 60 * 60 * 1000);
    const list = byDay.get(key) || [];
    list.push(session);
    byDay.set(key, list);
  }
  const accuracyTrend = [...byDay.entries()].sort(([a], [b]) => a.localeCompare(b)).map(([period, list]) => ({ period, sessions: list.length, accuracy: avg(list, 'accuracy'), responseTime: avg(list, 'responseTime') }));
  const completedTasks = routineSnapshot.filter((task) => task.completed).length;
  const pendingTasks = routineSnapshot.length - completedTasks;
  const routineSummary = {
    assignedActivities: routineSnapshot.length,
    completedActivities: completedTasks,
    pendingActivities: pendingTasks,
    completionPercentage: routineSnapshot.length ? Math.round(completedTasks / routineSnapshot.length * 100) : null,
    snapshotAt: now,
    activities: routineSnapshot.map((task) => ({ id: String(task._id), title: task.title, completed: Boolean(task.completed), type: task.type, tag: task.tag }))
  };
  if (pendingTasks > 0) {
    facts.push({ id: 'routine_pending', statement: copy.pendingFact({ pending: pendingTasks, total: routineSnapshot.length }), pendingTasks, totalTasks: routineSnapshot.length });
  }
  if (!selectedSessions.length) facts.push({ id: 'insufficient_game_data', statement: copy.noSessionsFact });

  const correctAvailable = selectedSessions.some((session) => Number.isFinite(Number(session.correctAnswers)));
  const incorrectAvailable = selectedSessions.some((session) => Number.isFinite(Number(session.incorrectAnswers)));
  const attemptsAvailable = selectedSessions.some((session) => Number.isFinite(Number(session.attempts)));
  const metrics = {
    totalGamesPlayed: new Set(selectedSessions.map((session) => session.gameId)).size,
    totalSessions: selectedSessions.length,
    completedSessions: selectedSessions.length,
    abandonedSessions: null,
    totalRecordedActivitySeconds: Number(selectedSessions.reduce((sum, session) => sum + (Number(session.responseTime) || 0), 0).toFixed(1)),
    averageAccuracy: avg(selectedSessions, 'accuracy'),
    averageResponseTime: avg(selectedSessions, 'responseTime'),
    correctAnswers: correctAvailable ? selectedSessions.reduce((sum, session) => sum + (Number(session.correctAnswers) || 0), 0) : null,
    incorrectAnswers: incorrectAvailable ? selectedSessions.reduce((sum, session) => sum + (Number(session.incorrectAnswers) || 0), 0) : null,
    attempts: attemptsAvailable ? selectedSessions.reduce((sum, session) => sum + (Number(session.attempts) || 0), 0) : null,
    completionRate: null,
    accuracyTrend,
    routineSummary,
    games: gameMetrics,
    facts,
    unavailableMetrics: copy.unavailable
  };
  const sourceSessions = new Map(selectedSessions.map((session) => [String(session._id), session]));
  for (const session of latestSessionByGame.values()) sourceSessions.set(String(session._id), session);
  const sourceSessionIds = [...sourceSessions.values()].map((session) => session._id);
  const sourceRoutineIds = routineSnapshot.map((task) => task._id);
  const sourceVersion = createHash('sha256').update(JSON.stringify({
    sessions: [...sourceSessions.values()].map((session) => [String(session._id), session.updatedAt, session.accuracy, session.responseTime, session.correctAnswers, session.incorrectAnswers, session.attempts]),
    progress: [...progressByGame.entries()].map(([id, item]) => [id, item.currentLevel]),
    tasks: routineSnapshot.map((task) => [String(task._id), task.updatedAt, task.completed])
  })).digest('hex');

  return { metrics, facts, sourceSessionIds, sourceRoutineIds, sourceVersion };
}

export function buildAIInput(metrics, gameCatalog) {
  return {
    periodMetrics: {
      totalGamesPlayed: metrics.totalGamesPlayed,
      totalSessions: metrics.totalSessions,
      completedSessions: metrics.completedSessions,
      recordedActivitySeconds: metrics.totalRecordedActivitySeconds,
      averageAccuracy: metrics.averageAccuracy,
      averageResponseTime: metrics.averageResponseTime,
      accuracyTrend: metrics.accuracyTrend
    },
    games: metrics.games.map((game) => ({
      gameId: game.gameId,
      sessions: game.sessions,
      averageAccuracy: game.accuracy,
      latestScore: game.latestScore,
      averageResponseTime: game.averageResponseTime,
      currentDifficulty: game.currentDifficulty,
      latestPlayedAt: game.latestPlayedAt,
      accuracyTrend: game.accuracyTrend
    })),
    availableGames: gameCatalog.map(({ gameId }) => gameId),
    facts: metrics.facts.map(({ id, gameId, statement }) => ({ id, gameId, statement })),
    unavailableMetrics: metrics.unavailableMetrics
  };
}

export function buildStructuredOutputSchema(facts, gameCatalog) {
  const evidenceIds = facts.length ? facts.map((fact) => fact.id) : ['insufficient_game_data'];
  const gameIds = gameCatalog.map((game) => game.gameId);
  return {
    type: 'object',
    additionalProperties: false,
    required: ['summary', 'observations', 'recommendations'],
    properties: {
      summary: { type: 'string' },
      observations: {
        type: 'array',
        items: {
          type: 'object', additionalProperties: false, required: ['gameId', 'evidenceId', 'interpretation'],
          properties: {
            gameId: { type: 'string', enum: gameIds },
            evidenceId: { type: 'string', enum: evidenceIds },
            interpretation: { type: 'string' }
          }
        }
      },
      recommendations: {
        type: 'array',
        items: {
          type: 'object', additionalProperties: false, required: ['gameId', 'recommendationType', 'reason', 'action', 'evidenceId'],
          properties: {
            gameId: { type: 'string', enum: gameIds },
            recommendationType: { type: 'string', enum: ['practice', 'rotate', 'variation', 'caregiver_review'] },
            reason: { type: 'string' },
            action: { type: 'string' },
            evidenceId: { type: 'string', enum: evidenceIds }
          }
        }
      }
    }
  };
}

export function validateAIOutput(output, facts, gameCatalog) {
  const factMap = new Map(facts.map((fact) => [fact.id, fact]));
  const allowedGames = new Map(gameCatalog.map((game) => [game.gameId, game]));
  const safeText = (value, max = 600) => typeof value === 'string' ? value.trim().slice(0, max) : '';
  const blocked = /\b(dementia|diagnos\w*|improv\w*|declin\w*|deteriorat\w*|worsen\w*|regress\w*|cognitive decline)\b/i;
  const recommendationTypes = new Set(['practice', 'rotate', 'variation', 'caregiver_review']);
  const observations = (Array.isArray(output?.observations) ? output.observations : []).flatMap((item) => {
    const fact = factMap.get(item.evidenceId);
    const game = allowedGames.get(item.gameId);
    const interpretation = safeText(item.interpretation, 360);
    if (!fact || !game || fact.gameId !== item.gameId || !interpretation || /\d/.test(interpretation) || blocked.test(interpretation)) return [];
    return [{ gameId: item.gameId, gameName: game.gameName, evidenceId: fact.id, evidence: fact.statement, interpretation }];
  });
  const recommendations = (Array.isArray(output?.recommendations) ? output.recommendations : []).flatMap((item) => {
    const fact = factMap.get(item.evidenceId);
    const game = allowedGames.get(item.gameId);
    const reason = safeText(item.reason, 360);
    const action = safeText(item.action, 360);
    if (!fact || !game || fact.gameId !== item.gameId || !recommendationTypes.has(item.recommendationType) || !reason || !action || /\d/.test(reason) || /\d/.test(action) || blocked.test(reason) || blocked.test(action)) return [];
    return [{ targetType: 'game', targetId: item.gameId, targetName: game.gameName, recommendationType: safeText(item.recommendationType, 60), reason, action, evidenceIds: [fact.id], supportingData: [fact.statement], source: 'ai', status: 'pending' }];
  });
  const summary = safeText(output?.summary, 1000);
  return { summary: blocked.test(summary) || /\d/.test(summary) ? 'Recorded game activity is summarized in the measured metrics below. Please review the activity with the caregiver.' : summary, observations, recommendations };
}

export function buildFallbackOutput(metrics, facts, gameCatalog, language = 'English') {
  const copy = getInsightCopy(language);
  const localizedGames = gameCatalog.map((game) => getLocalizedGame(game, language));
  const summary = metrics.totalSessions
    ? copy.summary({ totalSessions: metrics.totalSessions, totalGamesPlayed: metrics.totalGamesPlayed, averageAccuracy: metrics.averageAccuracy })
    : copy.emptySummary;
  const observations = [];
  const recommendations = [];
  for (const fact of metrics.totalSessions ? facts : []) {
    if (fact.id.endsWith('_summary')) {
      const game = localizedGames.find((item) => item.gameId === fact.id.replace(/^game_/, '').replace(/_summary$/, ''));
      if (game) observations.push({ gameId: game.gameId, gameName: game.gameName, evidenceId: fact.id, evidence: fact.statement, interpretation: copy.observation });
    }
    if (fact.id.endsWith('_not_recent')) {
      const game = localizedGames.find((item) => item.gameId === fact.id.replace(/^game_/, '').replace(/_not_recent$/, ''));
      if (game) recommendations.push({ targetType: 'game', targetId: game.gameId, targetName: game.gameName, recommendationType: 'rotate', reason: fact.statement, action: copy.recommendOffer({ game: game.gameName }), evidenceIds: [fact.id], supportingData: [fact.statement], source: 'data', status: 'pending' });
    }
  }
  if (!recommendations.length && metrics.games.some((game) => game.sessions > 0)) {
    const candidate = [...metrics.games].filter((game) => game.sessions > 0).sort((a, b) => (a.accuracy ?? 0) - (b.accuracy ?? 0))[0];
    if (candidate) {
      const fact = facts.find((item) => item.id === `game_${candidate.gameId}_summary`);
      recommendations.push({ targetType: 'game', targetId: candidate.gameId, targetName: getLocalizedGame(candidate, language).gameName, recommendationType: 'practice', reason: fact?.statement || 'This game has recorded sessions in this period.', action: copy.recommendPractice({ game: getLocalizedGame(candidate, language).gameName }), evidenceIds: fact ? [fact.id] : [], supportingData: fact ? [fact.statement] : [], source: 'data', status: 'pending' });
    }
  }
  return { summary, observations, recommendations: recommendations.slice(0, 3), modelVersion: 'data-template-v1', provider: 'local', generationMode: 'data_fallback' };
}

export function makeCacheKey({ patientId, reportType, start, end, sourceVersion, modelVersion, language = 'English' }) {
  return createHash('sha256').update([String(patientId), reportType, start.toISOString().slice(0, 10), end.toISOString().slice(0, 10), sourceVersion, modelVersion, language].join('|')).digest('hex');
}