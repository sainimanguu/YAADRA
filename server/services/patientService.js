import mongoose from 'mongoose';
import Patient from '../models/Patient.js';
import Caregiver from '../models/Caregiver.js';
import DailyTask from '../models/DailyTask.js';
import GameProgress from '../models/GameProgress.js';
import GameSession from '../models/GameSession.js';
import GameLevelProgress from '../models/GameLevelProgress.js';
import Assessment from '../models/Assessment.js';
import { getPatientDayView } from './dailyProgressService.js';
import { COGNITIVE_GAMES, GAME_MAP } from '../constants/games.js';
import { ADAPTATION_CONFIG } from '../constants/adaptiveDifficulty.js';
import { levelProgressPercentage } from '../constants/levelProgress.js';

export function formatPatient(patientDoc, caregiverDoc = null) {
  const cg = caregiverDoc || (patientDoc.caregiverRef && patientDoc.caregiverRef.caretakerName !== undefined
    ? patientDoc.caregiverRef
    : null);

  return {
    _id: patientDoc._id.toString(),
    id: patientDoc._id.toString(),
    name: patientDoc.name,
    age: patientDoc.age ?? '',
    gender: patientDoc.gender || '',
    phone: patientDoc.phone || '',
    address: patientDoc.address || '',
    medicalNotes: patientDoc.medicalNotes || '',
    joinedDate: patientDoc.joinedDate || '',
    preferredLanguage: patientDoc.preferredLanguage || 'Assamese',
    timezone: patientDoc.timezone || process.env.APP_TIMEZONE || 'Asia/Kolkata',
    caregiverId: cg?._id ? cg._id.toString() : null,
    caretakerName: cg?.caretakerName || '',
    caregiverName: cg?.caregiverName || '',
    relationship: cg?.relationship || 'Family Caregiver',
    caretakerPhone: cg?.caretakerPhone || '',
    caregiverPhone: cg?.caregiverPhone || '',
    locationStatus: cg?.locationStatus || 'At home',
    createdAt: patientDoc.createdAt,
    updatedAt: patientDoc.updatedAt
  };
}

export async function findDuplicatePatient({ name, age, phone, caregiverName, caretakerName, excludePatientId = null }) {
  const normalizedName = (name || '').trim().toLowerCase();
  if (!normalizedName) return null;

  const query = { normalizedName };
  if (excludePatientId && mongoose.Types.ObjectId.isValid(excludePatientId)) {
    query._id = { $ne: excludePatientId };
  }

  const candidates = await Patient.find(query).populate('caregiverRef');
  if (candidates.length === 0) return null;

  const cleanPhone = (phone || '').trim();
  const cleanCaregiver = (caregiverName || '').trim().toLowerCase();
  const cleanCaretaker = (caretakerName || '').trim().toLowerCase();
  const parsedAge = age !== '' && age !== null && age !== undefined ? Number(age) : null;

  for (const candidate of candidates) {
    const cg = candidate.caregiverRef;
    const candPhone = (candidate.phone || '').trim();
    const candCaregiver = (cg?.caregiverName || '').trim().toLowerCase();
    const candCaretaker = (cg?.caretakerName || '').trim().toLowerCase();
    const candAge = candidate.age ?? null;

    if (cleanPhone && candPhone && cleanPhone === candPhone) {
      return formatPatient(candidate, cg);
    }

    const sameAge = parsedAge !== null && candAge !== null && parsedAge === candAge;
    const sameCaregiver = cleanCaregiver && candCaregiver && cleanCaregiver === candCaregiver;
    const sameCaretaker = cleanCaretaker && candCaretaker && cleanCaretaker === candCaretaker;

    if ((sameAge && (sameCaregiver || sameCaretaker)) || (sameCaregiver && sameCaretaker)) {
      return formatPatient(candidate, cg);
    }
  }

  return null;
}

