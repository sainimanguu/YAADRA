import GameLevelProgress from '../models/GameLevelProgress.js';
import GameProgress from '../models/GameProgress.js';
import GameSession from '../models/GameSession.js';
import { ADAPTATION_CONFIG, LEVEL_NAMES } from '../constants/adaptiveDifficulty.js';
import { levelProgressPercentage, levelCompletionReached } from '../constants/levelProgress.js';
import { GAME_MAP } from '../constants/games.js';
import { getAIProviderConfig, requestStructuredAI } from './aiProvider.js';

function sessionMetrics(sessions) {
  const completed = sessions.filter((session) => session.passed);
  const accuracyValues = sessions.map((session) => Number(session.accuracy)).filter(Number.isFinite);
  const responseValues = sessions.map((session) => Number(session.responseTime)).filter(Number.isFinite);
  return {
    sessionsPlayed: sessions.length,
    completedSessions: completed.length,
    averageAccuracy: accuracyValues.length
      ? Math.round(accuracyValues.reduce((sum, value) => sum + value, 0) / accuracyValues.length)
      : null,
    averageResponseTime: responseValues.length
      ? Number((responseValues.reduce((sum, value) => sum + value, 0) / responseValues.length).toFixed(2))
      : null,
    startDate: sessions[0]?.playedAt || null,
    sourceSessionIds: sessions.map((session) => session._id)
  };
}

function summarizeLevel({ gameName, level, sessions, metrics }) {
  const highlights = [
    `${sessions.length} ${sessions.length === 1 ? 'game session was' : 'game sessions were'} recorded for ${gameName} at Level ${level}.`,
    `${metrics.completedSessions} ${metrics.completedSessions === 1 ? 'session met' : 'sessions met'} the game's recorded pass threshold.`
  ];
  if (metrics.averageAccuracy !== null) highlights.push(`Recorded average accuracy: ${metrics.averageAccuracy}%.`);
  const performanceSummary = highlights.join(' ');
  return { mainHighlights: highlights, performanceSummary };
}

async function ensureLevelRow({ patientId, gameId, gameName, level, requiredSuccessfulSessions }) {
  await GameLevelProgress.updateOne(
    { patientId, gameId, level },
    { $setOnInsert: { patientId, gameId, gameName, level, levelName: LEVEL_NAMES[level - 1], requiredSuccessfulSessions } },
    { upsert: true, setDefaultsOnInsert: true }
  );
  return GameLevelProgress.findOne({ patientId, gameId, level });
}

export async function saveLevelCompletionReport({ patientId, gameId, level, completedAt, completedSessionId, requiredSuccessfulSessions }) {
  const game = GAME_MAP[gameId];
  if (!game) throw new Error('Unsupported game for level report.');
  const row = await ensureLevelRow({ patientId, gameId, gameName: game.gameName, level, requiredSuccessfulSessions });
  if (row.completionDate) return { report: row.toObject(), created: false };

  const completionSession = await GameSession.findOne({
    _id: completedSessionId,
    patientId,
    gameId,
    level
  }).lean();
  if (!completionSession) throw new Error('The completed level session could not be verified.');

  const sessions = await GameSession.find({
    patientId,
    gameId,
    level,
    playedAt: { $lte: completedAt }
  }).sort({ playedAt: 1, _id: 1 }).lean();
  const metrics = sessionMetrics(sessions);
  const { mainHighlights, performanceSummary } = summarizeLevel({ gameName: game.gameName, level, sessions, metrics });
  // The completion date is immutable once recorded. Concurrent retries cannot
  // create another report or replace its source session set.
  const result = await GameLevelProgress.updateOne(
    { patientId, gameId, level, completionDate: null },
    { $set: {
      gameName: game.gameName,
      levelName: LEVEL_NAMES[level - 1],
      status: 'Completed',
      isCurrent: false,
      progressPercentage: 100,
      requiredSuccessfulSessions,
      successfulSessions: requiredSuccessfulSessions,
      ...metrics,
      completionDate: completedAt,
      mainHighlights,
      performanceSummary,
      'aiObservation.status': 'pending',
      sourceSessionIds: metrics.sourceSessionIds
    } }
  );
  return {
    report: await GameLevelProgress.findOne({ patientId, gameId, level }).lean(),
    created: result.modifiedCount === 1
  };
}

