import { useCallback, useEffect, useRef, useState } from 'react';
import { getActivityReminderIdentifier, getScheduledActivityStatus } from '../../shared/activitySchedule.js';
import { markActivityReminderSeen } from '../services/activityReminderStore';

export default function useDailyActivityReminders({ patientId, activityDate, timezone, tasks = [] }) {
  const [now, setNow] = useState(() => new Date());
  const [reminders, setReminders] = useState([]);
  const seenInMemory = useRef(new Set());

  useEffect(() => {
    const refreshTime = () => setNow(new Date());
    const interval = window.setInterval(refreshTime, 15_000);
    document.addEventListener('visibilitychange', refreshTime);
    refreshTime();
    return () => {
      window.clearInterval(interval);
      document.removeEventListener('visibilitychange', refreshTime);
    };
  }, []);

  useEffect(() => {
    if (!patientId || !activityDate) {
      setReminders([]);
      return;
    }
    const activeTaskIds = new Set(tasks.filter((task) => !task.completed).map((task) => String(task.id || task._id)));
    const statusByTaskId = new Map(tasks.map((task) => [String(task.id || task._id), getScheduledActivityStatus({ task, now, timezone, activityDate })]));
    setReminders((current) => current.filter((reminder) => reminder.patientId === String(patientId)
      && reminder.activityDate === activityDate && activeTaskIds.has(reminder.taskId)
      && !(reminder.status === 'due' && statusByTaskId.get(reminder.taskId) === 'overdue')));

    const newlyDue = [];
    for (const task of tasks) {
      if (task.completed) continue;
      const taskId = String(task.id || task._id);
      const status = getScheduledActivityStatus({ task, now, timezone, activityDate });
      if (status !== 'due' && status !== 'overdue') continue;
      const identifier = getActivityReminderIdentifier(patientId, taskId, activityDate, status);
      if (seenInMemory.current.has(identifier)) continue;
      seenInMemory.current.add(identifier);
      if (!markActivityReminderSeen(identifier)) continue;
      newlyDue.push({ identifier, patientId: String(patientId), taskId, activityDate, taskTitle: task.title, status });
    }
    if (newlyDue.length) setReminders((current) => [...current, ...newlyDue].slice(-5));
  }, [patientId, activityDate, timezone, tasks, now]);

  const dismissReminder = useCallback((identifier) => {
    setReminders((current) => current.filter((reminder) => reminder.identifier !== identifier));
  }, []);

  return { now, reminders, dismissReminder };
}
