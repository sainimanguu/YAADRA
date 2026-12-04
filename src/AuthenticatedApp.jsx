import React, { useState, useCallback, useEffect, useMemo, useRef } from 'react';
import Header from './components/Header';
import MorningGreetingCard from './components/MorningGreetingCard';
import MemoryActivityCard from './components/MemoryActivityCard';
import RoutineCards from './components/RoutineCards';
import CaregiverSupportCard from './components/CaregiverSupportCard';
import VoiceCompanionStrip from './components/VoiceCompanionStrip';
import SpeechStatusControls from './components/SpeechStatusControls';
import BottomNavigation from './components/BottomNavigation';
import GameSelectionModal from './components/games/GameSelectionModal';
import PersonalMemoryGame, { PERSONAL_MEMORY_GAMES } from './components/games/PersonalMemoryGame';
import BasketGame from './components/games/BasketGame';
import SequenceGame from './components/games/SequenceGame';
import MissingGame from './components/games/MissingGame';
import RecognitionGame from './components/games/RecognitionGame';
import DifferenceGame from './components/games/DifferenceGame';
import CaregiverCallModal from './components/CaregiverCallModal';
import MyDayView from './components/MyDayView';
import ProfileView from './components/ProfileView';
import HelpView from './components/HelpView';
import MemoryVault from './components/MemoryVault';
import AdaptiveJourneyView from './components/AdaptiveJourneyView';
import AIInsightsView from './components/AIInsightsView';
import PatientDetailsGate from './components/PatientDetailsGate';
import GameProgressColumns from './components/GameProgressColumns';
import DashboardSummaryPanel from './components/DashboardSummaryPanel';
import { formatTranslation, getTranslations, SUPPORTED_LANGUAGES } from './data/translations';
import { getTimeGreetingKey } from './utils/timeGreeting';
import { advanceDailyGameProgress, resetDailyGameProgress } from '../shared/dailyGameProgress.js';
import useSpeechAssistant, { SPEECH_LOCALES } from './hooks/useSpeechAssistant';
import { api } from './api/client';
import { archiveLocalDay, createOperationId, getLocalDaySnapshot, queueOfflineOperation, saveLocalDaySnapshot, syncOfflineDailyOperations } from './services/offlineDailyStore';
import useDailyActivityReminders from './hooks/useDailyActivityReminders';
import { getScheduledActivityStatus } from '../shared/activitySchedule.js';

const ACTIVE_PATIENT_KEY = 'yaadra_active_patient_id';
const ACTIVE_TAB_KEY = 'yaadra_active_tab';
const ACTIVE_LANGUAGE_KEY = 'yaadra_language';

const getLocaleForLanguage = (language) => {
  if (language === 'Assamese') return 'as-IN';
  if (language === 'Hindi') return 'hi-IN';
  return 'en-IN';
};

const formatCurrentDate = (language, date = new Date()) => {
  const locale = getLocaleForLanguage(language);
  return new Intl.DateTimeFormat(locale, {
    weekday: 'long',
    day: 'numeric',
    month: 'long'
  }).format(date);
};

const formatCurrentDay = (language, date = new Date()) => {
  const locale = getLocaleForLanguage(language);
  return new Intl.DateTimeFormat(locale, {
    weekday: 'long'
  }).format(date);
};

const buildMorningDescription = (language, dateText) => {
  if (language === 'Assamese') {
    return `আপোনাৰ শান্ত পৰিকল্পনা ${dateText}ৰ বাবে সাজি দিয়া হৈছে।`;
  }

  if (language === 'Hindi') {
    return `आपकी शांत योजना ${dateText} के लिए तैयार है।`;
  }

  return `Here is your gentle plan for ${dateText}.`;
};

const DEFAULT_LEVELS = {
  basket: 1,
  sequence: 1,
  missing: 1,
  recognition: 1,
  difference: 1
};

