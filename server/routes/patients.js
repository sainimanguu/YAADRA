import express from 'express';
import mongoose from 'mongoose';
import fs from 'node:fs/promises';
import path from 'node:path';
import { randomUUID } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import Patient from '../models/Patient.js';
import Caregiver from '../models/Caregiver.js';
import Memory from '../models/Memory.js';
import DailyTask from '../models/DailyTask.js';
import GameProgress from '../models/GameProgress.js';
import GameSession from '../models/GameSession.js';
import DailySummary from '../models/DailySummary.js';
import Assessment from '../models/Assessment.js';
import DifficultyAdjustment from '../models/DifficultyAdjustment.js';
import AuthUser from '../models/AuthUser.js';
import {
  ensurePatientGameProgress,
  findDuplicatePatient,
  formatPatient,
  getFullPatientDashboard,
  recalculateAssessment,
  seedDefaultDailyTasks,
  validateGameId
} from '../services/patientService.js';
import { ADAPTATION_CONFIG, LEVEL_NAMES, assessSession } from '../constants/adaptiveDifficulty.js';
import { ensureDailyGameProgressRow, applyDailyGameSession, setDailyGameLevel } from '../services/dailyGameProgressStore.js';
import { generateLevelAIObservation, saveLevelCompletionReport, syncPatientLevelProgress, updateCurrentLevelProgress } from '../services/levelProgressService.js';
import { getCompletedOnboardingProgress } from '../services/onboarding.js';
import {
  getPatientDayView,
  listPatientDailySummaries,
  recordDailyTaskCompletion,
  refreshOpenDayPlan,
  archivePatientDate,
  ensurePatientDay,
  getActivityDate,
  isValidActivityDate,
  resolveTimezone
} from '../services/dailyProgressService.js';

const router = express.Router();
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PRIVATE_MEMORY_DIR = path.resolve(__dirname, '../private-memory-storage');
const MAX_IMAGE_BYTES = 8 * 1024 * 1024;
const MIME_EXTENSIONS = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp' };
const MEMORY_CATEGORIES = ['Family', 'Friends', 'Places', 'Household objects', 'Personal items'];

function serializeMemory(memory, patientId) {
  const item = memory.toObject ? memory.toObject() : memory;
  return {
    id: item._id.toString(),
    patientId: item.patientId.toString(),
    title: item.title,
    description: item.description || '',
    category: item.category,
    tags: item.tags || [],
    uploadedByCaregiverId: item.uploadedByCaregiverId.toString(),
    uploadedByName: item.uploadedByName,
    useInActivities: item.useInActivities !== false,
    createdAt: item.createdAt,
    updatedAt: item.updatedAt,
    imageUrl: `/api/patients/${patientId}/memories/${item._id}/image`
  };
}

function parseImageData(imageData) {
  if (typeof imageData !== 'string') return null;
  const match = imageData.match(/^data:(image\/(?:jpeg|png|webp));base64,([A-Za-z0-9+/=]+)$/);
  if (!match) return null;
  const buffer = Buffer.from(match[2], 'base64');
  if (!buffer.length || buffer.length > MAX_IMAGE_BYTES) return null;
  return { mimeType: match[1], buffer };
}

function cleanTags(value) {
  const tags = Array.isArray(value) ? value : typeof value === 'string' ? value.split(',') : [];
  return [...new Set(tags.map((tag) => String(tag).trim()).filter(Boolean))].slice(0, 12);
}

async function storeMemoryImage(patientId, image) {
  const directory = path.join(PRIVATE_MEMORY_DIR, patientId);
  await fs.mkdir(directory, { recursive: true, mode: 0o700 });
  const ref = `${patientId}/${randomUUID()}.${MIME_EXTENSIONS[image.mimeType]}`;
  await fs.writeFile(path.join(PRIVATE_MEMORY_DIR, ref), image.buffer, { mode: 0o600, flag: 'wx' });
  return ref;
}

async function removeMemoryImage(memory) {
  if (memory?.imageStorageRef) {
    await fs.unlink(path.join(PRIVATE_MEMORY_DIR, memory.imageStorageRef)).catch(() => {});
  }
}

function validateObjectId(id, res) {
  if (!mongoose.Types.ObjectId.isValid(id)) {
    res.status(400).json({ error: 'Invalid patient ID.' });
    return false;
  }
  return true;
}

// Memory records and image bytes are always looked up through the patient scope.
router.get('/:patientId/memories', async (req, res, next) => {
  try {
    const { patientId } = req.params;
    if (!validateObjectId(patientId, res)) return;
    if (!(await Patient.exists({ _id: patientId }))) {
      return res.status(404).json({ error: 'Patient record not found.' });
    }
    const memories = await Memory.find({ patientId }).sort({ createdAt: -1 }).lean();
    res.json({ memories: memories.map((memory) => serializeMemory(memory, patientId)) });
  } catch (err) {
    next(err);
  }
});

