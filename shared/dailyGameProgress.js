import { ADAPTATION_CONFIG, assessSession } from './adaptiveDifficulty.js';

const safeLevel = (value) => Math.max(1, Math.min(5, Math.floor(Number(value) || 1)));

function ensureLevelEntry(progress, level) {
  progress.levelHistory ||= [];
  let entry = progress.levelHistory.find((item) => Number(item.level) === level);
  if (!entry) {
    entry = { level, progressPercentage: 0, completedSessions: 0, completionStatus: 'Not Started', completed: false, sourceSessionIds: [] };
    progress.levelHistory.push(entry);
    progress.levelHistory.sort((a, b) => a.level - b.level);
  }
  return entry;
}

export function advanceDailyGameProgress(current, session, { automaticAdjustmentEnabled = true, performance } = {}) {
  const progress = JSON.parse(JSON.stringify(current));
  const config = ADAPTATION_CONFIG[session.gameId];
  if (!progress || !config) throw new Error(`Unsupported daily game: ${session.gameId}`);
  const sessionId = session._id ? String(session._id) : null;
  if (sessionId && progress.sourceSessionIds?.some((id) => String(id) === sessionId)) {
    return { progress, duplicate: true, completedLevel: null, expertLevelCompleted: progress.expertLevelCompleted };
  }
  if (progress.expertLevelCompleted) return { progress, blocked: true, completedLevel: null, expertLevelCompleted: true };

  const sessionLevel = safeLevel(session.level);
  const lateLevelSession = sessionLevel < progress.currentLevel;
  if (sessionLevel > progress.currentLevel) progress.currentLevel = sessionLevel;
  progress.levelReached = Math.max(progress.levelReached || 1, sessionLevel);
  progress.completedSessions = (progress.completedSessions || 0) + 1;
  progress.sourceSessionIds ||= [];
  if (sessionId) progress.sourceSessionIds.push(sessionId);
  const levelEntry = ensureLevelEntry(progress, sessionLevel);
  levelEntry.completedSessions = (levelEntry.completedSessions || 0) + 1;
  levelEntry.sourceSessionIds ||= [];
  if (sessionId) levelEntry.sourceSessionIds.push(sessionId);
  levelEntry.completionStatus = 'In Progress';

  if (lateLevelSession) {
    progress.completionStatus = progress.expertLevelCompleted ? 'Completed' : 'In Progress';
    return { progress, duplicate: false, blocked: false, completedLevel: null, expertLevelCompleted: progress.expertLevelCompleted };
  }

  let completedLevel = null;
  if (automaticAdjustmentEnabled) {
    const result = performance || assessSession({
      gameId: session.gameId,
      accuracy: Number(session.accuracy || 0),
      correctAnswers: Number(session.correctAnswers || 0),
      incorrectAnswers: Number(session.incorrectAnswers || 0),
      attempts: Number(session.attempts || 1),
      responseTime: Number(session.responseTime || 0)
    });
    if (result.performance === 'steady') {
      progress.successfulSessionsInRow = (progress.successfulSessionsInRow || 0) + 1;
      progress.challengingSessionsInRow = 0;
      progress.progressPercentage = Math.min(100, Math.round(progress.successfulSessionsInRow / config.promoteAfter * 100));
    } else if (result.performance === 'challenging') {
      progress.challengingSessionsInRow = (progress.challengingSessionsInRow || 0) + 1;
      progress.successfulSessionsInRow = 0;
      progress.progressPercentage = 0;
    } else {
      progress.successfulSessionsInRow = 0;
      progress.challengingSessionsInRow = 0;
      progress.progressPercentage = 0;
    }
    levelEntry.progressPercentage = progress.progressPercentage;
    if (progress.successfulSessionsInRow >= config.promoteAfter) {
      completedLevel = sessionLevel;
      levelEntry.progressPercentage = 100;
      levelEntry.completed = true;
      levelEntry.completionStatus = 'Completed';
      levelEntry.completedAt = session.playedAt || new Date();
      if (sessionLevel < 5) {
        progress.currentLevel = sessionLevel + 1;
        progress.levelReached = Math.max(progress.levelReached, progress.currentLevel);
        progress.successfulSessionsInRow = 0;
        progress.challengingSessionsInRow = 0;
        progress.progressPercentage = 0;
        ensureLevelEntry(progress, progress.currentLevel);
      } else {
        progress.currentLevel = 5;
        progress.progressPercentage = 100;
        progress.expertLevelCompleted = true;
        progress.completionStatus = 'Completed';
      }
    } else if (progress.challengingSessionsInRow >= config.lowerAfter && sessionLevel > 1) {
      progress.currentLevel = sessionLevel - 1;
      progress.successfulSessionsInRow = 0;
      progress.challengingSessionsInRow = 0;
      progress.progressPercentage = 0;
      const nextEntry = ensureLevelEntry(progress, progress.currentLevel);
      if (!nextEntry.completed) nextEntry.completionStatus = 'In Progress';
    }
  }
  if (!progress.expertLevelCompleted) progress.completionStatus = progress.completedSessions ? 'In Progress' : 'Not Started';
  return { progress, duplicate: false, blocked: false, completedLevel, expertLevelCompleted: progress.expertLevelCompleted };
}

export function resetDailyGameProgress(rows = []) {
  return rows.map((row) => ({
    gameId: row.gameId,
    gameName: row.gameName || row.gameId,
    currentLevel: 1,
    levelReached: 1,
    progressPercentage: 0,
    completedSessions: 0,
    successfulSessionsInRow: 0,
    challengingSessionsInRow: 0,
    completionStatus: 'Not Started',
    expertLevelCompleted: false,
    sourceSessionIds: [],
    levelHistory: [{ level: 1, progressPercentage: 0, completedSessions: 0, completionStatus: 'Not Started', completed: false, sourceSessionIds: [] }]
  }));
}
