const DATABASE_NAME = 'yaadra-daily-progress';
const DATABASE_VERSION = 1;
let databasePromise;

function openDatabase() {
  if (typeof indexedDB === 'undefined') return Promise.reject(new Error('Offline storage is not available in this browser.'));
  if (databasePromise) return databasePromise;
  databasePromise = new Promise((resolve, reject) => {
    const request = indexedDB.open(DATABASE_NAME, DATABASE_VERSION);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains('operations')) {
        const store = db.createObjectStore('operations', { keyPath: 'id' });
        store.createIndex('patientId', 'patientId');
      }
      if (!db.objectStoreNames.contains('summaries')) {
        const store = db.createObjectStore('summaries', { keyPath: 'id' });
        store.createIndex('patientId', 'patientId');
      }
      if (!db.objectStoreNames.contains('daySnapshots')) {
        const store = db.createObjectStore('daySnapshots', { keyPath: 'id' });
        store.createIndex('patientId', 'patientId');
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error || new Error('Offline data could not be opened.'));
    request.onblocked = () => reject(new Error('Close other YAADRA tabs to update offline storage.'));
  }).catch((error) => {
    databasePromise = null;
    throw error;
  });
  return databasePromise;
}

function withStore(storeName, mode, action) {
  return openDatabase().then((db) => new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, mode);
    const store = tx.objectStore(storeName);
    let result;
    try { result = action(store); } catch (error) { reject(error); return; }
    tx.oncomplete = () => resolve(result?.result);
    tx.onerror = () => reject(tx.error || result?.error || new Error('Offline data could not be saved.'));
    tx.onabort = () => reject(tx.error || new Error('Offline data save was interrupted.'));
  }));
}

function allForPatient(storeName, patientId) {
  return openDatabase().then((db) => new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, 'readonly');
    const request = tx.objectStore(storeName).index('patientId').getAll(patientId);
    request.onsuccess = () => resolve(request.result || []);
    request.onerror = () => reject(request.error || new Error('Offline data could not be read.'));
  }));
}

export function createOperationId() {
  return globalThis.crypto?.randomUUID?.() || `yaadra-${Date.now()}-${Math.random().toString(36).slice(2)}`;
}

export async function saveLocalDaySnapshot(patientId, dailyDay, dailyTasks) {
  if (!dailyDay?.activityDate) return;
  return withStore('daySnapshots', 'readwrite', (store) => store.put({
    id: `${patientId}:${dailyDay.activityDate}`,
    patientId,
    activityDate: dailyDay.activityDate,
    timezone: dailyDay.timezone || 'Asia/Kolkata',
    dailyGameProgress: dailyDay.dailyGameProgress || [],
    plannedActivities: dailyTasks.map((task) => ({
      taskId: String(task.id || task._id),
      title: task.title,
      description: task.desc || '',
      time: task.time || '',
      tag: task.tag || '',
      icon: task.icon || 'task_alt',
      completed: Boolean(task.completed)
    })),
    savedAt: new Date().toISOString()
  }));
}

export function getLocalDaySnapshot(patientId, activityDate) {
  const id = `${patientId}:${activityDate}`;
  return openDatabase().then((db) => new Promise((resolve, reject) => {
    const tx = db.transaction('daySnapshots', 'readonly');
    const request = tx.objectStore('daySnapshots').get(id);
    request.onsuccess = () => resolve(request.result || null);
    request.onerror = () => reject(request.error || new Error('Offline day snapshot could not be read.'));
  }));
}

export async function queueOfflineOperation({ patientId, kind, operationId, activityDate, taskId, payload }) {
  const id = `${patientId}:${kind}:${operationId}`;
  return withStore('operations', 'readwrite', (store) => store.put({
    id, patientId, kind, operationId, activityDate, taskId, payload,
    queuedAt: new Date().toISOString()
  }));
}

export function buildLocalArchive({ patientId, dailyDay, dailyTasks, sessions = [], planCaptured = true }) {
  const doneTasks = dailyTasks.filter((task) => task.completed);
  const daySessions = sessions.filter((session) => session.activityDate === dailyDay.activityDate && String(session.patientId || '') === String(patientId));
  const games = new Map();
  for (const session of daySessions) {
    const rows = games.get(session.gameId) || [];
    rows.push(session);
    games.set(session.gameId, rows);
  }
  const gamePerformanceSummary = [...games.entries()].map(([gameId, rows]) => ({
    gameId,
    gameName: rows[0].gameName,
    sessions: rows.length,
    completedSessions: rows.length,
    averageAccuracy: rows.length ? Number((rows.reduce((sum, item) => sum + Number(item.accuracy || 0), 0) / rows.length).toFixed(1)) : null,
    averageScore: rows.length ? Number((rows.reduce((sum, item) => sum + Number(item.score || 0), 0) / rows.length).toFixed(1)) : null,
    averageResponseTime: rows.length ? Number((rows.reduce((sum, item) => sum + Number(item.responseTime || 0), 0) / rows.length).toFixed(1)) : null,
    averageAttempts: rows.some((item) => Number.isFinite(Number(item.attempts))) ? Number((rows.reduce((sum, item) => sum + Number(item.attempts || 0), 0) / rows.length).toFixed(1)) : null,
    durationSeconds: rows.some((item) => item.durationSeconds != null && Number.isFinite(Number(item.durationSeconds))) ? rows.reduce((sum, item) => sum + Number(item.durationSeconds || 0), 0) : null
  }));
  const planned = planCaptured ? dailyTasks.length : null;
  const completed = doneTasks.length;
  const mainHighlights = doneTasks.map((task) => task.title);
  for (const game of new Set(daySessions.map((item) => item.gameName))) mainHighlights.push(`${game} session completed`);
  const durations = daySessions.map((item) => item.durationSeconds).filter((value) => value != null && Number.isFinite(Number(value))).map(Number);
  return {
    _id: `local:${patientId}:${dailyDay.activityDate}`,
    id: `local:${patientId}:${dailyDay.activityDate}`,
    patientId,
    activityDate: dailyDay.activityDate,
    timezone: dailyDay.timezone || 'Asia/Kolkata',
    dailyGameProgress: dailyDay.dailyGameProgress || [],
    archiveStatus: 'archived',
    syncStatus: 'pending_sync',
    planCaptured,
    plannedActivities: dailyTasks.map((task) => ({ taskId: task.id || task._id, title: task.title, description: task.desc || '', time: task.time || '', tag: task.tag || '', icon: task.icon || '' })),
    plannedActivitiesCount: planned,
    completedActivitiesCount: planCaptured ? completed : null,
    completedActivityNames: doneTasks.map((task) => task.title),
    dailyProgressPercentage: planned > 0 ? Math.round(completed / planned * 100) : null,
    gamesPlayed: daySessions.length,
    completedGameSessions: daySessions.length,
    totalActivityDurationSeconds: durations.length ? durations.reduce((sum, value) => sum + value, 0) : null,
    gamePerformanceSummary,
    mainHighlights: [...new Set(mainHighlights)],
    aiObservation: { status: 'pending', text: '' },
    sourceSessionIds: daySessions.map((session) => session._id || session.id || session.operationId).filter(Boolean),
    sourceActivityCompletionIds: doneTasks.map((task) => task.completionId || task.id || task._id).filter(Boolean),
    archivedAt: new Date().toISOString(),
    createdAt: new Date().toISOString()
  };
}