const levelObservationInFlight = new Map();

export async function generateLevelAIObservation(reportId, language = 'English') {
  const key = String(reportId);
  if (levelObservationInFlight.has(key)) return levelObservationInFlight.get(key);
  const task = generateLevelAIObservationOnce(reportId, language);
  levelObservationInFlight.set(key, task);
  try { return await task; }
  finally { levelObservationInFlight.delete(key); }
}

async function generateLevelAIObservationOnce(reportId, language) {
  let report = await GameLevelProgress.findById(reportId);
  if (!report?.completionDate) return null;
  const safeLanguage = ['Assamese', 'Hindi', 'English'].includes(language) ? language : 'English';
  const providerConfig = getAIProviderConfig();
  if (!providerConfig.configured) {
    report.aiObservation = { text: '', status: 'unavailable', language: safeLanguage, modelVersion: 'provider-not-configured', generatedAt: null };
    await report.save();
    return null;
  }

  report = await GameLevelProgress.findOneAndUpdate(
    {
      _id: reportId,
      completionDate: { $ne: null },
      $or: [
        { 'aiObservation.status': { $in: ['pending', 'unavailable'] } },
        { 'aiObservation.status': 'ready', 'aiObservation.language': { $ne: safeLanguage } }
      ]
    },
    { $set: { 'aiObservation.status': 'generating', 'aiObservation.language': safeLanguage, 'aiObservation.modelVersion': providerConfig.model } },
    { returnDocument: 'after' }
  );
  if (!report) return (await GameLevelProgress.findById(reportId).select('aiObservation').lean())?.aiObservation || null;

  const safeFacts = {
    game: report.gameName,
    level: report.level,
    sessionsPlayed: report.sessionsPlayed,
    sessionsMeetingPassThreshold: report.completedSessions,
    averageAccuracy: report.averageAccuracy,
    averageResponseTimeSeconds: report.averageResponseTime
  };
  try {
    const aiResult = await requestStructuredAI({
      instructions: [
        'Write one short, supportive observation for a caregiver about the supplied verified game-level records.',
        'Use only supplied facts; add no numbers, games, results, explanations, trends, or patient characteristics.',
        'Do not diagnose, make medical claims, or say that cognition improved or declined.',
        'State that this is a summary of recorded activity, not a medical assessment.',
        `Write the observation in ${safeLanguage}.`
      ].join(' '),
      input: safeFacts,
      schema: {
        type: 'object', additionalProperties: false, required: ['observation'],
        properties: { observation: { type: 'string' } }
      },
      timeoutMs: 12000
    });
    const output = aiResult.output;
    const observation = typeof output?.observation === 'string' ? output.observation.trim() : '';
    if (observation.length < 20 || observation.length > 320 || /\d|dementia|diagnos\w*|improv\w*|declin\w*|deteriorat\w*|worsen\w*|regress\w*/i.test(observation)) {
      throw new Error('AI observation failed validation.');
    }
    report.aiObservation = { text: observation, status: 'ready', language: safeLanguage, provider: aiResult.provider, modelVersion: aiResult.model, generatedAt: new Date() };
    await report.save();
    return report.aiObservation;
  } catch {
    report.aiObservation = { text: '', status: 'unavailable', language: safeLanguage, provider: providerConfig.provider, modelVersion: providerConfig.model, generatedAt: null };
    await report.save();
    return null;
  }
}