router.post('/:patientId/memories', async (req, res, next) => {
  let storedRef;
  try {
    const { patientId } = req.params;
    if (!validateObjectId(patientId, res)) return;
    if (!(await Patient.exists({ _id: patientId }))) {
      return res.status(404).json({ error: 'Patient record not found.' });
    }

    const { title, description = '', category, imageData, useInActivities = true } = req.body;
    if (!title?.trim()) return res.status(400).json({ error: 'Memory title is required.' });
    if (title.trim().length > 100 || String(description).length > 500) {
      return res.status(400).json({ error: 'Please shorten the title or description.' });
    }
    if (!MEMORY_CATEGORIES.includes(category)) {
      return res.status(400).json({ error: 'Choose a valid memory category.' });
    }
    const patient = await Patient.findById(patientId).select('caregiverRef').lean();
    const caregiver = patient?.caregiverRef
      ? await Caregiver.findOne({ _id: patient.caregiverRef, patientId }).lean()
      : null;
    if (!caregiver) return res.status(403).json({ error: 'This caregiver is not linked to this patient.' });
    const image = parseImageData(imageData);
    if (!image) {
      return res.status(400).json({ error: 'Choose a JPG, PNG, or WebP image up to 8 MB.' });
    }

    storedRef = await storeMemoryImage(patientId, image);
    const memory = await Memory.create({
      patientId,
      imageStorageRef: storedRef,
      imageMimeType: image.mimeType,
      title: title.trim(),
      description: String(description).trim(),
      category,
      tags: cleanTags(req.body.tags),
      uploadedByCaregiverId: caregiver._id,
      uploadedByName: req.authUser?.displayName || caregiver.caregiverName,
      useInActivities: Boolean(useInActivities)
    });
    res.status(201).json({ memory: serializeMemory(memory, patientId) });
  } catch (err) {
    if (storedRef) await fs.unlink(path.join(PRIVATE_MEMORY_DIR, storedRef)).catch(() => {});
    next(err);
  }
});

router.get('/:patientId/memories/:memoryId/image', async (req, res, next) => {
  try {
    const { patientId, memoryId } = req.params;
    if (!validateObjectId(patientId, res) || !validateObjectId(memoryId, res)) return;
    const memory = await Memory.findOne({ _id: memoryId, patientId }).lean();
    if (!memory) return res.status(404).json({ error: 'Memory image not found.' });
    const imagePath = path.resolve(PRIVATE_MEMORY_DIR, memory.imageStorageRef);
    if (!imagePath.startsWith(`${path.resolve(PRIVATE_MEMORY_DIR)}${path.sep}`)) {
      return res.status(404).json({ error: 'Memory image not found.' });
    }
    res.set({
      'Cache-Control': 'private, no-store',
      'X-Content-Type-Options': 'nosniff',
      'Content-Type': memory.imageMimeType
    });
    res.sendFile(imagePath, (err) => {
      if (err && !res.headersSent) next(err);
    });
  } catch (err) {
    next(err);
  }
});

router.put('/:patientId/memories/:memoryId', async (req, res, next) => {
  let storedRef;
  try {
    const { patientId, memoryId } = req.params;
    if (!validateObjectId(patientId, res) || !validateObjectId(memoryId, res)) return;
    const memory = await Memory.findOne({ _id: memoryId, patientId });
    if (!memory) return res.status(404).json({ error: 'Memory not found.' });
    const previousImageRef = memory.imageStorageRef;

    const { title, description, category, tags, useInActivities, imageData } = req.body;
    if (title !== undefined && !String(title).trim()) {
      return res.status(400).json({ error: 'Memory title is required.' });
    }
    if (title !== undefined && String(title).trim().length > 100) {
      return res.status(400).json({ error: 'Memory title must be 100 characters or fewer.' });
    }
    if (description !== undefined && String(description).length > 500) {
      return res.status(400).json({ error: 'Description must be 500 characters or fewer.' });
    }
    if (category !== undefined && !MEMORY_CATEGORIES.includes(category)) {
      return res.status(400).json({ error: 'Choose a valid memory category.' });
    }
    if (title !== undefined) memory.title = String(title).trim();
    if (description !== undefined) memory.description = String(description).trim();
    if (category !== undefined) memory.category = category;
    if (tags !== undefined) memory.tags = cleanTags(tags);
    if (useInActivities !== undefined) memory.useInActivities = Boolean(useInActivities);
    if (imageData !== undefined && imageData !== '') {
      const image = parseImageData(imageData);
      if (!image) return res.status(400).json({ error: 'Choose a JPG, PNG, or WebP image up to 8 MB.' });
      storedRef = await storeMemoryImage(patientId, image);
      memory.imageStorageRef = storedRef;
      memory.imageMimeType = image.mimeType;
    }
    await memory.save();
    if (storedRef) {
      await removeMemoryImage({ imageStorageRef: previousImageRef });
    }
    res.json({ memory: serializeMemory(memory, patientId) });
  } catch (err) {
    if (storedRef) await fs.unlink(path.join(PRIVATE_MEMORY_DIR, storedRef)).catch(() => {});
    next(err);
  }
});

