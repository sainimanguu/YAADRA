import express from 'express';
import mongoose from 'mongoose';
import Patient from '../models/Patient.js';
import DailySummary from '../models/DailySummary.js';
import GameLevelProgress from '../models/GameLevelProgress.js';
import { isValidActivityDate } from '../services/dailyProgressService.js';
import { generateDailyTrendObservation, summarizeDailyRecords } from '../services/dailyTrendService.js';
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
    const { startDate, endDate, language = 'English' } = req.body || {};
    const validDate = isValidActivityDate;
    if (!validDate(startDate) || !validDate(endDate) || startDate > endDate) {
      return res.status(400).json({ error: 'Choose a valid trend date range.' });
    }
    const rangeDays = (Date.parse(`${endDate}T00:00:00.000Z`) - Date.parse(`${startDate}T00:00:00.000Z`)) / 86_400_000;
    if (rangeDays > 36_500) return res.status(400).json({ error: 'Trend analysis date range is too large.' });
    if (!['Assamese', 'Hindi', 'English'].includes(language)) return res.status(400).json({ error: 'Choose a supported language.' });
    const records = await DailySummary.find({
      patientId: req.params.patientId,
      archiveStatus: 'archived',
      activityDate: { $gte: startDate, $lte: endDate }
    }).sort({ activityDate: 1 }).lean();
    const metrics = summarizeDailyRecords(records);
    const sourceVersion = records.map((record) => `${record.activityDate}:${record.sourceVersion || ''}`).join('|');
    const observation = await generateDailyTrendObservation(metrics, language, sourceVersion);
    res.json({ metrics, observation, range: { startDate, endDate } });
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
