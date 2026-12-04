import { COGNITIVE_GAMES } from '../constants/games.js';
import { advanceDailyGameProgress } from '../../shared/dailyGameProgress.js';

export { advanceDailyGameProgress };

export function createInitialDailyGameProgress() {
  return COGNITIVE_GAMES.map((game) => ({
    gameId: game.gameId,
    gameName: game.gameName,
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

export function deriveDailyGameProgressFromSessions(sessions = []) {
  const byGame = new Map(COGNITIVE_GAMES.map((game) => [game.gameId, []]));
  for (const session of [...sessions].sort((a, b) => new Date(a.playedAt) - new Date(b.playedAt))) {
    if (byGame.has(session.gameId)) byGame.get(session.gameId).push(session);
  }
  return COGNITIVE_GAMES.filter((game) => byGame.get(game.gameId).length > 0).map((game) => {
    let progress = createInitialDailyGameProgress().find((item) => item.gameId === game.gameId);
    for (const session of byGame.get(game.gameId)) {
      const recordedLevel = Math.max(1, Math.min(5, Number(session.level) || 1));
      if (recordedLevel > progress.currentLevel) {
        progress.currentLevel = recordedLevel;
        progress.levelReached = Math.max(progress.levelReached, recordedLevel);
        ensureLevelEntry(progress, recordedLevel);
      }
      const result = advanceDailyGameProgress(progress, session);
      progress = result.progress;
      if (session.nextLevel && session.nextLevel <= 5 && session.nextLevel !== progress.currentLevel && session.adjustmentType === 'manual') {
        progress.currentLevel = Math.max(1, Math.min(5, session.nextLevel));
        progress.levelReached = Math.max(progress.levelReached, progress.currentLevel);
        ensureLevelEntry(progress, progress.currentLevel);
      }
    }
    return progress;
  });
}

// A saved day row is authoritative for caregiver level changes and already
// processed sessions. Reconcile only sessions that have not been folded into
// that snapshot so delayed/offline sync cannot erase those adjustments.
export function reconcileDailyGameProgress(savedRows = [], sessions = []) {
  const orderedSessions = [...sessions].sort((a, b) => new Date(a.playedAt) - new Date(b.playedAt));
  return COGNITIVE_GAMES.map((game) => {
    const saved = savedRows.find((item) => item.gameId === game.gameId);
    let progress = saved
      ? JSON.parse(JSON.stringify(saved))
      : createInitialDailyGameProgress().find((item) => item.gameId === game.gameId);
    const knownSessionIds = new Set((progress.sourceSessionIds || []).map(String));
    for (const session of orderedSessions) {
      if (session.gameId !== game.gameId || knownSessionIds.has(String(session._id))) continue;
      const result = advanceDailyGameProgress(progress, session);
      progress = result.progress;
      knownSessionIds.add(String(session._id));
    }
    return progress;
  });
}
