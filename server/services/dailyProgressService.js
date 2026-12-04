import { createHash } from 'node:crypto';
import DailyActivityCompletion from '../models/DailyActivityCompletion.js';
import DailySummary from '../models/DailySummary.js';
import DailyTask from '../models/DailyTask.js';
import GameSession from '../models/GameSession.js';
import { COGNITIVE_GAMES } from '../constants/games.js';
import { createInitialDailyGameProgress, deriveDailyGameProgressFromSessions, reconcileDailyGameProgress } from './dailyGameProgressLogic.js';
import Patient from '../models/Patient.js';
import { generateDailyObservation } from './dailyObservationService.js';
import { getAIProviderConfig } from './aiProvider.js';
import { isCompletionTimestampNotFuture, isScheduledCompletionAllowed } from '../../shared/activitySchedule.js';

export const DEFAULT_TIMEZONE = 'Asia/Kolkata';
const DAY_FORMAT_CACHE = new Map();

export function resolveTimezone(value) {
  const timezone = String(value || process.env.APP_TIMEZONE || DEFAULT_TIMEZONE).trim();
  try {
    new Intl.DateTimeFormat('en-US', { timeZone: timezone }).format(new Date());
    return timezone;
  } catch {
    return DEFAULT_TIMEZONE;
  }
}