export async function ensurePatientGameProgress(patientId) {
  const existing = await GameProgress.find({ patientId });
  const existingMap = new Map(existing.map((p) => [p.gameId, p]));

  const missingOps = [];
  for (const game of COGNITIVE_GAMES) {
    if (!existingMap.has(game.gameId)) {
      missingOps.push({
        patientId,
        gameId: game.gameId,
        gameName: game.gameName,
        cognitiveDomain: game.cognitiveDomain,
        currentLevel: 1,
        previousLevel: 1,
        automaticAdjustmentEnabled: true,
        successfulSessionsInRow: 0,
        challengingSessionsInRow: 0,
        totalSessions: 0,
        completedSessions: 0,
        currentLevelSessions: 0,
        latestScore: 0,
        bestScore: 0,
        averageScore: 0,
        averageResponseTime: 0,
        overallProgress: 0,
        starsEarned: 0,
        lastPlayedAt: null,
        completionStatus: 'Not Started'
      });
    }
  }

  if (missingOps.length > 0) {
    await GameProgress.insertMany(missingOps, { ordered: false }).catch(() => {});
  }

  const allProgress = await GameProgress.find({ patientId }).lean();
  const completedLevelRows = await GameLevelProgress.find({ patientId, completionDate: { $ne: null } }).select('gameId level').lean();
  const completedLevelKeys = new Set(completedLevelRows.map((row) => `${row.gameId}:${row.level}`));
  for (const item of allProgress) {
    const required = ADAPTATION_CONFIG[item.gameId]?.promoteAfter || 3;
    const successful = Math.max(0, Number(item.successfulSessionsInRow) || 0);
    const levelSessions = await GameSession.countDocuments({ patientId, gameId: item.gameId, level: item.currentLevel || 1 });
    const levelAlreadyCompleted = completedLevelKeys.has(`${item.gameId}:${item.currentLevel || 1}`);
    const activeProgress = levelProgressPercentage({ successfulSessions: successful, requiredSuccessfulSessions: required, alreadyCompleted: levelAlreadyCompleted });
    const status = levelAlreadyCompleted || (item.currentLevel === 5 && successful >= required)
      ? 'Completed'
      : levelSessions > 0 ? 'In Progress' : 'Not Started';
    if (item.overallProgress !== activeProgress || item.completionStatus !== status || item.currentLevelSessions !== levelSessions) {
      await GameProgress.updateOne({ _id: item._id }, { $set: {
        overallProgress: activeProgress,
        completionStatus: status,
        currentLevelSessions: levelSessions
      } });
      item.overallProgress = activeProgress;
      item.completionStatus = status;
      item.currentLevelSessions = levelSessions;
    }
  }
  const orderIndex = new Map(COGNITIVE_GAMES.map((g, i) => [g.gameId, i]));
  allProgress.sort((a, b) => (orderIndex.get(a.gameId) ?? 99) - (orderIndex.get(b.gameId) ?? 99));
  return allProgress;
}

export async function seedDefaultDailyTasks(patientId) {
  const existingCount = await DailyTask.countDocuments({ patientId });
  if (existingCount > 0) return;

  await DailyTask.insertMany([
    {
      patientId,
      type: 'meds',
      title: 'Medicine',
      time: '06:00 PM',
      desc: 'After evening tea • Vitamin tablet & blood pressure capsule with warm water.',
      completed: false,
      tag: 'Daily Care',
      icon: 'medication'
    },
    {
      patientId,
      type: 'water',
      title: 'Water',
      time: 'All Day',
      desc: 'Have one fresh glass. Staying hydrated keeps your mind fresh and body light.',
      completed: false,
      tag: 'Hydration',
      icon: 'water_drop'
    }
  ]);
}

