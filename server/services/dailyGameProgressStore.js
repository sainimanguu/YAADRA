import DailySummary from '../models/DailySummary.js';
import GameSession from '../models/GameSession.js';
import { COGNITIVE_GAMES } from '../constants/games.js';
import { advanceDailyGameProgress, createInitialDailyGameProgress, deriveDailyGameProgressFromSessions } from './dailyGameProgressLogic.js';

function mergeDayProgress(saved = [], reconstructed = []) {
  const initial = createInitialDailyGameProgress();
  return COGNITIVE_GAMES.map((game) => saved.find((row) => row.gameId === game.gameId)
    || reconstructed.find((row) => row.gameId === game.gameId)
    || initial.find((row) => row.gameId === game.gameId));
}

export async function ensureDailyGameProgressRow(patientId, activityDate, gameId) {
  let day = await DailySummary.findOne({ patientId, activityDate });
  if (!day) throw Object.assign(new Error('The daily progress record was not found.'), { status: 404 });
  if (!day.dailyGameProgress?.length || COGNITIVE_GAMES.some((game) => !day.dailyGameProgress.some((row) => row.gameId === game.gameId))) {
    const sessions = await GameSession.find({ patientId, activityDate }).sort({ playedAt: 1 }).lean();
    day.dailyGameProgress = mergeDayProgress(day.dailyGameProgress || [], deriveDailyGameProgressFromSessions(sessions));
    await day.save();
  }
  const row = day.dailyGameProgress.find((item) => item.gameId === gameId);
  if (!row) throw Object.assign(new Error('Daily progress for this game is unavailable.'), { status: 404 });
  return row.toObject ? row.toObject() : row;
}

export async function applyDailyGameSession({ patientId, activityDate, session, automaticAdjustmentEnabled = true }) {
  const gameId = session.gameId;
  const sessionId = String(session._id);
  for (let attempt = 0; attempt < 12; attempt += 1) {
    const day = await DailySummary.findOne({ patientId, activityDate }).lean();
    if (!day) throw Object.assign(new Error('The daily progress record was not found.'), { status: 404 });
    const rows = mergeDayProgress(day.dailyGameProgress || [], []);
    const current = rows.find((row) => row.gameId === gameId);
    if (current.sourceSessionIds?.some((id) => String(id) === sessionId)) {
      return { progress: current, duplicate: true, completedLevel: null, expertLevelCompleted: current.expertLevelCompleted };
    }
    const result = advanceDailyGameProgress(current, session, { automaticAdjustmentEnabled });
    if (result.blocked) return result;
    const next = result.progress;
    const updated = await DailySummary.updateOne(
      {
        patientId,
        activityDate,
        dailyGameProgress: { $elemMatch: {
          gameId,
          completedSessions: current.completedSessions || 0,
          sourceSessionIds: { $ne: session._id }
        } }
      },
      { $set: { 'dailyGameProgress.$': next } }
    );
    if (updated.modifiedCount === 1) return result;
    const latest = await DailySummary.findOne({ patientId, activityDate }).lean();
    const latestRow = latest?.dailyGameProgress?.find((row) => row.gameId === gameId);
    if (latestRow?.sourceSessionIds?.some((id) => String(id) === sessionId)) {
      return { progress: latestRow, duplicate: true, completedLevel: null, expertLevelCompleted: latestRow.expertLevelCompleted };
    }
  }
  throw Object.assign(new Error('Daily game progress could not be updated safely. Please retry.'), { status: 503, code: 'DAILY_PROGRESS_BUSY' });
}

export async function setDailyGameLevel({ patientId, activityDate, gameId, level }) {
  const day = await DailySummary.findOne({ patientId, activityDate });
  if (!day) throw Object.assign(new Error('The daily progress record was not found.'), { status: 404 });
  const rows = mergeDayProgress(day.dailyGameProgress || [], []);
  const row = rows.find((item) => item.gameId === gameId);
  if (row.expertLevelCompleted) throw Object.assign(new Error('Expert Level has been completed for this game today.'), { status: 409, code: 'EXPERT_LEVEL_COMPLETED' });
  const selectedLevel = Math.max(1, Math.min(5, Number(level) || row.currentLevel || 1));
  row.currentLevel = selectedLevel;
  row.levelReached = Math.max(row.levelReached || 1, selectedLevel);
  row.progressPercentage = 0;
  row.successfulSessionsInRow = 0;
  row.challengingSessionsInRow = 0;
  if (!row.levelHistory.some((entry) => Number(entry.level) === selectedLevel)) {
    row.levelHistory.push({ level: selectedLevel, progressPercentage: 0, completedSessions: 0, completionStatus: 'Not Started', completed: false, sourceSessionIds: [] });
    row.levelHistory.sort((a, b) => a.level - b.level);
  }
  if (!row.expertLevelCompleted) row.completionStatus = row.completedSessions ? 'In Progress' : 'Not Started';
  day.dailyGameProgress = rows;
  await day.save();
  return row;
}