function datePartsFormatter(timezone, includeTime = false) {
  const key = `${timezone}:${includeTime}`;
  if (!DAY_FORMAT_CACHE.has(key)) {
    DAY_FORMAT_CACHE.set(key, new Intl.DateTimeFormat('en-CA', {
      timeZone: timezone,
      year: 'numeric', month: '2-digit', day: '2-digit',
      ...(includeTime ? { hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23' } : {})
    }));
  }
  return DAY_FORMAT_CACHE.get(key);
}

export function getActivityDate(value = new Date(), timezone = DEFAULT_TIMEZONE) {
  const date = value instanceof Date ? value : new Date(value);
  const parts = datePartsFormatter(resolveTimezone(timezone)).formatToParts(date);
  const values = Object.fromEntries(parts.map(({ type, value: part }) => [type, part]));
  return `${values.year}-${values.month}-${values.day}`;
}

export function shiftActivityDate(activityDate, amount) {
  const [year, month, day] = activityDate.split('-').map(Number);
  const shifted = new Date(Date.UTC(year, month - 1, day + amount));
  return shifted.toISOString().slice(0, 10);
}

function localMidnightUtc(activityDate, timezone) {
  const [year, month, day] = activityDate.split('-').map(Number);
  const desired = Date.UTC(year, month - 1, day);
  let guess = desired;
  const formatter = datePartsFormatter(resolveTimezone(timezone), true);
  for (let attempt = 0; attempt < 5; attempt += 1) {
    const values = Object.fromEntries(formatter.formatToParts(new Date(guess)).map(({ type, value }) => [type, value]));
    const observed = Date.UTC(Number(values.year), Number(values.month) - 1, Number(values.day), Number(values.hour), Number(values.minute), Number(values.second));
    const difference = desired - observed;
    if (!difference) break;
    guess += difference;
  }
  return new Date(guess);
}

export function getActivityDateBounds(activityDate, timezone = DEFAULT_TIMEZONE) {
  const start = localMidnightUtc(activityDate, timezone);
  const end = localMidnightUtc(shiftActivityDate(activityDate, 1), timezone);
  return { start, end };
}

function taskSnapshot(task) {
  return {
    taskId: task._id,
    title: task.title,
    description: task.desc || '',
    time: task.time || 'All Day',
    tag: task.tag || 'Daily Care',
    type: task.type || 'daily_care',
    icon: task.icon || 'task_alt',
    recommendedGameId: task.recommendedGameId || ''
  };
}

async function createDayRecord(patientId, activityDate, timezone, { capturePlan = false } = {}) {
  const plan = capturePlan
    ? await DailyTask.find({ patientId, active: { $ne: false } }).sort({ createdAt: 1 }).lean()
    : [];
  try {
    return await DailySummary.findOneAndUpdate(
      { patientId, activityDate },
      { $setOnInsert: {
        patientId,
        activityDate,
        timezone,
        archiveStatus: 'open',
        planCaptured: capturePlan,
        plannedActivities: plan.map(taskSnapshot),
        plannedActivitiesCount: capturePlan ? plan.length : null,
        completedActivitiesCount: 0,
        dailyProgressPercentage: capturePlan && plan.length === 0 ? null : 0,
        gamesPlayed: 0,
        completedGameSessions: 0,
        totalActivityDurationSeconds: null,
        gamePerformanceSummary: [],
        dailyGameProgress: capturePlan ? createInitialDailyGameProgress() : [],
        mainHighlights: [],
        aiObservation: { text: '', status: 'pending', provider: 'local', modelVersion: 'pending' },
        archivedAt: null
      } },
      { upsert: true, returnDocument: 'after', setDefaultsOnInsert: true }
    ).lean();
  } catch (error) {
    if (error.code !== 11000) throw error;
    return DailySummary.findOne({ patientId, activityDate }).lean();
  }
}

function average(sessions, field) {
  const values = sessions.map((session) => Number(session[field])).filter(Number.isFinite);
  return values.length ? Number((values.reduce((sum, value) => sum + value, 0) / values.length).toFixed(1)) : null;
}

export function calculateDailyStatistics({ day, completions = [], sessions = [] }) {
  const plannedActivities = day.plannedActivities || [];
  const completedById = new Set(completions.filter((item) => item.completed).map((item) => String(item.taskId)));
  const completedActivities = plannedActivities.filter((item) => completedById.has(String(item.taskId || '')));
  const plannedCount = day.planCaptured ? plannedActivities.length : null;
  const completedCount = day.planCaptured ? completedActivities.length : completions.filter((item) => item.completed).length;
  const percentage = plannedCount > 0 ? Math.round(completedCount / plannedCount * 100) : null;
  const byGame = new Map();
  for (const session of sessions) {
    const current = byGame.get(session.gameId) || [];
    current.push(session);
    byGame.set(session.gameId, current);
  }
  const gamePerformanceSummary = [...byGame.entries()].map(([gameId, gameSessions]) => ({
    gameId,
    gameName: gameSessions[0].gameName,
    sessions: gameSessions.length,
    completedSessions: gameSessions.length,
    averageAccuracy: average(gameSessions, 'accuracy'),
    averageScore: average(gameSessions, 'score'),
    averageResponseTime: average(gameSessions, 'responseTime'),
    averageAttempts: average(gameSessions, 'attempts'),
    durationSeconds: gameSessions.some((session) => session.durationSeconds != null && Number.isFinite(Number(session.durationSeconds)))
      ? Number(gameSessions.reduce((sum, session) => sum + Number(session.durationSeconds || 0), 0).toFixed(1))
      : null
  }));
  const durationValues = [
    ...sessions.map((session) => session.durationSeconds),
    ...completions.map((completion) => completion.durationSeconds)
  ].filter((value) => value != null && value !== '').map(Number).filter(Number.isFinite);
  const totalActivityDurationSeconds = durationValues.length
    ? Number(durationValues.reduce((sum, value) => sum + value, 0).toFixed(1))
    : null;
  const mainHighlights = completedActivities.map((item) => item.title);
  const completedGames = [...new Set(sessions.map((session) => session.gameName))];
  if (completedGames.length) mainHighlights.push(...completedGames.map((name) => `${name} session completed`));
  if (plannedCount > 0 && completedCount === plannedCount) mainHighlights.push('All planned activities completed');
  return {
    plannedActivitiesCount: plannedCount,
    completedActivitiesCount: completedCount,
    completedActivityNames: completedActivities.map((item) => item.title),
    dailyProgressPercentage: percentage,
    gamesPlayed: sessions.length,
    completedGameSessions: sessions.length,
    totalActivityDurationSeconds,
    gamePerformanceSummary,
    dailyGameProgress: reconcileDailyGameProgress(day?.dailyGameProgress || [], sessions),
    mainHighlights: [...new Set(mainHighlights)],
    sourceSessionIds: sessions.map((session) => session._id),
    sourceActivityCompletionIds: completions.map((completion) => completion._id),
    sourceVersion: createHash('sha256').update(JSON.stringify({
      plan: plannedActivities.map((item) => [String(item.taskId), item.title]),
      completions: completions.map((item) => [String(item._id), item.completed, item.updatedAt]),
      sessions: sessions.map((item) => [String(item._id), item.accuracy, item.score, item.responseTime, item.attempts, item.passed, item.durationSeconds])
    })).digest('hex')
  };
}

async function buildArchiveData(day) {
  const { start, end } = getActivityDateBounds(day.activityDate, day.timezone);
  await migrateLegacyTaskCompletions(day.patientId, day.activityDate, day.timezone);
  const [completions, sessions] = await Promise.all([
    DailyActivityCompletion.find({ patientId: day.patientId, activityDate: day.activityDate }).lean(),
    GameSession.find({
      patientId: day.patientId,
      $or: [
        { activityDate: day.activityDate },
        { activityDate: { $exists: false }, playedAt: { $gte: start, $lt: end } }
      ]
    }).sort({ playedAt: 1 }).lean()
  ]);
  return { completions, sessions, ...calculateDailyStatistics({ day, completions, sessions }) };
}

async function migrateLegacyTaskCompletions(patientId, activityDate, timezone) {
  const { start, end } = getActivityDateBounds(activityDate, timezone);
  const legacyTasks = await DailyTask.find({
    patientId,
    completed: true,
    completedAt: { $gte: start, $lt: end }
  }).select('_id completedAt').lean();
  if (!legacyTasks.length) return;
  try {
    await DailyActivityCompletion.bulkWrite(legacyTasks.map((task) => ({
      updateOne: {
        filter: { patientId, taskId: task._id, activityDate },
        update: { $setOnInsert: {
          patientId,
          taskId: task._id,
          activityDate,
          timezone: resolveTimezone(timezone),
          completed: true,
          completedAt: task.completedAt,
          operationId: `legacy:${task._id}:${activityDate}`,
          syncSource: 'legacy'
        } },
        upsert: true
      }
    })), { ordered: false });
  } catch (error) {
    const errors = error.writeErrors || error.result?.getWriteErrors?.() || [];
    if (!errors.length || errors.some((item) => item.code !== 11000)) throw error;
  }
}

export async function archivePatientDate(patientId, activityDate, { force = false } = {}) {
  let day = await DailySummary.findOne({ patientId, activityDate }).lean();
  if (!day) {
    const patient = await Patient.findById(patientId).select('timezone').lean();
    if (!patient) throw Object.assign(new Error('Patient record not found.'), { status: 404 });
    day = await createDayRecord(patientId, activityDate, resolveTimezone(patient.timezone), { capturePlan: false });
  }
  if (day.archiveStatus === 'archived' && !force) return day;

  const stats = await buildArchiveData(day);
  const sourceChanged = stats.sourceVersion !== day.sourceVersion;
  const archivedAt = day.archivedAt || new Date();
  const aiObservation = sourceChanged
    ? { text: '', translations: { English: '', Hindi: '', Assamese: '' }, status: 'pending', provider: 'local', modelVersion: 'pending', generatedAt: null, nextRetryAt: null }
    : day.aiObservation;
  await DailySummary.updateOne(
    { patientId, activityDate },
    { $set: {
      timezone: day.timezone,
      archiveStatus: 'archived',
      ...stats,
      aiObservation,
      archivedAt
    } },
    { writeConcern: { w: 'majority' } }
  );
  const verified = await DailySummary.findOne({ patientId, activityDate }).lean();
  if (!verified || verified.archiveStatus !== 'archived' || verified.sourceVersion !== stats.sourceVersion) {
    throw new Error(`Daily archive ${activityDate} could not be verified.`);
  }
  return verified;
}

export async function ensurePatientDay(patientId, now = new Date()) {
  const patient = await Patient.findById(patientId).select('timezone').lean();
  if (!patient) throw Object.assign(new Error('Patient record not found.'), { status: 404 });
  const timezone = resolveTimezone(patient.timezone);
  const today = getActivityDate(now, timezone);
  const yesterday = shiftActivityDate(today, -1);
  const latest = await DailySummary.findOne({ patientId }).sort({ activityDate: -1 }).lean();
  // On first rollout, archive only the immediately previous calendar day.
  // Older dates have no date-scoped My Day plan and should not be fabricated.
  let nextDate = latest ? shiftActivityDate(latest.activityDate, 1) : yesterday;

  while (nextDate <= yesterday) {
    let prior = await DailySummary.findOne({ patientId, activityDate: nextDate }).lean();
    if (!prior) prior = await createDayRecord(patientId, nextDate, timezone, { capturePlan: false });
    if (prior.archiveStatus !== 'archived') await archivePatientDate(patientId, nextDate);
    nextDate = shiftActivityDate(nextDate, 1);
  }

  let current = await DailySummary.findOne({ patientId, activityDate: today }).lean();
  if (!current) current = await createDayRecord(patientId, today, timezone, { capturePlan: true });
  if (current.archiveStatus !== 'open') throw new Error(`Today's My Day record is unexpectedly closed (${today}).`);
  return current;
}

export async function refreshOpenDayPlan(patientId, now = new Date()) {
  const day = await ensurePatientDay(patientId, now);
  const tasks = await DailyTask.find({ patientId, active: { $ne: false } }).sort({ createdAt: 1 }).lean();
  const plannedActivities = tasks.map(taskSnapshot);
  await DailySummary.updateOne(
    { patientId, activityDate: day.activityDate, archiveStatus: 'open' },
    { $set: { planCaptured: true, plannedActivities, plannedActivitiesCount: plannedActivities.length } }
  );
  return DailySummary.findOne({ patientId, activityDate: day.activityDate }).lean();
}

export async function getPatientDayView(patientId, now = new Date()) {
  const day = await ensurePatientDay(patientId, now);
  const { start, end } = getActivityDateBounds(day.activityDate, day.timezone);
  await migrateLegacyTaskCompletions(patientId, day.activityDate, day.timezone);
  const [tasks, completions, currentSummary] = await Promise.all([
    DailyTask.find({ patientId, active: { $ne: false } }).sort({ createdAt: 1 }).lean(),
    DailyActivityCompletion.find({ patientId, activityDate: day.activityDate }).lean(),
    DailySummary.findOne({ patientId, activityDate: day.activityDate }).lean()
  ]);
  const sessions = await GameSession.find({
    patientId,
    $or: [
      { activityDate: day.activityDate },
      { activityDate: { $exists: false }, playedAt: { $gte: start, $lt: end } }
    ]
  }).sort({ playedAt: 1 }).lean();
  const completedIds = new Set(completions.filter((item) => item.completed).map((item) => String(item.taskId)));
  const plannedCount = currentSummary?.plannedActivitiesCount ?? tasks.length;
  const completedCount = tasks.filter((task) => completedIds.has(String(task._id))).length;
  const reconstructedProgress = deriveDailyGameProgressFromSessions(sessions);
  const dailyGameProgress = COGNITIVE_GAMES.map((game) => {
    const saved = currentSummary?.dailyGameProgress?.find((item) => item.gameId === game.gameId);
    return saved || reconstructedProgress.find((item) => item.gameId === game.gameId)
      || createInitialDailyGameProgress().find((item) => item.gameId === game.gameId);
  });
  if (!currentSummary?.dailyGameProgress?.length || COGNITIVE_GAMES.some((game) => !currentSummary.dailyGameProgress.some((item) => item.gameId === game.gameId))) {
    await DailySummary.updateOne(
      { patientId, activityDate: day.activityDate, archiveStatus: 'open' },
      { $set: { dailyGameProgress } }
    );
  }
  const liveStatistics = calculateDailyStatistics({ day: currentSummary, completions, sessions });
  liveStatistics.dailyGameProgress = dailyGameProgress;
  await DailySummary.updateOne(
    { patientId, activityDate: day.activityDate, archiveStatus: 'open' },
    { $set: liveStatistics }
  );
  return {
    dailyDay: {
      id: String(currentSummary?._id || day._id),
      activityDate: day.activityDate,
      timezone: day.timezone,
      archiveStatus: 'open',
      plannedActivities: plannedCount,
      completedActivities: completedCount,
      dailyProgressPercentage: plannedCount > 0 ? Math.round(completedCount / plannedCount * 100) : null,
      gamesPlayed: sessions.length,
      completedGameSessions: sessions.length,
      totalActivityDurationSeconds: null,
      dailyGameProgress
    },
    dailySummary: { ...(currentSummary || {}), ...liveStatistics },
    dailyTasks: tasks.map((task) => ({ ...task, completed: completedIds.has(String(task._id)), completedAt: completions.find((item) => String(item.taskId) === String(task._id) && item.completed)?.completedAt || null, id: String(task._id) }))
  };
}

export async function recordDailyTaskCompletion({ patientId, taskId, completed, activityDate, completedAt, operationId, offlineSync = false, allowUndo = false, scheduledTime = '', now = new Date() }) {
  if (completed !== true && !allowUndo) {
    throw Object.assign(new Error('Completion is one-way. Use the separate caregiver undo action if needed.'), { status: 409, code: 'COMPLETION_IS_ONE_WAY' });
  }
  const day = await ensurePatientDay(patientId, now);
  const patient = await Patient.findById(patientId).select('timezone').lean();
  const date = activityDate || day.activityDate;
  if (!isValidActivityDate(date) || date > day.activityDate) throw Object.assign(new Error('Choose a valid activity date.'), { status: 400 });
  let targetDay = await DailySummary.findOne({ patientId, activityDate: date }).lean();
  const timezone = resolveTimezone(targetDay?.timezone || patient?.timezone);
  const suppliedCompletionTimestamp = completed ? new Date(completedAt || now) : null;
  const completionTimestamp = completed ? (offlineSync ? suppliedCompletionTimestamp : now) : null;
  if (completed && (Number.isNaN(completionTimestamp.getTime()) || getActivityDate(completionTimestamp, timezone) !== date)) {
    throw Object.assign(new Error('The activity completion time must match its original calendar date.'), { status: 400 });
  }
  if (completed && !isCompletionTimestampNotFuture(completionTimestamp, now)) {
    throw Object.assign(new Error('An activity cannot be completed using a future timestamp.'), { status: 400, code: 'FUTURE_ACTIVITY_TIMESTAMP' });
  }
  if (!targetDay) targetDay = await createDayRecord(patientId, date, timezone, { capturePlan: false });
  if (targetDay.archiveStatus === 'archived' && !(offlineSync && operationId)) {
    throw Object.assign(new Error('This day is closed. Delayed offline activity needs its original operation ID.'), { status: 409 });
  }
  const dayPlanActivity = targetDay.plannedActivities?.find((item) => String(item.taskId || '') === String(taskId));
  const scheduledTimeForDate = dayPlanActivity?.time || scheduledTime;
  const existingCompletion = await DailyActivityCompletion.findOne({ patientId, taskId, activityDate: date }).lean();
  if (completed && existingCompletion?.completed) {
    if (date === day.activityDate) return getPatientDayView(patientId, now);
    return { dailyDay: targetDay, dailyTasks: [] };
  }
  if (completed && !isScheduledCompletionAllowed({ scheduledTime: scheduledTimeForDate, completedAt: completionTimestamp, timezone })) {
    throw Object.assign(new Error('This activity is not available until its scheduled time.'), { status: 409, code: 'ACTIVITY_NOT_DUE' });
  }
  await DailyActivityCompletion.findOneAndUpdate(
    { patientId, taskId, activityDate: date },
    { $set: {
      patientId, taskId, activityDate: date, scheduledTime: String(scheduledTimeForDate || ''), timezone, completed,
      completedAt: completionTimestamp,
      operationId: String(operationId || ''),
      syncSource: offlineSync ? 'offline' : 'online'
    } },
    { upsert: true, returnDocument: 'after', runValidators: true }
  );
  if (targetDay.archiveStatus === 'archived') targetDay = await archivePatientDate(patientId, date, { force: true });
  if (date === day.activityDate) return getPatientDayView(patientId, now);
  return { dailyDay: targetDay, dailyTasks: [] };
}

export function isValidActivityDate(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const [year, month, day] = value.split('-').map(Number);
  const parsed = new Date(Date.UTC(year, month - 1, day));
  return parsed.getUTCFullYear() === year && parsed.getUTCMonth() === month - 1 && parsed.getUTCDate() === day;
}

export async function listPatientDailySummaries(patientId, { startDate, endDate, limit = 10_000 } = {}) {
  const query = { patientId };
  if (startDate || endDate) {
    query.activityDate = {};
    if (startDate) query.activityDate.$gte = startDate;
    if (endDate) query.activityDate.$lte = endDate;
  }
  return DailySummary.find(query).sort({ activityDate: -1 }).limit(Math.min(10_000, Math.max(1, Number(limit) || 10_000))).lean();
}

let archiveRunInFlight = false;
export async function archiveAllPatientDays(now = new Date()) {
  if (archiveRunInFlight) return;
  archiveRunInFlight = true;
  try {
    const patients = await Patient.find().select('_id').lean();
    for (const patient of patients) {
      try {
        await ensurePatientDay(patient._id, now);
        await retryPendingDailyObservations(patient._id);
      }
      catch (error) { console.error(`YAADRA daily archive failed for patient ${patient._id}:`, error.message); }
    }
  } finally {
    archiveRunInFlight = false;
  }
}

const dailyObservationRuns = new Set();
export async function retryPendingDailyObservations(patientId) {
  const key = String(patientId);
  const providerConfig = getAIProviderConfig();
  if (dailyObservationRuns.has(key) || !providerConfig.configured) return;
  dailyObservationRuns.add(key);
  try {
    const now = new Date();
    await DailySummary.updateMany({
      patientId,
      archiveStatus: 'archived',
      'aiObservation.status': 'generating',
      updatedAt: { $lte: new Date(now.getTime() - 15 * 60 * 1000) }
    }, { $set: { 'aiObservation.status': 'pending', 'aiObservation.nextRetryAt': now } });
    const pending = await DailySummary.find({
      patientId,
      archiveStatus: 'archived',
      'aiObservation.status': 'pending',
      $or: [{ 'aiObservation.nextRetryAt': null }, { 'aiObservation.nextRetryAt': { $lte: now } }]
    }).sort({ activityDate: -1 }).limit(4).lean();
    for (const summary of pending) {
      const claimed = await DailySummary.updateOne(
        { _id: summary._id, 'aiObservation.status': 'pending' },
        { $set: { 'aiObservation.status': 'generating' } }
      );
      if (!claimed.modifiedCount) continue;
      try {
        const observation = await generateDailyObservation(summary);
        await DailySummary.updateOne({ _id: summary._id, sourceVersion: summary.sourceVersion }, {
          $set: {
            aiObservation: {
              text: observation.translations.English,
              translations: observation.translations,
              status: 'ready',
              provider: observation.provider,
              modelVersion: observation.model,
              generatedAt: new Date(),
              nextRetryAt: null
            }
          }
        });
      } catch (error) {
        await DailySummary.updateOne({ _id: summary._id }, {
          $set: {
            'aiObservation.status': 'pending',
            'aiObservation.nextRetryAt': new Date(Date.now() + 15 * 60 * 1000)
          }
        });
        console.error(`YAADRA daily observation pending for ${summary.activityDate}:`, error.statusCode || error.message);
      }
    }
  } finally {
    dailyObservationRuns.delete(key);
  }
}

export function startDailyArchiveScheduler() {
  const run = () => { void archiveAllPatientDays().catch((error) => console.error('YAADRA daily archive scheduler failed:', error.message)); };
  run();
  const timer = setInterval(run, 60_000);
  timer.unref?.();
  return timer;
}