function activityDateInTimezone(date, timezone) {
  const parts = new Intl.DateTimeFormat('en-CA', { timeZone: timezone || 'Asia/Kolkata', year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(date);
  const values = Object.fromEntries(parts.map(({ type, value }) => [type, value]));
  return `${values.year}-${values.month}-${values.day}`;
}

function shiftDate(date, amount) {
  const [year, month, day] = date.split('-').map(Number);
  return new Date(Date.UTC(year, month - 1, day + amount)).toISOString().slice(0, 10);
}

function AuthenticatedApp({ authSession, onLogout }) {
  const isPatientAccount = authSession.user.role === 'patient';
  const isCaregiverAccount = authSession.user.role === 'caregiver';
  const [language, setLanguageState] = useState(() => {
    const saved = localStorage.getItem(ACTIVE_LANGUAGE_KEY);
    return SUPPORTED_LANGUAGES.includes(saved) ? saved : 'Assamese';
  });
  const [lastSpokenMessage, setLastSpokenMessage] = useState('');
  const hasSavedLanguage = useRef(Boolean(localStorage.getItem(ACTIVE_LANGUAGE_KEY)));
  const localeMessages = useMemo(() => {
    const locale = getTranslations(language);
    return {
      unsupported: locale.speechNotAvailable,
      noVoice: locale.commonVoiceMissing,
      permission: locale.commonSpeechPermission,
      failed: locale.speechError,
      starting: locale.speechStarting,
      speaking: locale.commonSpeaking,
      paused: locale.commonSpeechPaused
    };
  }, [language]);
  const speech = useSpeechAssistant(language, localeMessages);
  const { speak: speakText, stopSpeaking, pauseSpeaking, resumeSpeaking } = speech;
  const setLanguage = useCallback((nextLanguage) => {
    if (!SUPPORTED_LANGUAGES.includes(nextLanguage)) return;
    stopSpeaking();
    setLastSpokenMessage('');
    hasSavedLanguage.current = true;
    localStorage.setItem(ACTIVE_LANGUAGE_KEY, nextLanguage);
    setLanguageState(nextLanguage);
  }, [stopSpeaking]);
  const [activeTab, setActiveTabState] = useState(
    () => isPatientAccount ? 'home' : sessionStorage.getItem(ACTIVE_TAB_KEY) || 'home'
  );
  const [activePatientId, setActivePatientId] = useState(
    () => {
      if (isPatientAccount) return authSession.user.patientIds?.length === 1 ? authSession.user.patientIds[0] : null;
      const saved = sessionStorage.getItem(ACTIVE_PATIENT_KEY);
      if (!isCaregiverAccount) return null;
      if (authSession.user.patientIds?.includes(saved)) return saved;
      return authSession.user.patientIds?.length === 1 ? authSession.user.patientIds[0] : null;
    }
  );
  const activePatientRef = useRef(activePatientId);
  activePatientRef.current = activePatientId;
  const [loadingDashboard, setLoadingDashboard] = useState(
    () => isPatientAccount ? authSession.user.patientIds?.length === 1 : Boolean(isCaregiverAccount && authSession.user.patientIds?.includes(sessionStorage.getItem(ACTIVE_PATIENT_KEY)))
  );
  const [dashboardError, setDashboardError] = useState('');

  const [patientProfile, setPatientProfile] = useState(null);
  const [dailyTasks, setDailyTasks] = useState([]);
  const [dailyDay, setDailyDay] = useState(null);
  const [dailyActionError, setDailyActionError] = useState('');
  const [dailySyncPending, setDailySyncPending] = useState(false);
  const [pendingActivityIds, setPendingActivityIds] = useState([]);
  const taskActionsInFlight = useRef(new Set());
  const boundaryInProgress = useRef(false);
  const syncInProgress = useRef(false);
  const { now: activityNow, reminders: activityReminders, dismissReminder } = useDailyActivityReminders({
    patientId: activePatientId,
    activityDate: dailyDay?.activityDate,
    timezone: dailyDay?.timezone || patientProfile?.timezone || 'Asia/Kolkata',
    tasks: dailyTasks
  });
  const [gameProgressList, setGameProgressList] = useState([]);
  const [levelProgress, setLevelProgress] = useState([]);
  const [recentSessions, setRecentSessions] = useState([]);
  const [assessment, setAssessment] = useState(null);
  const [memories, setMemories] = useState([]);
  const [memoryLoadError, setMemoryLoadError] = useState('');
  const [adjustmentHistory, setAdjustmentHistory] = useState([]);
  const [savingGameId, setSavingGameId] = useState('');
  const [journeyError, setJourneyError] = useState('');

  const [currentDate, setCurrentDate] = useState(new Date());
  const [activeGameModal, setActiveGameModal] = useState(null);
  const [levelCompletionNotice, setLevelCompletionNotice] = useState(null);
  const [expertCompletionNotice, setExpertCompletionNotice] = useState(null);
  const [gameRunKey, setGameRunKey] = useState(0);
  const [isCaregiverCallOpen, setIsCaregiverCallOpen] = useState(false);
  const [callTargetName, setCallTargetName] = useState('');

  const setActiveTab = useCallback((tab) => {
    if (isPatientAccount && !['home', 'my-day', 'help'].includes(tab)) return;
    stopSpeaking();
    setActiveTabState(tab);
    sessionStorage.setItem(ACTIVE_TAB_KEY, tab);
  }, [stopSpeaking, isPatientAccount]);

  const openGame = (gameId) => {
    if (dailyDay?.dailyGameProgress?.find((game) => game.gameId === gameId)?.expertLevelCompleted) return;
    stopSpeaking();
    setGameRunKey((key) => key + 1);
    setActiveGameModal(gameId);
  };

  useEffect(() => {
    stopSpeaking();
  }, [activeTab, activeGameModal, activePatientId, stopSpeaking]);

  const applyDashboardPayload = useCallback((payload) => {
    if (!activePatientRef.current || String(payload.patient?.id || '') !== String(activePatientRef.current)) return;
    setPatientProfile(payload.patient);
    setDailyTasks(payload.dailyTasks || []);
    setDailyDay(payload.dailyDay || null);
    setDailyActionError('');
    setGameProgressList(payload.gameProgress || []);
    setLevelProgress([]);
    setRecentSessions(payload.recentSessions || []);
    setAssessment(payload.assessment || null);
    if (payload.patient?.preferredLanguage && !hasSavedLanguage.current) {
      setLanguage(payload.patient.preferredLanguage);
    }
    if (payload.patient?.id) {
      sessionStorage.setItem(ACTIVE_PATIENT_KEY, payload.patient.id);
      setActivePatientId(payload.patient.id);
    }
  }, [setLanguage]);

  useEffect(() => {
    if (!activePatientId || !dailyDay?.activityDate) return;
    saveLocalDaySnapshot(activePatientId, dailyDay, dailyTasks).catch(() => setDailyActionError('offlineStorageError'));
  }, [activePatientId, dailyDay, dailyTasks]);

  const closeAndStartCurrentDay = useCallback(async ({ dailyTasksOverride } = {}) => {
    if (!activePatientId || !dailyDay?.activityDate || boundaryInProgress.current) return;
    const patientIdAtStart = activePatientId;
    const tasksAtClose = dailyTasksOverride || dailyTasks;
    const timezone = dailyDay.timezone || patientProfile?.timezone || 'Asia/Kolkata';
    const today = activityDateInTimezone(new Date(), timezone);
    if (today <= dailyDay.activityDate) return;
    boundaryInProgress.current = true;
    setDailyActionError('');
    try {
      if (navigator.onLine) {
        try {
          const payload = await api.getPatientDay(activePatientId);
          if (activePatientRef.current !== patientIdAtStart) return;
          setDailyDay(payload.dailyDay);
          setDailyTasks(payload.dailyTasks || []);
          setCurrentDate(new Date());
          return payload;
        } catch (error) {
          if (error?.status && error.status < 500) throw error;
        }
      }
      let dateToArchive = dailyDay.activityDate;
      let tasksForDate = tasksAtClose;
      while (dateToArchive < today) {
        if (activePatientRef.current !== patientIdAtStart) return;
        const localSnapshot = dateToArchive === dailyDay.activityDate
          ? null
          : await getLocalDaySnapshot(patientIdAtStart, dateToArchive);
        const hasCapturedPlan = dateToArchive === dailyDay.activityDate || Boolean(localSnapshot);
        if (localSnapshot) tasksForDate = localSnapshot.plannedActivities.map((task) => ({ ...task, id: task.taskId, desc: task.description }));
        if (!hasCapturedPlan) tasksForDate = [];
        const dayRecord = {
          ...dailyDay,
          activityDate: dateToArchive,
          timezone,
          archiveStatus: 'open',
          dailyGameProgress: dateToArchive === dailyDay.activityDate ? dailyDay.dailyGameProgress : (localSnapshot?.dailyGameProgress || [])
        };
        await archiveLocalDay({ patientId: patientIdAtStart, dailyDay: dayRecord, dailyTasks: tasksForDate, sessions: recentSessions, planCaptured: hasCapturedPlan });
        dateToArchive = shiftDate(dateToArchive, 1);
        tasksForDate = [];
      }
      const newDailyTasks = tasksAtClose.map((task) => ({ ...task, completed: false, completedAt: null }));
      const newDailyGameProgress = resetDailyGameProgress(dailyDay.dailyGameProgress || gameProgressList);
      if (activePatientRef.current !== patientIdAtStart) return;
      setDailyTasks(newDailyTasks);
      setDailyDay({ ...dailyDay, activityDate: today, timezone, archiveStatus: 'open', completedActivities: 0, plannedActivities: newDailyTasks.length, dailyProgressPercentage: newDailyTasks.length ? 0 : null, gamesPlayed: 0, completedGameSessions: 0, totalActivityDurationSeconds: null, dailyGameProgress: newDailyGameProgress });
      setCurrentDate(new Date());
      setDailySyncPending(true);
      return { dailyDay: { ...dailyDay, activityDate: today, timezone, archiveStatus: 'open', completedActivities: 0, plannedActivities: newDailyTasks.length, dailyProgressPercentage: newDailyTasks.length ? 0 : null, gamesPlayed: 0, completedGameSessions: 0, totalActivityDurationSeconds: null, dailyGameProgress: newDailyGameProgress }, dailyTasks: newDailyTasks };
    } catch {
      setDailyActionError('offlineArchiveError');
    } finally {
      boundaryInProgress.current = false;
    }
  }, [activePatientId, dailyDay, dailyTasks, gameProgressList, patientProfile?.timezone, recentSessions]);

  useEffect(() => {
    if (!activePatientId || !dailyDay?.activityDate) return undefined;
    const checkDate = () => { void closeAndStartCurrentDay(); };
    const timer = window.setInterval(checkDate, 30_000);
    document.addEventListener('visibilitychange', checkDate);
    checkDate();
    return () => {
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', checkDate);
    };
  }, [activePatientId, dailyDay?.activityDate, closeAndStartCurrentDay]);

  useEffect(() => {
    if (!activePatientId) return undefined;
    let retryTimer;
    const syncWhenOnline = async () => {
      if (!navigator.onLine || syncInProgress.current) return;
      syncInProgress.current = true;
      try {
        let result = await syncOfflineDailyOperations(activePatientId, api);
        if (activePatientRef.current !== activePatientId) return;
        if (result.pending > 0) {
          await api.getPatientDay(activePatientId);
          if (activePatientRef.current !== activePatientId) return;
          result = await syncOfflineDailyOperations(activePatientId, api);
          if (activePatientRef.current !== activePatientId) return;
        }
        setDailySyncPending(result.pending > 0);
        if (result.synced > 0 || result.pending > 0) {
          const payload = await api.getPatientDashboard(activePatientId);
          if (activePatientRef.current !== activePatientId) return;
          applyDashboardPayload(payload);
        }
        if (result.error || result.pending > 0) setDailyActionError('offlineSyncError');
        if (result.pending > 0) retryTimer = window.setTimeout(syncWhenOnline, 60_000);
      } catch {
        if (activePatientRef.current !== activePatientId) return;
        setDailySyncPending(true);
        retryTimer = window.setTimeout(syncWhenOnline, 60_000);
      } finally {
        syncInProgress.current = false;
      }
    };
    window.addEventListener('online', syncWhenOnline);
    const interval = window.setInterval(syncWhenOnline, 60_000);
    void syncWhenOnline();
    return () => {
      window.removeEventListener('online', syncWhenOnline);
      window.clearTimeout(retryTimer);
      window.clearInterval(interval);
    };
  }, [activePatientId, applyDashboardPayload]);

  useEffect(() => {
    if (!activePatientId) {
      setLoadingDashboard(false);
      return;
    }

    let cancelled = false;
    setLoadingDashboard(true);
    setDashboardError('');

    api
      .getPatientDashboard(activePatientId)
      .then((payload) => {
        if (!cancelled) {
          applyDashboardPayload(payload);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setDashboardError('loadPatientError');
          sessionStorage.removeItem(ACTIVE_PATIENT_KEY);
          setActivePatientId(null);
          setPatientProfile(null);
        }
      })
      .finally(() => {
        if (!cancelled) setLoadingDashboard(false);
      });

    return () => {
      cancelled = true;
    };
  }, [activePatientId, applyDashboardPayload]);

  useEffect(() => {
    if (!activePatientId) {
      setMemories([]);
      setMemoryLoadError('');
      return;
    }
    let cancelled = false;
    api.getPatientMemories(activePatientId)
      .then(({ memories: patientMemories = [] }) => {
        if (!cancelled) {
          setMemories(patientMemories);
          setMemoryLoadError('');
        }
      })
      .catch(() => {
        if (!cancelled) setMemoryLoadError('memoryLoadError');
      });
    return () => { cancelled = true; };
  }, [activePatientId]);

  useEffect(() => {
    if (!activePatientId) {
      setAdjustmentHistory([]);
      return;
    }
    let cancelled = false;
    api.getPatientJourney(activePatientId)
      .then((journey) => {
        if (cancelled) return;
        setGameProgressList(journey.gameProgress || []);
        setLevelProgress(journey.levelProgress || []);
        setRecentSessions(journey.recentSessions || []);
        setAdjustmentHistory(journey.adjustmentHistory || []);
        setJourneyError('');
      })
      .catch(() => {
        if (!cancelled) setJourneyError('journeyLoadError');
      });
    return () => { cancelled = true; };
  }, [activePatientId]);

  useEffect(() => {
    const refresh = () => setCurrentDate(new Date());
    const intervalId = setInterval(refresh, 30000);
    window.addEventListener('focus', refresh);
    document.addEventListener('visibilitychange', refresh);
    return () => {
      clearInterval(intervalId);
      window.removeEventListener('focus', refresh);
      document.removeEventListener('visibilitychange', refresh);
    };
  }, []);

  const localizedDate = useMemo(
    () => formatCurrentDate(language, currentDate),
    [language, currentDate]
  );

  const localizedDay = useMemo(
    () => formatCurrentDay(language, currentDate),
    [language, currentDate]
  );
  const greetingKey = getTimeGreetingKey(currentDate, patientProfile?.timezone || 'Asia/Kolkata');

  const t = useMemo(
    () => ({
      ...getTranslations(language),
      dateText: localizedDate,
      morningDesc: buildMorningDescription(language, localizedDate)
    }),
    [language, localizedDate]
  );

  const levelsByGame = useMemo(() => {
    const map = { ...DEFAULT_LEVELS };
    for (const item of dailyDay?.dailyGameProgress || []) {
      map[item.gameId] = item.currentLevel || 1;
    }
    return map;
  }, [dailyDay?.dailyGameProgress]);

  const gameProgressForToday = useMemo(() => gameProgressList.map((game) => {
    const daily = dailyDay?.dailyGameProgress?.find((item) => item.gameId === game.gameId);
    if (!daily) return { ...game, currentLevel: 1, overallProgress: 0, currentLevelSessions: 0, successfulSessionsInRow: 0, challengingSessionsInRow: 0, completionStatus: 'Not Started' };
    const level = daily.levelHistory?.find((item) => Number(item.level) === Number(daily.currentLevel));
    return {
      ...game,
      currentLevel: daily.currentLevel,
      previousLevel: daily.currentLevel,
      overallProgress: daily.progressPercentage || 0,
      currentLevelSessions: level?.completedSessions || 0,
      successfulSessionsInRow: daily.successfulSessionsInRow || 0,
      challengingSessionsInRow: daily.challengingSessionsInRow || 0,
      completionStatus: daily.expertLevelCompleted ? 'Completed' : daily.completedSessions ? 'In Progress' : 'Not Started',
      dailyExpertLevelCompleted: daily.expertLevelCompleted
    };
  }), [gameProgressList, dailyDay?.dailyGameProgress]);

  const gameStats = useMemo(
    () => ({
      totalStars: assessment?.totalStars || 0,
      history: recentSessions.map((s) => ({
        game: s.gameId,
        gameName: s.gameName,
        accuracy: s.accuracy,
        time: s.responseTime,
        level: s.level,
        date: new Date(s.playedAt).toLocaleTimeString(getLocaleForLanguage(language))
      })),
      levels: levelsByGame
    }),
    [assessment, recentSessions, levelsByGame, language]
  );

  useEffect(() => {
    document.documentElement.lang = SPEECH_LOCALES[language] || 'en-IN';
    document.documentElement.dir = 'ltr';
  }, [language]);

  const playAudioPrompt = useCallback((text) => {
    setLastSpokenMessage(text);
    return speakText(text);
  }, [speakText]);

  const handleCallCaregiver = (name) => {
    setCallTargetName(name || patientProfile?.caregiverName || 'Caregiver');
    setIsCaregiverCallOpen(true);
  };

  const handleSelectPatientDashboard = (dashboardPayload) => {
    activePatientRef.current = String(dashboardPayload.patient?.id || '');
    setActivePatientId(activePatientRef.current || null);
    applyDashboardPayload(dashboardPayload);
    setActiveTab('home');
  };

  const handleSwitchPatient = () => {
    stopSpeaking();
    activePatientRef.current = null;
    taskActionsInFlight.current.clear();
    setPendingActivityIds([]);
    sessionStorage.removeItem(ACTIVE_PATIENT_KEY);
    sessionStorage.removeItem(ACTIVE_TAB_KEY);
    setActivePatientId(null);
    setPatientProfile(null);
    setDailyTasks([]);
    setDailyDay(null);
    setDailyActionError('');
    setDailySyncPending(false);
    setGameProgressList([]);
    setLevelProgress([]);
    setRecentSessions([]);
    setAssessment(null);
    setMemories([]);
    setMemoryLoadError('');
    setAdjustmentHistory([]);
    setLevelCompletionNotice(null);
    setActiveTabState('home');
  };

  const handleUpdatePatient = async (updatedFields) => {
    if (!activePatientId) return;
    const payload = await api.updatePatient(activePatientId, updatedFields);
    applyDashboardPayload(payload);
  };

  const handleToggleTask = async (task, nextCompleted = true) => {
    const patientIdAtStart = activePatientId;
    const taskId = String(task.id || task._id || '');
    if (!patientIdAtStart || !taskId || nextCompleted !== true || task.completed) return false;
    if (taskActionsInFlight.current.has(taskId)) return false;
    const timezone = dailyDay?.timezone || patientProfile?.timezone || 'Asia/Kolkata';
    const currentStatus = getScheduledActivityStatus({ task, now: new Date(), timezone, activityDate: dailyDay?.activityDate });
    if (currentStatus === 'upcoming') {
      setDailyActionError('scheduledActivityNotDue');
      return false;
    }

    taskActionsInFlight.current.add(taskId);
    setPendingActivityIds((ids) => [...new Set([...ids, taskId])]);
    setDailyActionError('');
    try {
      const currentActivityDate = activityDateInTimezone(new Date(), timezone);
      if (dailyDay?.activityDate && currentActivityDate !== dailyDay.activityDate) {
        const newDay = await closeAndStartCurrentDay();
        if (newDay && activePatientRef.current === patientIdAtStart) setDailyActionError('newDayStarted');
        return false;
      }
      const operationId = createOperationId();
      const completionAt = new Date().toISOString();
      const payload = { completed: true, activityDate: dailyDay?.activityDate, completedAt: completionAt, operationId };
      try {
        const res = await api.updateTask(patientIdAtStart, taskId, payload);
        if (activePatientRef.current !== patientIdAtStart) return false;
        setDailyTasks(res.dailyTasks || []);
        setDailyDay(res.dailyDay || dailyDay);
        return true;
      } catch (error) {
        if (activePatientRef.current !== patientIdAtStart) return false;
        const crossedMidnight = activityDateInTimezone(new Date(), timezone) > payload.activityDate;
        let queueLocally = !error?.status;
        if (error?.code === 'ACTIVITY_NOT_DUE') {
          setDailyActionError('scheduledActivityNotDue');
          return false;
        }
        if (error?.status === 409 && crossedMidnight) {
          try {
            await api.updateTask(patientIdAtStart, taskId, { ...payload, offlineSync: true });
            const refreshed = await api.getPatientDashboard(patientIdAtStart);
            if (activePatientRef.current === patientIdAtStart) {
              applyDashboardPayload(refreshed);
              setDailyActionError('newDayStarted');
            }
            return true;
          } catch (retryError) {
            if (activePatientRef.current !== patientIdAtStart) return false;
            if (retryError?.code === 'ACTIVITY_NOT_DUE') {
              setDailyActionError('scheduledActivityNotDue');
              return false;
            }
            if (retryError?.status && retryError.status !== 409) {
              setDailyActionError('activitySaveError');
              return false;
            }
            queueLocally = true;
          }
        }
        if (error?.status && !queueLocally) {
          setDailyActionError('activitySaveError');
          return false;
        }
        try {
          await queueOfflineOperation({ patientId: patientIdAtStart, kind: 'activity', operationId, activityDate: dailyDay.activityDate, taskId, payload: { ...payload, offlineSync: true } });
        } catch {
          setDailyActionError('offlineStorageError');
          return false;
        }
        if (activePatientRef.current !== patientIdAtStart) return false;
        const updated = dailyTasks.map((item) => String(item.id || item._id) === taskId ? { ...item, completed: true, completedAt: completionAt } : item);
        if (crossedMidnight) {
          await closeAndStartCurrentDay({ dailyTasksOverride: updated });
          setDailySyncPending(true);
          return true;
        }
        const completed = updated.filter((item) => item.completed).length;
        setDailyTasks(updated);
        setDailyDay((day) => ({ ...day, completedActivities: completed, dailyProgressPercentage: updated.length ? Math.round(completed / updated.length * 100) : null }));
        setDailySyncPending(true);
        return true;
      }
    } finally {
      taskActionsInFlight.current.delete(taskId);
      setPendingActivityIds((ids) => ids.filter((id) => id !== taskId));
    }
  };

  const handleUndoTask = async (task) => {
    if (isPatientAccount || !activePatientId || !task.completed) return false;
    if (!window.confirm(t.confirmUndoCompletion)) return false;
    const taskId = String(task.id || task._id || '');
    if (!taskId || taskActionsInFlight.current.has(taskId)) return false;
    const patientIdAtStart = activePatientId;
    taskActionsInFlight.current.add(taskId);
    setPendingActivityIds((ids) => [...new Set([...ids, taskId])]);
    setDailyActionError('');
    try {
      const result = await api.undoTaskCompletion(patientIdAtStart, taskId, dailyDay?.activityDate);
      if (activePatientRef.current !== patientIdAtStart) return false;
      setDailyTasks(result.dailyTasks || []);
      setDailyDay(result.dailyDay || dailyDay);
      return true;
    } catch {
      if (activePatientRef.current !== patientIdAtStart) return false;
      setDailyActionError('activitySaveError');
      return false;
    } finally {
      taskActionsInFlight.current.delete(taskId);
      setPendingActivityIds((ids) => ids.filter((id) => id !== taskId));
    }
  };

  const handleAddTask = async (taskData) => {
    if (!activePatientId) return;
    const res = await api.addTask(activePatientId, taskData);
    setDailyTasks(res.dailyTasks || []);
    setDailyDay(res.dailyDay || dailyDay);
  };

  const handleDeleteTask = async (taskId) => {
    if (!activePatientId) return;
    const res = await api.deleteTask(activePatientId, taskId);
    setDailyTasks(res.dailyTasks || []);
    setDailyDay(res.dailyDay || dailyDay);
  };

  const handleSaveRemarks = async (remarks) => {
    if (!activePatientId) return;
    const res = await api.updateAssessmentRemarks(activePatientId, remarks);
    setAssessment(res.assessment);
  };

  const recordGameResult = async (gameId, accuracy, responseTime, performance = {}) => {
    if (!activePatientId) return;
    const operationId = createOperationId();
    const playedAt = new Date().toISOString();
    const activityDate = activityDateInTimezone(new Date(playedAt), dailyDay?.timezone || patientProfile?.timezone);
    const payload = { accuracy, responseTime, ...performance, level: levelsByGame[gameId] || 1, playedAt, activityDate, operationId, language };
    try {
      const res = await api.recordGameSession(activePatientId, gameId, payload);
      if (activePatientRef.current !== activePatientId) return;
      if (res.dailyLevelCompletion?.expertLevelCompleted) {
        setExpertCompletionNotice(res.dailyLevelCompletion);
      } else if (res.dailyLevelCompletion) {
        setLevelCompletionNotice({ ...(res.levelCompletion || {}), ...res.dailyLevelCompletion });
      } else if (res.levelCompletion?.completionDate) {
        setLevelCompletionNotice({ ...res.levelCompletion, nextLevel: res.levelCompletion.level < 5 ? res.session?.nextLevel : null });
      }
      setGameProgressList(res.gameProgressList || []);
      if (res.levelProgress) setLevelProgress(res.levelProgress);
      setRecentSessions(res.recentSessions || []);
      setAssessment(res.assessment || null);
      setAdjustmentHistory(res.adjustmentHistory || []);
      if (res.dailyDay) setDailyDay(res.dailyDay);
    } catch (err) {
      if (activePatientRef.current !== activePatientId) return;
      if (err?.status) {
        console.error('Failed to persist game session:', err);
        return;
      }
      try {
        await queueOfflineOperation({ patientId: activePatientId, kind: 'session', operationId, activityDate, payload: { ...payload, offlineSync: true, gameId } });
        const gameName = ({ basket: t.gameBasket, sequence: t.gameSequence, missing: t.gameMissing, recognition: t.gameRecognition, difference: t.gameDifference })[gameId] || gameId;
        setRecentSessions((items) => [{ id: `local:${operationId}`, patientId: activePatientId, operationId, gameId, gameName, accuracy, score: accuracy, responseTime, level: levelsByGame[gameId] || 1, passed: accuracy >= 85, playedAt, activityDate, syncPending: true, ...performance }, ...items]);
        const progressRow = dailyDay?.dailyGameProgress?.find((item) => item.gameId === gameId);
        const automaticAdjustmentEnabled = gameProgressList.find((item) => item.gameId === gameId)?.automaticAdjustmentEnabled !== false;
        const localResult = progressRow ? advanceDailyGameProgress(progressRow, {
          _id: operationId, gameId, level: payload.level, accuracy, responseTime,
          correctAnswers: performance.correctAnswers, incorrectAnswers: performance.incorrectAnswers,
          attempts: performance.attempts, playedAt, durationSeconds: performance.durationSeconds
        }, { automaticAdjustmentEnabled }) : null;
        if (localResult?.expertLevelCompleted) setExpertCompletionNotice({ gameId, level: 5, activityDate, expertLevelCompleted: true });
        setDailyDay((day) => day && day.activityDate === activityDate ? {
          ...day,
          gamesPlayed: (day.gamesPlayed || 0) + 1,
          completedGameSessions: (day.completedGameSessions || 0) + 1,
          dailyGameProgress: localResult && !localResult.blocked
            ? day.dailyGameProgress.map((item) => item.gameId === gameId ? localResult.progress : item)
            : day.dailyGameProgress
        } : day);
        setDailySyncPending(true);
      } catch {
        setDailyActionError('offlineStorageError');
      }
    }
  };

  const saveGameDifficulty = async (gameId, currentLevel) => {
    if (!activePatientId) return;
    setSavingGameId(gameId);
    try {
      await api.updateGameDifficulty(activePatientId, gameId, {
        currentLevel,
        reason: `Caregiver selected Level ${currentLevel} (${['Beginner', 'Easy', 'Intermediate', 'Advanced', 'Expert'][currentLevel - 1]}).`
      });
      const journey = await api.getPatientJourney(activePatientId);
      setGameProgressList(journey.gameProgress || []);
      setLevelProgress(journey.levelProgress || []);
      setRecentSessions(journey.recentSessions || []);
      setAdjustmentHistory(journey.adjustmentHistory || []);
      const day = await api.getPatientDay(activePatientId);
      setDailyDay(day.dailyDay || null);
      setDailyTasks(day.dailyTasks || []);
      setJourneyError('');
    } catch {
      setJourneyError('levelSaveError');
    } finally {
      setSavingGameId('');
    }
  };

  const toggleAutomaticDifficulty = async (gameId, automaticAdjustmentEnabled) => {
    if (!activePatientId) return;
    setSavingGameId(gameId);
    try {
      await api.updateGameDifficulty(activePatientId, gameId, { automaticAdjustmentEnabled });
      const journey = await api.getPatientJourney(activePatientId);
      setGameProgressList(journey.gameProgress || []);
      setLevelProgress(journey.levelProgress || []);
      setRecentSessions(journey.recentSessions || []);
      setAdjustmentHistory(journey.adjustmentHistory || []);
      const day = await api.getPatientDay(activePatientId);
      setDailyDay(day.dailyDay || null);
      setDailyTasks(day.dailyTasks || []);
      setJourneyError('');
    } catch {
      setJourneyError('journeySettingError');
    } finally {
      setSavingGameId('');
    }
  };

  if (loadingDashboard) {
    return (
      <div className="min-h-screen bg-surface text-on-surface flex flex-col items-center justify-center p-6">
        <span className="material-symbols-outlined text-[48px] text-primary animate-spin">
          progress_activity
        </span>
        <p className="font-headline-sm text-[20px] mt-4">
          {getTranslations(language).commonLoading}
        </p>
      </div>
    );
  }

  if (!activePatientId || !patientProfile) {
    if (isPatientAccount) {
      return (
        <main className="flex min-h-screen items-center justify-center bg-surface px-5 text-on-surface">
          <section className="max-w-lg rounded-3xl border border-error/20 bg-surface-container-lowest p-8 text-center shadow-xl">
            <span className="material-symbols-outlined text-5xl text-error" aria-hidden="true">lock</span>
            <h1 className="mt-4 text-2xl font-semibold">{t.authAccessDenied}</h1>
            <p className="mt-3 text-on-surface-variant">{t.authMissingRole}</p>
            <button onClick={onLogout} type="button" className="mt-6 min-h-12 rounded-xl bg-primary px-6 font-semibold text-on-primary">{t.authLogout}</button>
          </section>
        </main>
      );
    }
    return (
      <>
        {dashboardError && (
          <div className="bg-error-container text-on-error-container px-4 py-2 text-center text-[14px]">
            {dashboardError ? getTranslations(language)[dashboardError] : ''}
          </div>
        )}
        <PatientDetailsGate
          language={language}
          setLanguage={setLanguage}
          playAudioPrompt={playAudioPrompt}
          onSelectPatientDashboard={handleSelectPatientDashboard}
          authSession={authSession}
          onLogout={onLogout}
        />
      </>
    );
  }

  return (
    <div className="dashboard-enter bg-surface font-body-md text-on-surface min-h-screen flex flex-col justify-between selection:bg-secondary-fixed selection:text-on-secondary-fixed">
      <Header
        language={language}
        playAudioPrompt={playAudioPrompt}
        setLanguage={setLanguage}
        t={t}
        setActiveTab={setActiveTab}
        patientProfile={patientProfile}
        greetingKey={greetingKey}
        onSwitchPatient={isCaregiverAccount ? handleSwitchPatient : undefined}
        onLogout={onLogout}
        hideProfile={isPatientAccount}
        onStopSpeaking={stopSpeaking}
      />

      {activityReminders.length > 0 && <section className="mx-auto mt-3 w-full max-w-7xl space-y-2 px-gutter-desktop" aria-label={t.activityReminders}>
        {activityReminders.map((reminder) => <div key={reminder.identifier} role="status" className="flex items-center justify-between gap-3 rounded-2xl border border-secondary/20 bg-secondary-fixed/40 px-4 py-3 text-on-surface shadow-sm">
          <p className="text-sm font-semibold">{reminder.status === 'due' ? t.activityReminderDue : t.activityReminderOverdue} <span className="font-normal">{reminder.taskTitle}</span></p>
          <button type="button" onClick={() => dismissReminder(reminder.identifier)} className="min-h-10 shrink-0 rounded-lg border border-outline-variant px-3 text-sm font-semibold">{t.dismissReminder}</button>
        </div>)}
      </section>}

      <main className="w-full pt-28 pb-28 bg-surface">
        <div className="max-w-7xl mx-auto px-gutter-desktop min-h-[calc(100vh-14rem)]">
          {activeTab === 'home' && (
            <div className="flex flex-col w-full pb-28 pt-2">
              <MorningGreetingCard
                playAudioPrompt={playAudioPrompt}
                t={t}
                patientProfile={patientProfile}
                greetingKey={greetingKey}
              />

              <DashboardSummaryPanel
                patientProfile={patientProfile}
                dailyTasks={dailyTasks}
                recentSessions={recentSessions}
                assessment={assessment}
                t={t}
                language={language}
                playAudioPrompt={playAudioPrompt}
                onEditPatientProfile={isPatientAccount ? undefined : () => setActiveTab('profile')}
                onSwitchPatient={isCaregiverAccount ? handleSwitchPatient : undefined}
                onSaveRemarks={isPatientAccount ? undefined : handleSaveRemarks}
              />

              {!isPatientAccount && <button
                className="mb-space-xl flex min-h-16 items-center justify-between gap-4 rounded-3xl border border-primary/15 bg-surface-container-lowest px-5 py-4 text-left shadow-sm transition hover:-translate-y-0.5 hover:shadow-md"
                onClick={() => setActiveTab('ai-insights')}
                type="button"
              >
                <span className="flex items-center gap-3"><span className="material-symbols-outlined text-[30px] text-primary">auto_awesome</span><span><strong className="block text-lg">{t.aiInsightsTitle}</strong><span className="text-sm text-on-surface-variant">{t.aiRecordedDisclaimer}</span></span></span>
                <span className="material-symbols-outlined text-primary">arrow_forward</span>
              </button>}

              <GameProgressColumns
                gameProgressList={gameProgressForToday}
                dailyGameProgress={dailyDay?.dailyGameProgress || []}
                onPlayGame={openGame}
                onOpenJourney={() => setActiveTab('journey')}
                t={t}
                language={language}
              />

              <MemoryActivityCard
                onOpenMemoryGame={() => setActiveGameModal('selection')}
                playAudioPrompt={playAudioPrompt}
                t={t}
              />

              <RoutineCards
                dailyTasks={dailyTasks}
                onToggleTask={handleToggleTask}
                onUndoTask={handleUndoTask}
                playAudioPrompt={playAudioPrompt}
                caregiverName={patientProfile.caregiverName}
                onPlayGame={openGame}
                dailyDay={dailyDay}
                timezone={dailyDay?.timezone || patientProfile?.timezone}
                activityNow={activityNow}
                pendingActivityIds={pendingActivityIds}
                dailyActionError={dailyActionError}
                t={t}
                allowUncomplete={!isPatientAccount}
              />

              <CaregiverSupportCard
                onCallCaregiver={handleCallCaregiver}
                playAudioPrompt={playAudioPrompt}
                t={t}
                caregiverName={patientProfile.caregiverName}
                caretakerName={patientProfile.caretakerName}
                relationship={patientProfile.relationship}
                locationStatus={patientProfile.locationStatus}
              />

              <VoiceCompanionStrip
                lastSpokenMessage={lastSpokenMessage}
                playAudioPrompt={playAudioPrompt}
                speechStatus={speech.status}
                speechStatusMessage={speech.statusMessage}
                onPause={pauseSpeaking}
                onResume={resumeSpeaking}
                onStop={stopSpeaking}
                t={t}
              />
            </div>
          )}

          {activeTab === 'my-day' && (
            <MyDayView
              currentDayName={localizedDay}
              dailyTasks={dailyTasks}
              dailyDay={dailyDay}
              dailyActionError={dailyActionError}
              dailySyncPending={dailySyncPending}
              onToggleTask={handleToggleTask}
              onUndoTask={handleUndoTask}
              allowUncomplete={!isPatientAccount}
              activityNow={activityNow}
              activityDate={dailyDay?.activityDate}
              timezone={dailyDay?.timezone || patientProfile?.timezone}
              pendingActivityIds={pendingActivityIds}
              playAudioPrompt={playAudioPrompt}
              t={t}
              language={language}
              gameStats={gameStats}
              gameProgressList={gameProgressList}
              recentSessions={recentSessions}
              assessment={assessment}
              patientProfile={patientProfile}
              onPlayGame={openGame}
            />
          )}

          {activeTab === 'profile' && !isPatientAccount && (
            <ProfileView
              t={t}
              playAudioPrompt={playAudioPrompt}
              gameStats={gameStats}
              assessment={assessment}
              patientProfile={patientProfile}
              onUpdatePatient={handleUpdatePatient}
              dailyTasks={dailyTasks}
              onAddTask={handleAddTask}
              onDeleteTask={handleDeleteTask}
              onSwitchPatient={isCaregiverAccount ? handleSwitchPatient : undefined}
              language={language}
              setLanguage={setLanguage}
            />
          )}

          {activeTab === 'help' && (
            <HelpView
              onCallCaregiver={handleCallCaregiver}
              playAudioPrompt={playAudioPrompt}
              patientProfile={patientProfile}
              t={t}
            />
          )}

          {activeTab === 'memory-vault' && !isPatientAccount && (
            <>
              {memoryLoadError ? (
                <div className="mx-auto mt-8 max-w-xl rounded-2xl bg-error-container p-6 text-on-error-container">
                  <p className="font-label-lg">{t.memoryVaultTitle} — {t.loadPatientError}</p>
                  <p className="mt-1 text-[14px]">{t[memoryLoadError] || t.memoryLoadError}</p>
                  <button className="mt-4 rounded-xl bg-surface-container-lowest px-4 py-2 font-label-md" onClick={() => api.getPatientMemories(activePatientId).then(({ memories: items = [] }) => { setMemories(items); setMemoryLoadError(''); }).catch(() => setMemoryLoadError('memoryLoadError'))} type="button">{t.commonTryAgain}</button>
                </div>
              ) : (
                <MemoryVault
                  caregiverId={patientProfile.caregiverId}
                  caregiverName={patientProfile.caregiverName}
                  memories={memories}
                  onPlayActivity={() => setActiveGameModal('selection')}
                  playAudioPrompt={playAudioPrompt}
                  patientId={activePatientId}
                  patientName={patientProfile.name}
                  t={t}
                  language={language}
                  setMemories={setMemories}
                />
              )}
            </>
          )}

          {activeTab === 'journey' && !isPatientAccount && (
            <AdaptiveJourneyView
              patientId={activePatientId}
              dailyGameProgress={dailyDay?.dailyGameProgress || []}
              adjustmentHistory={adjustmentHistory}
              error={journeyError ? t[journeyError] || t.journeyLoadError : ''}
              gameProgressList={gameProgressForToday}
              levelProgress={levelProgress}
              onSaveLevel={saveGameDifficulty}
              onToggleAutomatic={toggleAutomaticDifficulty}
              recentSessions={recentSessions}
              savingGameId={savingGameId}
              t={t}
              language={language}
              playAudioPrompt={playAudioPrompt}
            />
          )}

          {activeTab === 'ai-insights' && !isPatientAccount && (
            <AIInsightsView
              key={`${activePatientId}:${language}:${dailyDay?.activityDate || ''}`}
              patientId={activePatientId}
              patientName={patientProfile.name}
              timezone={patientProfile.timezone}
              t={t}
              language={language}
              playAudioPrompt={playAudioPrompt}
              onTaskAssigned={(assignedTask) => setDailyTasks((tasks) => [assignedTask, ...tasks.filter((task) => String(task.id || task._id) !== String(assignedTask._id || assignedTask.id))])}
            />
          )}
        </div>
      </main>

      {expertCompletionNotice && <div className="fixed inset-0 z-[95] flex items-center justify-center bg-on-surface/45 p-4" role="presentation">
        <section aria-labelledby="expert-completion-title" aria-modal="true" className="w-full max-w-lg rounded-[28px] border border-primary/20 bg-surface-container-lowest p-6 text-center shadow-2xl sm:p-8" role="dialog">
          <span aria-hidden="true" className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-primary/10 text-4xl text-primary">✓</span>
          <h2 className="mt-4 font-headline-md text-2xl text-on-surface" id="expert-completion-title">{t.expertDayComplete}</h2>
          <p className="mt-3 text-on-surface-variant">{t.expertDayCompleteMessage}</p>
          <button className="mt-6 min-h-12 w-full rounded-xl bg-primary px-5 font-semibold text-on-primary" onClick={() => { setExpertCompletionNotice(null); setActiveGameModal('selection'); }} type="button">{t.returnToGames}</button>
        </section>
      </div>}

      {levelCompletionNotice && <div className="fixed inset-0 z-[90] flex items-center justify-center bg-on-surface/45 p-4" role="presentation">
        <section aria-labelledby="level-completion-title" aria-modal="true" className="w-full max-w-lg rounded-[28px] border border-primary/20 bg-surface-container-lowest p-6 text-center shadow-2xl sm:p-8" role="dialog">
          <span aria-hidden="true" className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-primary/10 text-4xl text-primary">✓</span>
          <h2 className="mt-4 font-headline-md text-2xl text-on-surface" id="level-completion-title">{formatTranslation(t.levelCompletionHeading, { level: levelCompletionNotice.level })}</h2>
          <p className="mt-3 text-on-surface-variant">{t.levelCompletionMessage}</p>
          <p className="mt-2 text-sm font-semibold text-primary">{t.levelReportSaved}</p>
          {levelCompletionNotice.nextLevel
            ? <p className="mt-3 text-sm text-on-surface-variant">{formatTranslation(t.levelMovingTo, { level: levelCompletionNotice.nextLevel })}</p>
            : <p className="mt-3 text-sm text-on-surface-variant">{t.allFiveLevelsComplete}</p>}
          <button className="mt-6 min-h-12 w-full rounded-xl bg-primary px-5 font-semibold text-on-primary" onClick={() => setLevelCompletionNotice(null)} type="button">
            {levelCompletionNotice.nextLevel ? formatTranslation(t.continueToLevel, { level: levelCompletionNotice.nextLevel }) : t.commonDone}
          </button>
        </section>
      </div>}

      <BottomNavigation
        activeTab={activeTab}
        setActiveTab={setActiveTab}
        t={t}
        userRole={authSession.user.role}
      />

      <SpeechStatusControls status={speech.status} message={speech.statusMessage} t={t} onPause={pauseSpeaking} onResume={resumeSpeaking} onStop={stopSpeaking} />

      <GameSelectionModal
        isOpen={activeGameModal === 'selection'}
        onClose={() => setActiveGameModal(null)}
        onSelectGame={openGame}
        t={t}
        totalStars={gameStats.totalStars}
        gameProgressList={gameProgressList}
        dailyGameProgress={dailyDay?.dailyGameProgress || []}
      />

      <PersonalMemoryGame
        activityId={activeGameModal}
        isOpen={PERSONAL_MEMORY_GAMES.some((game) => game.id === activeGameModal)}
        memories={memories}
        onClose={() => setActiveGameModal(null)}
        patientName={patientProfile.name}
        t={t}
        playAudioPrompt={playAudioPrompt}
        language={language}
      />

      <BasketGame
        key={`${gameRunKey}-basket`}
        isOpen={activeGameModal === 'basket'}
        onClose={() => setActiveGameModal(null)}
        onComplete={(acc, time, performance) => recordGameResult('basket', acc, time, performance)}
        level={levelsByGame.basket}
        t={t}
        playAudioPrompt={playAudioPrompt}
      />

      <SequenceGame
        key={`${gameRunKey}-sequence`}
        isOpen={activeGameModal === 'sequence'}
        onClose={() => setActiveGameModal(null)}
        onComplete={(acc, time, performance) => recordGameResult('sequence', acc, time, performance)}
        level={levelsByGame.sequence}
        t={t}
        playAudioPrompt={playAudioPrompt}
      />

      {activeGameModal === 'missing' && (
        <MissingGame
          key={`${gameRunKey}-missing-${levelsByGame.missing}`}
          isOpen
          onClose={() => setActiveGameModal(null)}
          onComplete={(acc, time, performance) => recordGameResult('missing', acc, time, performance)}
          level={levelsByGame.missing}
          t={t}
          playAudioPrompt={playAudioPrompt}
        />
      )}

      <RecognitionGame
        key={`${gameRunKey}-recognition`}
        isOpen={activeGameModal === 'recognition'}
        onClose={() => setActiveGameModal(null)}
        onComplete={(acc, time, performance) => recordGameResult('recognition', acc, time, performance)}
        level={levelsByGame.recognition}
        t={t}
        playAudioPrompt={playAudioPrompt}
      />

      <DifferenceGame
        key={`${gameRunKey}-difference`}
        isOpen={activeGameModal === 'difference'}
        onClose={() => setActiveGameModal(null)}
        onComplete={(acc, time, performance) => recordGameResult('difference', acc, time, performance)}
        level={levelsByGame.difference}
        t={t}
        playAudioPrompt={playAudioPrompt}
      />

      <CaregiverCallModal
        caregiverName={callTargetName || patientProfile.caregiverName}
        isOpen={isCaregiverCallOpen}
        onClose={() => setIsCaregiverCallOpen(false)}
        playAudioPrompt={playAudioPrompt}
        t={t}
        language={language}
      />
    </div>
  );
}


export default AuthenticatedApp;