export async function recalculateAssessment(patientId) {
  const progressList = await ensurePatientGameProgress(patientId);
  const sessions = await GameSession.find({ patientId }).sort({ playedAt: 1 }).lean();

  let existingAssessment = await Assessment.findOne({ patientId });
  if (!existingAssessment) {
    existingAssessment = new Assessment({ patientId });
  }

  if (sessions.length === 0) {
    existingAssessment.overallAccuracy = 0;
    existingAssessment.averageResponseTime = 0;
    existingAssessment.totalSessionsPlayed = 0;
    existingAssessment.totalSessionsCompleted = 0;
    existingAssessment.totalStars = 0;
    existingAssessment.strongestDomain = 'No sessions yet';
    existingAssessment.focusArea = 'Choose any activity';
    existingAssessment.cognitiveStatus = 'Activity summary';
    existingAssessment.improvementDelta = 0;
    existingAssessment.lastAssessedAt = null;
    await existingAssessment.save();
    return existingAssessment.toObject();
  }

  const totalSessionsPlayed = sessions.length;
  const totalSessionsCompleted = sessions.filter((s) => s.passed).length;
  const totalStars = sessions.reduce((sum, s) => sum + (s.starsEarned || 0), 0);
  const overallAccuracy = Math.round(
    sessions.reduce((sum, s) => sum + s.accuracy, 0) / totalSessionsPlayed
  );
  const averageResponseTime = Number(
    (sessions.reduce((sum, s) => sum + s.responseTime, 0) / totalSessionsPlayed).toFixed(2)
  );

  const mostPlayed = [...progressList].sort((a, b) => b.totalSessions - a.totalSessions)[0];
  const nextToExplore = [...progressList].sort((a, b) => a.totalSessions - b.totalSessions)[0];
  const strongestDomain = mostPlayed?.totalSessions ? mostPlayed.gameName : 'No sessions yet';
  const focusArea = nextToExplore?.gameName || 'Choose any activity';
  const cognitiveStatus = 'Activity summary';
  const improvementDelta = 0;

  existingAssessment.overallAccuracy = overallAccuracy;
  existingAssessment.averageResponseTime = averageResponseTime;
  existingAssessment.totalSessionsPlayed = totalSessionsPlayed;
  existingAssessment.totalSessionsCompleted = totalSessionsCompleted;
  existingAssessment.totalStars = totalStars;
  existingAssessment.strongestDomain = strongestDomain;
  existingAssessment.focusArea = focusArea;
  existingAssessment.cognitiveStatus = cognitiveStatus;
  existingAssessment.improvementDelta = improvementDelta;
  existingAssessment.lastAssessedAt = sessions[sessions.length - 1].playedAt;

  await existingAssessment.save();
  return existingAssessment.toObject();
}

export async function getFullPatientDashboard(patientId) {
  const patientDoc = await Patient.findById(patientId).populate('caregiverRef');
  if (!patientDoc) return null;

  let caregiverDoc = patientDoc.caregiverRef;
  if (!caregiverDoc) {
    caregiverDoc = await Caregiver.findOne({ patientId: patientDoc._id });
    if (caregiverDoc && !patientDoc.caregiverRef) {
      patientDoc.caregiverRef = caregiverDoc._id;
      await patientDoc.save();
    }
  }

  const [daily, gameProgress, recentSessions, assessment] = await Promise.all([
    getPatientDayView(patientId),
    ensurePatientGameProgress(patientId),
    GameSession.find({ patientId }).sort({ playedAt: -1 }).limit(50).lean(),
    recalculateAssessment(patientId)
  ]);

  return {
    patient: formatPatient(patientDoc, caregiverDoc),
    caregiver: caregiverDoc ? caregiverDoc.toObject() : null,
    dailyTasks: daily.dailyTasks,
    dailyDay: daily.dailyDay,
    gameProgress,
    recentSessions: recentSessions.map((s) => ({ ...s, id: s._id.toString() })),
    assessment
  };
}

export function validateGameId(gameId) {
  return GAME_MAP[gameId] || null;
}
