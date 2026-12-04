import express from 'express';
import mongoose from 'mongoose';
import Patient from '../models/Patient.js';
import DailySummary from '../models/DailySummary.js';
import GameLevelProgress from '../models/GameLevelProgress.js';
import { getActivityDate, resolveTimezone } from '../services/dailyProgressService.js';
import { generateDailyTrendObservation, summarizeDailyRecords } from '../services/dailyTrendService.js';
import { addCalendarDays, resolveTrendDateRange } from '../../shared/trendDates.js';
import { generateLevelAIObservation } from '../services/levelProgressService.js';
import {
  generatePatientInsight,
  getPatientInsight,
  listPatientInsights,
  updateRecommendationStatus
} from '../services/aiInsightsService.js';

const router = express.Router({ mergeParams: true });

router.use(async (req, res, next) => {
  res.set('Cache-Control', 'private, no-store');
  const { patientId } = req.params;
  if (!mongoose.Types.ObjectId.isValid(patientId)) {
    return res.status(400).json({ error: 'Invalid patient ID.' });
  }
  try {
    if (!(await Patient.exists({ _id: patientId }))) {
      return res.status(404).json({ error: 'Patient record not found.' });
    }
    next();
  } catch (err) {
    next(err);
  }
});

router.get('/', async (req, res, next) => {
  try {
    const insights = await listPatientInsights(req.params.patientId, req.query.language);
    res.json({ insights });
  } catch (err) {
    next(err);
  }
});

router.post('/daily-trends', async (req, res, next) => {
  try {
    const { mode = 'custom', selectedDate, startDate, endDate, language = 'English' } = req.body || {};
    if (!['daily', 'weekly', 'monthly', 'custom', 'compare'].includes(mode)) {
      return res.status(400).json({ error: 'Choose a valid trend view.' });
    }
    if (!['Assamese', 'Hindi', 'English'].includes(language)) return res.status(400).json({ error: 'Choose a supported language.' });
    const patient = await Patient.findById(req.params.patientId).select('timezone').lean();
    const timezone = resolveTimezone(patient?.timezone);
    const today = getActivityDate(new Date(), timezone);
    let range;
    try {
      range = resolveTrendDateRange({ mode, selectedDate, startDate, endDate });
    } catch {
      return res.status(400).json({ error: 'Choose a valid trend date or range.' });
    }
    if (['daily', 'weekly', 'monthly'].includes(mode) && selectedDate > today) {
      return res.status(400).json({ error: 'Future trend dates are not available.' });
    }
    if (!['daily', 'weekly', 'monthly'].includes(mode) && range.endDate > today) {
      return res.status(400).json({ error: 'Future trend dates are not available.' });
    }
    const rangeDays = (Date.parse(`${range.endDate}T00:00:00.000Z`) - Date.parse(`${range.startDate}T00:00:00.000Z`)) / 86_400_000;
    if (rangeDays > 36_500) return res.status(400).json({ error: 'Trend analysis date range is too large.' });
    const queryEndDate = range.endDate > today ? today : range.endDate;
    const includesToday = range.startDate <= today && queryEndDate === today;
    const records = await DailySummary.find({
      patientId: req.params.patientId,
      archiveStatus: includesToday ? { $in: ['archived', 'open'] } : 'archived',
      activityDate: { $gte: range.startDate, $lt: addCalendarDays(queryEndDate, 1) }
    }).sort({ activityDate: 1 }).lean();
    const metrics = summarizeDailyRecords(records, { includeOpen: includesToday });
    const sourceVersion = records.map((record) => `${record.activityDate}:${record.sourceVersion || ''}`).join('|');
    const observation = await generateDailyTrendObservation(metrics, language, sourceVersion, mode);
    res.json({ metrics, observation, range: { ...range, queryEndDate, timezone, mode } });
  } catch (err) { next(err); }
});

router.post('/levels/:gameId/:level/observation', async (req, res, next) => {
  try {
    const level = Number(req.params.level);
    if (!Number.isInteger(level) || level < 1 || level > 5) {
      return res.status(400).json({ error: 'Choose a valid level.' });
    }
    const report = await GameLevelProgress.findOne({
      patientId: req.params.patientId,
      gameId: req.params.gameId,
      level,
      completionDate: { $ne: null }
    });
    if (!report) return res.status(404).json({ error: 'Completed level report not found.' });
    await generateLevelAIObservation(report._id, req.body?.language);
    const levelProgress = await GameLevelProgress.findById(report._id).lean();
    res.json({ levelProgress });
  } catch (err) { next(err); }
});

router.post('/generate', async (req, res, next) => {
  try {
    const insight = await generatePatientInsight(req.params.patientId, req.body || {});
    res.json({ insight });
  } catch (err) {
    next(err);
  }
});

router.get('/:insightId', async (req, res, next) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.insightId)) {
      return res.status(400).json({ error: 'Invalid insight ID.' });
    }
    const insight = await getPatientInsight(req.params.patientId, req.params.insightId);
    if (!insight) return res.status(404).json({ error: 'AI insight not found.' });
    res.json({ insight });
  } catch (err) {
    next(err);
  }
});

router.patch('/:insightId/recommendations/:recommendationId', async (req, res, next) => {
  try {
    const { insightId, recommendationId } = req.params;
    if (!mongoose.Types.ObjectId.isValid(insightId) || !mongoose.Types.ObjectId.isValid(recommendationId)) {
      return res.status(400).json({ error: 'Invalid insight or recommendation ID.' });
    }
    const result = await updateRecommendationStatus({
      patientId: req.params.patientId,
      insightId,
      recommendationId,
      status: req.body?.status
    });
    res.json({ insight: result.insight, assignedTask: result.assignedTask });
  } catch (err) {
    next(err);
  }
});

export default router;