router.delete('/:patientId/memories/:memoryId', async (req, res, next) => {
  try {
    const { patientId, memoryId } = req.params;
    if (!validateObjectId(patientId, res) || !validateObjectId(memoryId, res)) return;
    const memory = await Memory.findOneAndDelete({ _id: memoryId, patientId });
    if (!memory) return res.status(404).json({ error: 'Memory not found.' });
    await removeMemoryImage(memory);
    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
});

// GET /api/patients - List all patients with their caregiver & summary stats
router.get('/', async (req, res, next) => {
  try {
    const patientFilter = req.authUser?.role === 'admin'
      ? {}
      : { _id: { $in: req.authUser?.patientIds || [] } };
    const patients = await Patient.find(patientFilter).populate('caregiverRef').sort({ updatedAt: -1 });

    const enriched = await Promise.all(
      patients.map(async (p) => {
        const [day, progress, assessment] = await Promise.all([
          getPatientDayView(p._id),
          ensurePatientGameProgress(p._id),
          Assessment.findOne({ patientId: p._id }).lean()
        ]);
        const completedTasks = day.dailyTasks.filter((t) => t.completed).length;
        const totalSessions = progress.reduce((sum, g) => sum + g.totalSessions, 0);
        const completedGames = progress.filter((g) => g.completionStatus === 'Completed').length;

        return {
          ...formatPatient(p, p.caregiverRef),
          summary: {
            totalTasks: day.dailyTasks.length,
            completedTasks,
            dailyProgressPercentage: day.dailyDay.dailyProgressPercentage,
            totalSessions,
            completedGames,
            totalStars: assessment?.totalStars || 0,
            overallAccuracy: assessment?.overallAccuracy || 0
          }
        };
      })
    );

    res.json({ patients: enriched });
  } catch (err) {
    next(err);
  }
});

// POST /api/patients - Create a new patient and linked Caregiver record
router.post('/', async (req, res, next) => {
  try {
    const {
      name,
      age,
      gender,
      phone,
      address,
      medicalNotes,
      joinedDate,
      preferredLanguage,
      caretakerName,
      caregiverName,
      relationship,
      caretakerPhone,
      caregiverPhone,
      locationStatus
    } = req.body;

    if (!name || !name.trim()) {
      return res.status(400).json({ error: 'Patient Name is required.' });
    }
    if (!caretakerName || !caretakerName.trim()) {
      return res.status(400).json({ error: 'Caretaker Name is required.' });
    }
    if (!caregiverName || !caregiverName.trim()) {
      return res.status(400).json({ error: 'Caregiver Name is required.' });
    }

    const duplicate = await findDuplicatePatient({
      name,
      age,
      phone,
      caregiverName,
      caretakerName
    });

    if (duplicate) {
      const assignedToCaller = req.authUser?.role === 'admin' || (req.authUser?.patientIds || []).some((id) => String(id) === String(duplicate._id));
      if (!assignedToCaller) {
        return res.status(409).json({ error: 'A similar patient record already exists. Please contact an administrator for access.' });
      }
      return res.status(409).json({
        error: `A patient record for "${duplicate.name}" with matching details already exists. Please select the existing record instead of creating a duplicate.`,
        existingPatient: duplicate
      });
    }

    const parsedAge = age !== '' && age !== null && age !== undefined ? Number(age) : null;

    const patient = await Patient.create({
      name: name.trim(),
      normalizedName: name.trim().toLowerCase(),
      age: Number.isNaN(parsedAge) ? null : parsedAge,
      gender: gender || '',
      phone: (phone || '').trim(),
      address: (address || '').trim(),
      medicalNotes: (medicalNotes || '').trim(),
      joinedDate:
        (joinedDate || '').trim() ||
        new Intl.DateTimeFormat('en-US', { month: 'long', year: 'numeric' }).format(new Date()),
      preferredLanguage: preferredLanguage || 'Assamese'
    });

    const caregiver = await Caregiver.create({
      patientId: patient._id,
      caretakerName: caretakerName.trim(),
      caregiverName: caregiverName.trim(),
      relationship: (relationship || '').trim() || 'Family Caregiver',
      caretakerPhone: (caretakerPhone || '').trim(),
      caregiverPhone: (caregiverPhone || '').trim(),
      locationStatus: (locationStatus || '').trim() || 'At home'
    });

    patient.caregiverRef = caregiver._id;
    await patient.save();

    if (req.authUser?.role === 'caregiver') {
      const onboardingUpdate = {
        $addToSet: { patientIds: patient._id },
        $set: {
          onboardingStatus: 'dashboard-unlocked',
          onboardingProgress: getCompletedOnboardingProgress(),
          onboardingDraft: null
        }
      };
      if (!(req.authUser.patientIds || []).length) onboardingUpdate.$currentDate = { onboardingCompletedAt: true };
      const assignment = await AuthUser.updateOne({ _id: req.authUser._id }, onboardingUpdate);
      if (!assignment.matchedCount) {
        await Promise.all([Caregiver.deleteOne({ _id: caregiver._id }), Patient.deleteOne({ _id: patient._id })]);
        return res.status(401).json({ error: 'Please sign in again to save this patient.', code: 'AUTH_REQUIRED' });
      }
    }

    await Promise.all([
      seedDefaultDailyTasks(patient._id),
      ensurePatientGameProgress(patient._id),
      recalculateAssessment(patient._id)
    ]);

    const dashboard = await getFullPatientDashboard(patient._id);
    res.status(201).json(dashboard);
  } catch (err) {
    next(err);
  }
});

// GET /api/patients/:patientId - Full dashboard payload for one patient
router.get('/:patientId/day', async (req, res, next) => {
  try {
    const { patientId } = req.params;
    if (!validateObjectId(patientId, res)) return;
    const daily = await getPatientDayView(patientId);
    res.json(daily);
  } catch (err) { next(err); }
});

router.get('/:patientId/daily-summaries', async (req, res, next) => {
  try {
    const { patientId } = req.params;
    if (!validateObjectId(patientId, res)) return;
    const { startDate, endDate } = req.query;
    if ((startDate && !isValidActivityDate(startDate)) || (endDate && !isValidActivityDate(endDate)) || (startDate && endDate && startDate > endDate)) {
      return res.status(400).json({ error: 'Choose valid daily summary dates.' });
    }
    await getPatientDayView(patientId);
    const summaries = await listPatientDailySummaries(patientId, { startDate, endDate });
    res.json({ summaries });
  } catch (err) { next(err); }
});

router.get('/:patientId', async (req, res, next) => {
  try {
    const { patientId } = req.params;
    if (!validateObjectId(patientId, res)) return;

    const dashboard = await getFullPatientDashboard(patientId);
    if (!dashboard) {
      return res.status(404).json({ error: 'Patient record not found.' });
    }
    res.json(dashboard);
  } catch (err) {
    next(err);
  }
});

// PUT /api/patients/:patientId - Update patient & caretaker/caregiver details
router.put('/:patientId', async (req, res, next) => {
  try {
    const { patientId } = req.params;
    if (!validateObjectId(patientId, res)) return;

    const patient = await Patient.findById(patientId);
    if (!patient) {
      return res.status(404).json({ error: 'Patient record not found.' });
    }

    const {
      name,
      age,
      gender,
      phone,
      address,
      medicalNotes,
      joinedDate,
      preferredLanguage,
      caretakerName,
      caregiverName,
      relationship,
      caretakerPhone,
      caregiverPhone,
      locationStatus
    } = req.body;

    if (name !== undefined && !name.trim()) {
      return res.status(400).json({ error: 'Patient Name cannot be empty.' });
    }
    if (caretakerName !== undefined && !caretakerName.trim()) {
      return res.status(400).json({ error: 'Caretaker Name cannot be empty.' });
    }
    if (caregiverName !== undefined && !caregiverName.trim()) {
      return res.status(400).json({ error: 'Caregiver Name cannot be empty.' });
    }

    const existingCaregiver = await Caregiver.findOne({ patientId: patient._id });

    const duplicate = await findDuplicatePatient({
      name: name ?? patient.name,
      age: age !== undefined ? age : patient.age,
      phone: phone !== undefined ? phone : patient.phone,
      caregiverName: caregiverName ?? existingCaregiver?.caregiverName,
      caretakerName: caretakerName ?? existingCaregiver?.caretakerName,
      excludePatientId: patientId
    });

    if (duplicate) {
      return res.status(409).json({
        error: `Another patient record for "${duplicate.name}" with matching details already exists.`,
        existingPatient: duplicate
      });
    }

    if (name !== undefined) {
      patient.name = name.trim();
      patient.normalizedName = name.trim().toLowerCase();
    }
    if (age !== undefined) {
      const parsedAge = age !== '' && age !== null ? Number(age) : null;
      patient.age = Number.isNaN(parsedAge) ? null : parsedAge;
    }
    if (gender !== undefined) patient.gender = gender;
    if (phone !== undefined) patient.phone = phone.trim();
    if (address !== undefined) patient.address = address.trim();
    if (medicalNotes !== undefined) patient.medicalNotes = medicalNotes.trim();
    if (joinedDate !== undefined) patient.joinedDate = joinedDate.trim();
    if (preferredLanguage !== undefined) patient.preferredLanguage = preferredLanguage;

    let caregiver = existingCaregiver;
    if (!caregiver) {
      caregiver = new Caregiver({
        patientId: patient._id,
        caretakerName: (caretakerName || 'Assigned Caretaker').trim(),
        caregiverName: (caregiverName || 'Assigned Caregiver').trim()
      });
    }

    if (caretakerName !== undefined) caregiver.caretakerName = caretakerName.trim();
    if (caregiverName !== undefined) caregiver.caregiverName = caregiverName.trim();
    if (relationship !== undefined) caregiver.relationship = relationship.trim() || 'Family Caregiver';
    if (caretakerPhone !== undefined) caregiver.caretakerPhone = caretakerPhone.trim();
    if (caregiverPhone !== undefined) caregiver.caregiverPhone = caregiverPhone.trim();
    if (locationStatus !== undefined) caregiver.locationStatus = locationStatus.trim() || 'At home';

    await caregiver.save();
    patient.caregiverRef = caregiver._id;
    await patient.save();

    const dashboard = await getFullPatientDashboard(patient._id);
    res.json(dashboard);
  } catch (err) {
    next(err);
  }
});

// PUT /api/patients/:patientId/assessment - Update caregiver remarks in Assessment
router.put('/:patientId/assessment', async (req, res, next) => {
  try {
    const { patientId } = req.params;
    if (!validateObjectId(patientId, res)) return;

    const { caregiverRemarks } = req.body;
    await recalculateAssessment(patientId);
    const updated = await Assessment.findOneAndUpdate(
      { patientId },
      { caregiverRemarks: (caregiverRemarks || '').trim() },
      { returnDocument: 'after' }
    ).lean();

    res.json({ assessment: updated });
  } catch (err) {
    next(err);
  }
});

// POST /api/patients/:patientId/tasks - Add a daily task
router.post('/:patientId/tasks', async (req, res, next) => {
  try {
    const { patientId } = req.params;
    if (!validateObjectId(patientId, res)) return;

    const { title, time, desc, tag, icon } = req.body;
    if (!title || !title.trim()) {
      return res.status(400).json({ error: 'Task title is required.' });
    }

    const task = await DailyTask.create({
      patientId,
      type: (tag || 'daily_care').toLowerCase().replace(/\s+/g, '_'),
      title: title.trim(),
      time: (time || '').trim() || 'All Day',
      desc: (desc || '').trim(),
      tag: tag || 'Daily Care',
      icon: (icon || '').trim() || 'task_alt',
      completed: false
    });

    const daily = await refreshOpenDayPlan(patientId);
    const { dailyTasks, dailyDay } = await getPatientDayView(patientId);
    res.status(201).json({
      task: { ...task.toObject(), id: task._id.toString() },
      dailyTasks,
      dailyDay: { ...dailyDay, id: String(daily?._id || dailyDay.id) }
    });
  } catch (err) {
    next(err);
  }
});

// PATCH /api/patients/:patientId/tasks/:taskId - Toggle or update task
router.patch('/:patientId/tasks/:taskId', async (req, res, next) => {
  try {
    const { patientId, taskId } = req.params;
    if (!validateObjectId(patientId, res) || !validateObjectId(taskId, res)) return;

    const hasCompletion = typeof req.body.completed === 'boolean';
    if (hasCompletion && req.body.completed !== true) {
      return res.status(409).json({ error: 'Completion is one-way. Use the separate caregiver undo action if needed.', code: 'COMPLETION_IS_ONE_WAY' });
    }
    const delayedOfflineCompletion = hasCompletion && req.body.offlineSync === true;
    const task = await DailyTask.findOne({ _id: taskId, patientId, ...(!delayedOfflineCompletion ? { active: { $ne: false } } : {}) });
    if (!task) {
      return res.status(404).json({ error: 'Task not found.' });
    }

    if (req.body.title !== undefined) task.title = req.body.title.trim();
    if (req.body.time !== undefined) task.time = req.body.time.trim();
    if (req.body.desc !== undefined) task.desc = req.body.desc.trim();
    if (req.body.tag !== undefined) task.tag = req.body.tag;
    if (req.body.icon !== undefined) task.icon = req.body.icon.trim();

    if (req.body.title !== undefined || req.body.time !== undefined || req.body.desc !== undefined || req.body.tag !== undefined || req.body.icon !== undefined) {
      await task.save();
      await refreshOpenDayPlan(patientId);
    }

    let daily;
    if (hasCompletion) {
      daily = await recordDailyTaskCompletion({
        patientId,
        taskId,
        completed: req.body.completed,
        activityDate: req.body.activityDate,
        completedAt: req.body.completedAt,
        operationId: req.body.operationId,
        offlineSync: req.body.offlineSync === true,
        scheduledTime: task.time
      });
    } else {
      daily = await getPatientDayView(patientId);
    }
    res.json({
      task: { ...task.toObject(), id: task._id.toString() },
      dailyTasks: daily.dailyTasks,
      dailyDay: daily.dailyDay
    });
  } catch (err) {
    next(err);
  }
});

// Explicit caregiver-only undo action. Patient authorization middleware denies POST task actions.
router.post('/:patientId/tasks/:taskId/undo-completion', async (req, res, next) => {
  try {
    const { patientId, taskId } = req.params;
    if (!validateObjectId(patientId, res) || !validateObjectId(taskId, res)) return;
    const task = await DailyTask.findOne({ _id: taskId, patientId, active: { $ne: false } });
    if (!task) return res.status(404).json({ error: 'Task not found.' });
    const daily = await recordDailyTaskCompletion({
      patientId,
      taskId,
      completed: false,
      activityDate: req.body.activityDate,
      allowUndo: true
    });
    res.json({ task: { ...task.toObject(), id: task._id.toString() }, dailyTasks: daily.dailyTasks, dailyDay: daily.dailyDay });
  } catch (err) { next(err); }
});

// DELETE /api/patients/:patientId/tasks/:taskId - Delete a task
router.delete('/:patientId/tasks/:taskId', async (req, res, next) => {
  try {
    const { patientId, taskId } = req.params;
    if (!validateObjectId(patientId, res) || !validateObjectId(taskId, res)) return;

    const task = await DailyTask.findOne({ _id: taskId, patientId, active: { $ne: false } });
    if (!task) return res.status(404).json({ error: 'Task not found.' });
    task.active = false;
    await task.save();
    await refreshOpenDayPlan(patientId);
    const { dailyTasks, dailyDay } = await getPatientDayView(patientId);
    res.json({
      dailyTasks,
      dailyDay
    });
  } catch (err) {
    next(err);
  }
});

router.get('/:patientId/journey', async (req, res, next) => {
  try {
    const { patientId } = req.params;
    if (!validateObjectId(patientId, res)) return;
    if (!(await Patient.exists({ _id: patientId }))) {
      return res.status(404).json({ error: 'Patient record not found.' });
    }
    const [gameProgress, recentSessions, adjustmentHistory] = await Promise.all([
      ensurePatientGameProgress(patientId),
      GameSession.find({ patientId }).sort({ playedAt: -1 }).limit(100).lean(),
      DifficultyAdjustment.find({ patientId }).sort({ adjustedAt: -1 }).limit(100).lean()
    ]);
    const levelProgress = await syncPatientLevelProgress(patientId, gameProgress);
    const completedLevelsByGame = new Map();
    for (const row of levelProgress) {
      if (!row.completionDate) continue;
      const completed = completedLevelsByGame.get(row.gameId) || [];
      completed.push(row.level);
      completedLevelsByGame.set(row.gameId, completed);
    }
    res.json({
      gameProgress: gameProgress.map((progress) => ({
        ...progress,
        completedLevels: completedLevelsByGame.get(progress.gameId) || [],
        levelName: LEVEL_NAMES[(progress.currentLevel || 1) - 1],
        previousLevelName: LEVEL_NAMES[(progress.previousLevel || progress.currentLevel || 1) - 1],
        adaptationConfig: ADAPTATION_CONFIG[progress.gameId]
      })),
      recentSessions,
      adjustmentHistory,
      levelProgress,
      levelNames: LEVEL_NAMES
    });
  } catch (err) {
    next(err);
  }
});

router.patch('/:patientId/games/:gameId/difficulty', async (req, res, next) => {
  try {
    const { patientId, gameId } = req.params;
    if (!validateObjectId(patientId, res)) return;
    if (!validateGameId(gameId)) return res.status(400).json({ error: 'Unsupported game.' });
    if (!(await Patient.exists({ _id: patientId }))) {
      return res.status(404).json({ error: 'Patient record not found.' });
    }
    const requestedLevel = req.body.currentLevel;
    const hasLevel = requestedLevel !== undefined;
    if (hasLevel && (!Number.isInteger(Number(requestedLevel)) || Number(requestedLevel) < 1 || Number(requestedLevel) > 5)) {
      return res.status(400).json({ error: 'Choose a difficulty from level 1 to 5.' });
    }

    await ensurePatientGameProgress(patientId);
    const activeDay = await ensurePatientDay(patientId);
    const activeDailyProgress = await ensureDailyGameProgressRow(patientId, activeDay.activityDate, gameId);
    if (activeDailyProgress.expertLevelCompleted && hasLevel && Number(requestedLevel) !== activeDailyProgress.currentLevel) {
      return res.status(409).json({ error: 'Expert Level has been completed for this game today.', code: 'EXPERT_LEVEL_COMPLETED' });
    }
    const progress = await GameProgress.findOne({ patientId, gameId });
    progress.currentLevel = activeDailyProgress.currentLevel || 1;
    progress.successfulSessionsInRow = activeDailyProgress.successfulSessionsInRow || 0;
    progress.challengingSessionsInRow = activeDailyProgress.challengingSessionsInRow || 0;
    const oldLevel = activeDailyProgress.currentLevel || 1;
    if (hasLevel && Number(requestedLevel) !== oldLevel) {
      const nextLevel = Number(requestedLevel);
      const reason = String(req.body.reason || 'Caregiver adjusted the level to suit the patient.').trim().slice(0, 500);
      await DifficultyAdjustment.create({
        patientId,
        gameId,
        previousLevel: oldLevel,
        currentLevel: nextLevel,
        reason,
        adjustmentType: 'manual',
        adjustedAt: new Date()
      });
      progress.previousLevel = oldLevel;
      progress.currentLevel = nextLevel;
      progress.successfulSessionsInRow = 0;
      progress.challengingSessionsInRow = 0;
    }
    if (req.body.automaticAdjustmentEnabled !== undefined) {
      const wasEnabled = progress.automaticAdjustmentEnabled !== false;
      const isEnabled = Boolean(req.body.automaticAdjustmentEnabled);
      if (wasEnabled !== isEnabled) {
        await DifficultyAdjustment.create({
          patientId,
          gameId,
          previousLevel: progress.currentLevel,
          currentLevel: progress.currentLevel,
          reason: isEnabled ? 'Caregiver restored automatic difficulty adjustments.' : 'Caregiver paused automatic difficulty adjustments.',
          adjustmentType: 'setting',
          adjustedAt: new Date()
        });
      }
      progress.automaticAdjustmentEnabled = isEnabled;
      progress.successfulSessionsInRow = 0;
      progress.challengingSessionsInRow = 0;
    }
    const activeLevelState = await updateCurrentLevelProgress({
      patientId,
      gameId,
      level: progress.currentLevel,
      successfulSessions: progress.successfulSessionsInRow || 0
    });
    progress.overallProgress = activeLevelState?.progressPercentage || 0;
    progress.currentLevelSessions = activeLevelState?.sessionsPlayed || 0;
    progress.completionStatus = activeLevelState?.status === 'Completed'
      ? 'Completed'
      : progress.currentLevelSessions > 0 ? 'In Progress' : 'Not Started';
    await progress.save();
    if (!activeDailyProgress.expertLevelCompleted) {
      await setDailyGameLevel({ patientId, activityDate: activeDay.activityDate, gameId, level: progress.currentLevel });
    }
    const adjustmentHistory = await DifficultyAdjustment.find({ patientId, gameId }).sort({ adjustedAt: -1 }).limit(25).lean();
    res.json({
      gameProgress: {
        ...progress.toObject(),
        levelName: LEVEL_NAMES[(progress.currentLevel || 1) - 1],
        previousLevelName: LEVEL_NAMES[(progress.previousLevel || progress.currentLevel || 1) - 1],
        adaptationConfig: ADAPTATION_CONFIG[gameId]
      },
      adjustmentHistory
    });
  } catch (err) {
    next(err);
  }
});

// POST /api/patients/:patientId/games/:gameId/sessions - Record a game session & update individual game progress
router.post('/:patientId/games/:gameId/sessions', async (req, res, next) => {
  try {
    const { patientId, gameId } = req.params;
    if (!validateObjectId(patientId, res)) return;

    const gameDef = validateGameId(gameId);
    if (!gameDef) {
      return res.status(400).json({ error: `Unsupported gameId: ${gameId}` });
    }

    const patient = await Patient.findById(patientId).select('timezone preferredLanguage').lean();
    if (!patient) {
      return res.status(404).json({ error: 'Patient record not found.' });
    }

    const timezone = resolveTimezone(patient.timezone);
    const operationId = typeof req.body.operationId === 'string' ? req.body.operationId.trim().slice(0, 160) : '';
    const playedAt = req.body.playedAt ? new Date(req.body.playedAt) : new Date();
    if (Number.isNaN(playedAt.getTime())) return res.status(400).json({ error: 'The recorded session time is invalid.' });
    const activityDate = req.body.activityDate || getActivityDate(playedAt, timezone);
    if (!isValidActivityDate(activityDate) || getActivityDate(playedAt, timezone) !== activityDate) {
      return res.status(400).json({ error: 'The activity date must match the original session time.' });
    }

    const currentDay = await ensurePatientDay(patientId);
    const offlineSync = req.body.offlineSync === true;
    const isDelayed = activityDate < currentDay.activityDate;
    if (activityDate > currentDay.activityDate || (isDelayed && !(offlineSync && operationId))) {
      return res.status(409).json({ error: 'This session belongs to a closed day and must sync with its original offline operation ID.' });
    }

    if (operationId) {
      const existingSession = await GameSession.findOne({ patientId, operationId }).lean();
      if (existingSession) {
        if (isDelayed) await archivePatientDate(patientId, activityDate, { force: true });
        await ensurePatientGameProgress(patientId);
        if (!isDelayed) {
          const existingProgress = await GameProgress.findOne({ patientId, gameId }).lean();
          await ensureDailyGameProgressRow(patientId, activityDate, gameId);
          await applyDailyGameSession({ patientId, activityDate, session: existingSession, automaticAdjustmentEnabled: existingProgress?.automaticAdjustmentEnabled !== false });
        }
        const daily = await getPatientDayView(patientId);
        const [gameProgress, gameProgressList, recentSessions, assessment, adjustmentHistory] = await Promise.all([
          GameProgress.findOne({ patientId, gameId }).lean(),
          ensurePatientGameProgress(patientId),
          GameSession.find({ patientId }).sort({ playedAt: -1 }).limit(50).lean(),
          recalculateAssessment(patientId),
          DifficultyAdjustment.find({ patientId }).sort({ adjustedAt: -1 }).limit(100).lean()
        ]);
        return res.json({
          duplicate: true,
          session: { ...existingSession, id: String(existingSession._id) },
          dailyDay: daily.dailyDay,
          gameProgress,
          gameProgressList,
          recentSessions: recentSessions.map((item) => ({ ...item, id: String(item._id) })),
          assessment,
          adjustmentHistory
        });
      }
    }

    if (isDelayed) {
      const archivedDay = await DailySummary.findOne({ patientId, activityDate }).select('archiveStatus').lean();
      if (archivedDay?.archiveStatus !== 'archived') return res.status(409).json({ error: 'The original day has not been archived yet. Retry synchronization shortly.' });
    }

    await ensurePatientGameProgress(patientId);
    const progress = await GameProgress.findOne({ patientId, gameId });

    const accuracy = Math.max(0, Math.min(100, Number(req.body.accuracy ?? 0)));
    const responseTime = Math.max(0, Number(req.body.responseTime ?? 0));
    const correctAnswers = Math.max(0, Math.floor(Number(req.body.correctAnswers ?? (accuracy >= 85 ? 1 : 0))));
    const incorrectAnswers = Math.max(0, Math.floor(Number(req.body.incorrectAnswers ?? (accuracy >= 85 ? 0 : 1))));
    const attempts = Math.max(1, Math.floor(Number(req.body.attempts ?? correctAnswers + incorrectAnswers)));
    const dailyProgressBefore = isDelayed ? null : await ensureDailyGameProgressRow(patientId, activityDate, gameId);
    if (!isDelayed && dailyProgressBefore.expertLevelCompleted) {
      return res.status(409).json({ error: 'This game’s Expert Level has been completed for today. Please play another game and return tomorrow.', code: 'EXPERT_LEVEL_COMPLETED' });
    }
    const currentLevel = isDelayed ? (progress.currentLevel || 1) : (dailyProgressBefore.currentLevel || 1);
    const requestedLevel = Number(req.body.level);
    const sessionLevel = isDelayed && Number.isInteger(requestedLevel) && requestedLevel >= 1 && requestedLevel <= 5 ? requestedLevel : currentLevel;
    if (!isDelayed) {
      progress.currentLevel = currentLevel;
      progress.successfulSessionsInRow = dailyProgressBefore.successfulSessionsInRow || 0;
      progress.challengingSessionsInRow = dailyProgressBefore.challengingSessionsInRow || 0;
    }
    const passed = accuracy >= 85;
    const starsEarned = passed ? 1 : 0;
    let nextLevel = currentLevel;
    let adjustmentReason = isDelayed
      ? 'This session was synchronized from an earlier date; the current difficulty was not changed.'
      : 'The current level is being held while more session results are collected.';
    let adjustmentType = 'none';
    if (isDelayed) {
      // Keep historical sync from changing today's difficulty or success streak.
    } else if (progress.automaticAdjustmentEnabled !== false) {
      const assessment = assessSession({ gameId, accuracy, correctAnswers, incorrectAnswers, attempts, responseTime });
      const config = ADAPTATION_CONFIG[gameId];
      if (assessment.performance === 'steady') {
        progress.successfulSessionsInRow = (progress.successfulSessionsInRow || 0) + 1;
        progress.challengingSessionsInRow = 0;
        const remaining = Math.max(0, config.promoteAfter - progress.successfulSessionsInRow);
        if (remaining === 0 && currentLevel < 5) {
          nextLevel = currentLevel + 1;
          adjustmentType = 'automatic';
          adjustmentReason = `${config.promoteAfter} consecutive steady sessions. ${assessment.reason}`;
          progress.successfulSessionsInRow = 0;
        } else if (currentLevel === 5) {
          adjustmentReason = `Already at Expert. ${assessment.reason}`;
        } else {
          adjustmentReason = `${assessment.reason} ${remaining} more steady ${remaining === 1 ? 'session' : 'sessions'} before the next level is suggested.`;
        }
      } else if (assessment.performance === 'challenging') {
        progress.challengingSessionsInRow = (progress.challengingSessionsInRow || 0) + 1;
        progress.successfulSessionsInRow = 0;
        const remaining = Math.max(0, config.lowerAfter - progress.challengingSessionsInRow);
        if (remaining === 0 && currentLevel > 1) {
          nextLevel = currentLevel - 1;
          adjustmentType = 'automatic';
          adjustmentReason = `${config.lowerAfter} consecutive challenging sessions. ${assessment.reason}`;
          progress.challengingSessionsInRow = 0;
        } else if (currentLevel === 1) {
          adjustmentReason = `Already at Beginner. The current level is kept gentle. ${assessment.reason}`;
        } else {
          adjustmentReason = `${assessment.reason} ${remaining} more challenging ${remaining === 1 ? 'session' : 'sessions'} will suggest an easier level.`;
        }
      } else {
        progress.successfulSessionsInRow = 0;
        progress.challengingSessionsInRow = 0;
        adjustmentReason = assessment.reason;
      }
    } else {
      adjustmentReason = 'Automatic adjustment is paused. The caregiver-selected level remains in place.';
    }

    const session = await GameSession.create({
      patientId,
      activityDate,
      timezone,
      ...(operationId ? { operationId } : {}),
      ...(Number.isFinite(Number(req.body.durationSeconds)) ? { durationSeconds: Math.max(0, Number(req.body.durationSeconds)) } : {}),
      gameProgressId: progress._id,
      gameId,
      gameName: gameDef.gameName,
      level: sessionLevel,
      accuracy: Math.round(accuracy),
      score: Math.round(accuracy),
      responseTime: Number(responseTime.toFixed(2)),
      correctAnswers,
      incorrectAnswers,
      attempts,
      nextLevel,
      adjustmentReason,
      adjustmentType,
      passed,
      starsEarned,
      playedAt
    });

    let dailyProgressUpdate = null;
    if (!isDelayed) {
      dailyProgressUpdate = await applyDailyGameSession({
        patientId,
        activityDate,
        session: session.toObject(),
        automaticAdjustmentEnabled: progress.automaticAdjustmentEnabled !== false
      });
      if (dailyProgressUpdate.blocked) {
        await GameSession.deleteOne({ _id: session._id, patientId });
        return res.status(409).json({ error: 'This game’s Expert Level has been completed for today. Please play another game and return tomorrow.', code: 'EXPERT_LEVEL_COMPLETED' });
      }
    }

    const prevTotal = progress.totalSessions;
    const newTotal = prevTotal + 1;
    const newCompleted = progress.completedSessions + 1;

    progress.totalSessions = newTotal;
    progress.completedSessions = newCompleted;
    if (!progress.lastPlayedAt || session.playedAt >= progress.lastPlayedAt) progress.latestScore = Math.round(accuracy);
    progress.bestScore = Math.max(progress.bestScore, Math.round(accuracy));
    progress.averageScore = Math.round(((progress.averageScore * prevTotal) + accuracy) / newTotal);
    progress.averageResponseTime = Number(
      (((progress.averageResponseTime * prevTotal) + responseTime) / newTotal).toFixed(2)
    );
    progress.starsEarned = progress.starsEarned + starsEarned;
    if (!progress.lastPlayedAt || session.playedAt >= progress.lastPlayedAt) progress.lastPlayedAt = session.playedAt;

    const requiredSuccessfulSessions = ADAPTATION_CONFIG[gameId].promoteAfter;
    const completesLevel = !isDelayed && Number.isInteger(dailyProgressUpdate?.completedLevel);
    let levelCompletion = null;
    let dailyLevelCompletion = null;
    if (completesLevel) {
      const completedLevel = dailyProgressUpdate.completedLevel;
      const savedReport = await saveLevelCompletionReport({
        patientId,
        gameId,
        level: completedLevel,
        completedAt: session.playedAt,
        completedSessionId: session._id,
        requiredSuccessfulSessions
      });
      if (savedReport.created) {
        levelCompletion = savedReport.report;
        const observationLanguage = ['Assamese', 'Hindi', 'English'].includes(req.body.language) ? req.body.language : patient.preferredLanguage;
        void generateLevelAIObservation(savedReport.report._id, observationLanguage).catch(() => {});
      } else {
        levelCompletion = savedReport.report;
      }
      dailyLevelCompletion = {
        gameId,
        level: completedLevel,
        activityDate,
        completionDate: session.playedAt,
        nextLevel: dailyProgressUpdate.progress.expertLevelCompleted ? null : dailyProgressUpdate.progress.currentLevel,
        expertLevelCompleted: Boolean(dailyProgressUpdate.progress.expertLevelCompleted),
        reportId: savedReport.report?._id ? String(savedReport.report._id) : null
      };
    }

    if (!isDelayed) {
      const dailyAfter = dailyProgressUpdate.progress;
      if (dailyAfter.currentLevel !== currentLevel) progress.previousLevel = currentLevel;
      progress.currentLevel = dailyAfter.currentLevel;
      progress.successfulSessionsInRow = dailyAfter.successfulSessionsInRow || 0;
      progress.challengingSessionsInRow = dailyAfter.challengingSessionsInRow || 0;
      const activeLevel = dailyAfter.levelHistory?.find((item) => Number(item.level) === dailyAfter.currentLevel);
      progress.currentLevelSessions = activeLevel?.completedSessions || 0;
      progress.overallProgress = dailyAfter.progressPercentage || 0;
      progress.completionStatus = dailyAfter.expertLevelCompleted
        ? 'Completed'
        : dailyAfter.completedSessions > 0 ? 'In Progress' : 'Not Started';
    }

    await progress.save();
    if (!isDelayed) {
      await updateCurrentLevelProgress({
        patientId,
        gameId,
        level: progress.currentLevel,
        successfulSessions: progress.successfulSessionsInRow || 0,
        isComplete: progress.currentLevel === 5 && (progress.successfulSessionsInRow || 0) >= requiredSuccessfulSessions
      });
    }

    if (adjustmentType === 'automatic') {
      await DifficultyAdjustment.create({
        patientId,
        gameId,
        previousLevel: currentLevel,
        currentLevel: nextLevel,
        reason: adjustmentReason,
        adjustmentType,
        adjustedAt: session.playedAt
      });
    }

    if (isDelayed) await archivePatientDate(patientId, activityDate, { force: true });

    const [allGameProgress, recentSessions, assessment, adjustmentHistory] = await Promise.all([
      ensurePatientGameProgress(patientId),
      GameSession.find({ patientId }).sort({ playedAt: -1 }).limit(50).lean(),
      recalculateAssessment(patientId),
      DifficultyAdjustment.find({ patientId }).sort({ adjustedAt: -1 }).limit(100).lean()
    ]);
    const levelProgress = levelCompletion ? await syncPatientLevelProgress(patientId, allGameProgress) : undefined;
    const daily = await getPatientDayView(patientId);

    res.status(201).json({
      session: { ...session.toObject(), id: session._id.toString() },
      levelCompletion,
      dailyLevelCompletion,
      ...(levelProgress ? { levelProgress } : {}),
      dailyDay: daily.dailyDay,
      gameProgress: progress.toObject(),
      gameProgressList: allGameProgress,
      recentSessions: recentSessions.map((s) => ({ ...s, id: s._id.toString() })),
      assessment,
      adjustmentHistory
    });
  } catch (err) {
    next(err);
  }
});

export default router;