export async function archiveLocalDay({ patientId, dailyDay, dailyTasks, sessions = [], planCaptured = true }) {
  if (!dailyDay?.activityDate) throw new Error('The current activity date is unavailable.');
  const queuedSessions = (await allForPatient('operations', patientId))
    .filter((operation) => operation.kind === 'session' && operation.activityDate === dailyDay.activityDate)
    .map((operation) => ({ ...operation.payload, patientId, activityDate: operation.activityDate }));
  const sessionMap = new Map();
  for (const session of [...sessions, ...queuedSessions]) {
    if (session.activityDate !== dailyDay.activityDate || String(session.patientId || '') !== String(patientId)) continue;
    sessionMap.set(String(session.operationId || session.id || `${session.gameId}:${session.playedAt}`), session);
  }
  const summary = buildLocalArchive({ patientId, dailyDay, dailyTasks, sessions: [...sessionMap.values()], planCaptured });
  const id = `${patientId}:${dailyDay.activityDate}`;
  await withStore('summaries', 'readwrite', (store) => store.put({ ...summary, id }));
  await queueOfflineOperation({
    patientId,
    kind: 'archive',
    operationId: `archive:${dailyDay.activityDate}`,
    activityDate: dailyDay.activityDate,
    payload: { activityDate: dailyDay.activityDate }
  });
  return summary;
}

export function getLocalDailySummaries(patientId) {
  return allForPatient('summaries', patientId).then((items) => items.sort((a, b) => b.activityDate.localeCompare(a.activityDate)));
}

export async function removeLocalDailySummary(patientId, activityDate) {
  const id = `${patientId}:${activityDate}`;
  return withStore('summaries', 'readwrite', (store) => store.delete(id));
}

export async function syncOfflineDailyOperations(patientId, api) {
  const operations = await allForPatient('operations', patientId);
  const localSummaries = await allForPatient('summaries', patientId);
  const queuedArchiveDates = new Set(operations.filter((operation) => operation.kind === 'archive').map((operation) => operation.activityDate));
  for (const summary of localSummaries) {
    if (queuedArchiveDates.has(summary.activityDate)) continue;
    const operationId = `archive:${summary.activityDate}`;
    await queueOfflineOperation({ patientId, kind: 'archive', operationId, activityDate: summary.activityDate, payload: { activityDate: summary.activityDate } });
    operations.push({ id: `${patientId}:archive:${operationId}`, patientId, kind: 'archive', operationId, activityDate: summary.activityDate, queuedAt: summary.archivedAt || new Date().toISOString() });
  }
  operations.sort((a, b) => a.activityDate.localeCompare(b.activityDate)
    || ({ activity: 0, session: 1, archive: 2 }[a.kind] ?? 9) - ({ activity: 0, session: 1, archive: 2 }[b.kind] ?? 9)
    || a.queuedAt.localeCompare(b.queuedAt));
  let synced = 0;
  for (const operation of operations) {
    try {
      if (operation.kind === 'activity') await api.updateTask(patientId, operation.taskId, operation.payload);
      else if (operation.kind === 'session') await api.recordGameSession(patientId, operation.payload.gameId, operation.payload);
      else if (operation.kind === 'archive') {
        const { summaries = [] } = await api.getPatientDailySummaries(patientId, operation.activityDate, operation.activityDate);
        if (!summaries.some((summary) => summary.activityDate === operation.activityDate)) break;
        await removeLocalDailySummary(patientId, operation.activityDate);
      }
      await withStore('operations', 'readwrite', (store) => store.delete(operation.id));
      synced += 1;
    } catch (error) {
      if (!error.status || error.status >= 500 || error.status === 409) break;
      return { synced, pending: operations.length - synced, error: error.message };
    }
  }
  const remaining = await allForPatient('operations', patientId);
  return { synced, pending: remaining.length, error: '' };
}