export async function updateCurrentLevelProgress({ patientId, gameId, level, successfulSessions, isComplete = false }) {
  const game = GAME_MAP[gameId];
  if (!game) return null;
  const requiredSuccessfulSessions = ADAPTATION_CONFIG[gameId].promoteAfter;
  const row = await ensureLevelRow({ patientId, gameId, gameName: game.gameName, level, requiredSuccessfulSessions });
  await GameLevelProgress.updateMany({ patientId, gameId, isCurrent: true, level: { $ne: level } }, { $set: { isCurrent: false } });

  if (row.completionDate) {
    await GameLevelProgress.updateOne({ _id: row._id }, { $set: { isCurrent: true, status: 'Completed', progressPercentage: 100 } });
    return GameLevelProgress.findOne({ patientId, gameId, level }).lean();
  }

  const sessions = await GameSession.find({ patientId, gameId, level }).sort({ playedAt: 1, _id: 1 }).lean();
  const metrics = sessionMetrics(sessions);
  const { mainHighlights, performanceSummary } = summarizeLevel({ gameName: game.gameName, level, sessions, metrics });
  const completed = Boolean(row.completionDate || isComplete);
  await GameLevelProgress.updateOne(
    { patientId, gameId, level },
    { $set: {
      gameName: game.gameName,
      levelName: LEVEL_NAMES[level - 1],
      status: completed ? 'Completed' : 'Active',
      isCurrent: true,
      ...(row.startDate ? {} : { startDate: new Date() }),
      progressPercentage: levelProgressPercentage({ successfulSessions, requiredSuccessfulSessions, alreadyCompleted: completed }),
      requiredSuccessfulSessions,
      successfulSessions: completed ? requiredSuccessfulSessions : successfulSessions,
      ...metrics,
      ...(completed && !row.completionDate ? { completionDate: new Date(), mainHighlights, performanceSummary, 'aiObservation.status': 'pending' } : {}),
      mainHighlights,
      performanceSummary,
      sourceSessionIds: metrics.sourceSessionIds
    } }
  );
  return GameLevelProgress.findOne({ patientId, gameId, level }).lean();
}

export async function syncPatientLevelProgress(patientId, gameProgressList = null) {
  const [progressList, sessions] = await Promise.all([
    gameProgressList ? Promise.resolve(gameProgressList) : GameProgress.find({ patientId }).lean(),
    GameSession.find({ patientId }).sort({ playedAt: 1, _id: 1 }).lean()
  ]);
  const existingRows = await GameLevelProgress.find({ patientId }).lean();
  const existingMap = new Map(existingRows.map((row) => [`${row.gameId}:${row.level}`, row]));
  const sessionsByGameLevel = new Map();
  for (const session of sessions) {
    const key = `${session.gameId}:${session.level}`;
    const list = sessionsByGameLevel.get(key) || [];
    list.push(session);
    sessionsByGameLevel.set(key, list);
  }

  for (const progress of progressList) {
    const game = GAME_MAP[progress.gameId];
    if (!game) continue;
    const requiredSuccessfulSessions = ADAPTATION_CONFIG[progress.gameId].promoteAfter;
    for (let level = 1; level <= LEVEL_NAMES.length; level += 1) {
      const key = `${progress.gameId}:${level}`;
      const levelSessions = sessionsByGameLevel.get(key) || [];
      const existing = existingMap.get(key);
      const promotionSession = levelSessions.find((session) => session.adjustmentType === 'automatic' && Number(session.nextLevel) === level + 1);
      if (promotionSession && !existing?.completionDate) {
        await saveLevelCompletionReport({
          patientId,
          gameId: progress.gameId,
          level,
          completedAt: promotionSession.playedAt,
          completedSessionId: promotionSession._id,
          requiredSuccessfulSessions
        });
      }
      if (level === progress.currentLevel) {
        await updateCurrentLevelProgress({
          patientId,
          gameId: progress.gameId,
          level,
          successfulSessions: progress.successfulSessionsInRow || 0,
          isComplete: level === 5 && levelCompletionReached(progress.successfulSessionsInRow || 0, requiredSuccessfulSessions)
        });
        continue;
      }
      if (!existing) {
        await GameLevelProgress.updateOne(
          { patientId, gameId: progress.gameId, level },
          { $setOnInsert: {
            patientId,
            gameId: progress.gameId,
            gameName: game.gameName,
            level,
            levelName: LEVEL_NAMES[level - 1],
            status: 'Locked',
            isCurrent: false,
            requiredSuccessfulSessions,
            progressPercentage: 0,
            ...(levelSessions.length ? sessionMetrics(levelSessions) : {})
          } },
          { upsert: true, setDefaultsOnInsert: true }
        );
      } else if (!existing.completionDate && existing.status !== 'Locked') {
        await GameLevelProgress.updateOne({ _id: existing._id }, { $set: { status: 'Locked', isCurrent: false } });
      }
    }
  }
  return GameLevelProgress.find({ patientId }).sort({ gameId: 1, level: 1 }).lean();
}
