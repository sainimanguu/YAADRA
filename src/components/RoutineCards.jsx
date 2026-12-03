import React from 'react';
import confetti from 'canvas-confetti';
import { formatTranslation } from '../data/translations';
import { getDailyCompletionState, getScheduledActivityStatus } from '../../shared/activitySchedule.js';

export default function RoutineCards({
  playAudioPrompt,
  dailyTasks,
  onToggleTask,
  caregiverName,
  onPlayGame,
  onUndoTask,
  dailyDay,
  timezone,
  activityNow = new Date(),
  pendingActivityIds = [],
  dailyActionError,
  allowUncomplete = true,
  t
}) {
  const triggerConfetti = () => {
    confetti({
      particleCount: 60,
      spread: 70,
      origin: { y: 0.7 }
    });
  };

  const handleTaskToggle = async (task) => {
    if (task.completed || pendingActivityIds.includes(String(task.id || task._id))) return;
    const status = getScheduledActivityStatus({ task, now: activityNow, timezone, activityDate: dailyDay?.activityDate });
    if (status === 'upcoming') return;
    const saved = await onToggleTask(task, true);
    if (saved === true) triggerConfetti();
  };

  const completedList = dailyTasks.filter((t) => t.completed);
  const pendingList = dailyTasks.filter((t) => !t.completed);
  const completionState = getDailyCompletionState(dailyTasks, dailyDay?.plannedActivities ?? dailyTasks.length);
  const statusLabels = { pending: t.activityStatusPending, upcoming: t.activityStatusUpcoming, due: t.activityStatusDue, overdue: t.activityStatusOverdue, completed: t.activityStatusCompleted };

  return (
    <section className="mb-space-xl">
      <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
        <h2 className="font-headline-md text-[22px] text-on-surface flex items-center gap-2">
          <span className="material-symbols-outlined text-tertiary">task_alt</span>
          {t.routineTitle}
        </h2>
        <div className="flex items-center gap-2 text-[13px] font-label-md">
          <span className="px-3 py-1 rounded-full bg-primary/15 text-primary">
            {t.routineCompleted}: {completedList.length}
          </span>
          <span className="px-3 py-1 rounded-full bg-tertiary-fixed/60 text-on-tertiary-fixed">
            {t.routinePending}: {pendingList.length}
          </span>
        </div>
      </div>
      {dailyActionError && <p role="alert" className="mb-4 rounded-xl bg-error-container p-3 text-sm text-on-error-container">{t[dailyActionError] || t.offlineStorageError}</p>}
      {completionState === 'complete' && <div role="status" className="mb-4 rounded-2xl border border-primary/20 bg-primary/10 p-4 text-primary"><p className="flex items-center gap-2 text-lg font-bold"><span className="material-symbols-outlined" aria-hidden="true">task_alt</span>{t.allActivitiesDone}</p><p className="mt-1 text-sm">{t.dailyCompletionPraise}</p></div>}

      {!dailyTasks.length ? <p className="rounded-2xl bg-surface-container-low p-5 text-on-surface-variant">{t.dailyTasksEmpty}</p> : <div className="grid grid-cols-1 md:grid-cols-2 gap-space-xl">
        {dailyTasks.map((task) => (
          <div
            key={task.id || task._id}
            className={`animate-entrance delay-300 bg-surface-container-lowest rounded-3xl p-space-xl border shadow-[0_6px_24px_-4px_rgba(100,65,0,0.06)] flex flex-col justify-between hover:shadow-lg transition-all duration-300 ${
              task.completed ? 'border-primary/40 bg-primary/5' : 'border-tertiary-container/20'
            }`}
          >
            <div>
              <div className="flex items-center justify-between mb-space-md">
                <div className="flex items-center gap-space-sm">
                  <div
                    className={`w-14 h-14 rounded-2xl flex items-center justify-center shadow-sm border transition-transform duration-300 hover:scale-105 ${
                      task.completed
                        ? 'bg-primary text-on-primary border-primary/20'
                        : 'bg-tertiary-fixed text-on-tertiary-fixed border-tertiary/10'
                    }`}
                  >
                    <span className="material-symbols-outlined text-[30px]">{task.icon || 'task_alt'}</span>
                  </div>
                  <div>
                    <span
                      className={`font-label-md text-[13px] uppercase tracking-wider font-bold px-2 py-0.5 rounded-md ${
                        task.completed ? 'text-primary bg-primary/10' : 'text-tertiary bg-tertiary-fixed/40'
                      }`}
                    >
                      {{ 'Daily Care': t.categoryDailyCare, Hydration: t.categoryHydration, Nutrition: t.categoryNutrition, Exercise: t.categoryExercise }[task.tag] || task.tag}
                    </span>
                    <h3 className="font-headline-md text-headline-md text-on-surface mt-0.5">
                      {task.title}
                    </h3>
                  </div>
                </div>
                <button
                  aria-label={`${t.listenToRoutine}: ${task.title}`}
                  className="audio-pulse-btn w-12 h-12 rounded-full bg-secondary-fixed/80 text-on-secondary-fixed flex items-center justify-center hover:bg-secondary-fixed hover:-translate-y-0.5 active:scale-95 transition-all duration-200 shadow-sm cursor-pointer"
                  onClick={() => playAudioPrompt(task.desc || task.title)}
                  type="button"
                >
                  <span className="material-symbols-outlined text-[24px]">volume_up</span>
                </button>
              </div>

              <div className="bg-surface-container-low/70 rounded-2xl p-space-md mb-space-md border border-outline-variant/30">
                <div className="flex items-center gap-space-2xs font-headline-sm text-headline-sm text-tertiary mb-1">
                  <span className="material-symbols-outlined text-[24px]">schedule</span>
                  <span>{task.time}</span>
                  <span className={`rounded-full px-2 py-0.5 text-xs font-semibold ${task.completed ? 'bg-primary/10 text-primary' : 'bg-surface-container-high text-on-surface-variant'}`}>{statusLabels[getScheduledActivityStatus({ task, now: activityNow, timezone, activityDate: dailyDay?.activityDate })]}</span>
                  {getScheduledActivityStatus({ task, now: activityNow, timezone, activityDate: dailyDay?.activityDate }) === 'upcoming' && <span className="text-xs text-on-surface-variant">{formatTranslation(t.availableAtTime, { time: task.time })}</span>}
                  {getScheduledActivityStatus({ task, now: activityNow, timezone, activityDate: dailyDay?.activityDate }) === 'due' && <span className="text-xs text-on-surface-variant">{t.activityDueNow}</span>}
                  {getScheduledActivityStatus({ task, now: activityNow, timezone, activityDate: dailyDay?.activityDate }) === 'overdue' && <span className="text-xs text-on-surface-variant">{t.activityStillPending}</span>}
                </div>
                <p className="font-body-lg text-body-lg text-on-surface-variant">
                  {task.desc}
                </p>
              </div>
            </div>

            <div className="flex flex-col gap-space-xs mt-space-sm">
              {task.recommendedGameId && onPlayGame && (
                <button
                  className="w-full min-h-touch-target-min rounded-2xl border border-primary/30 bg-primary/5 px-space-lg font-headline-sm text-primary hover:bg-primary/10"
                  onClick={() => onPlayGame(task.recommendedGameId)}
                  type="button"
                >
                  {t.commonPlay} {task.title.replace(/^Try\s+/i, '')}
                </button>
              )}
              <button
                disabled={task.completed || getScheduledActivityStatus({ task, now: activityNow, timezone, activityDate: dailyDay?.activityDate }) === 'upcoming' || pendingActivityIds.includes(String(task.id || task._id))}
                aria-pressed={task.completed}
                className={`w-full h-touch-target-min px-space-lg rounded-2xl font-headline-sm text-headline-sm flex items-center justify-center gap-space-md shadow-sm hover:-translate-y-0.5 hover:shadow-md transition-all duration-200 active:scale-95 cursor-pointer border ${
                  task.completed
                    ? 'bg-primary text-on-primary border-primary ripple-celebrate'
                    : 'bg-tertiary-fixed-dim text-on-tertiary-fixed border-tertiary-container/30 hover:bg-tertiary-fixed'
                }`}
                onClick={() => handleTaskToggle(task)}
                type="button"
              >
                <span
                  className="material-symbols-outlined text-[28px] transition-transform duration-300"
                  style={{ fontVariationSettings: "'FILL' 1" }}
                >
                  {task.completed ? 'verified' : 'check_circle'}
                </span>
                <span>{pendingActivityIds.includes(String(task.id || task._id)) ? t.saving : task.completed ? t.activityStatusCompleted : t.markComplete}</span>
              </button>
              {task.completed && allowUncomplete && <button type="button" onClick={() => onUndoTask?.(task)} className="min-h-10 w-full rounded-xl border border-outline-variant px-3 text-sm font-semibold text-on-surface-variant">{t.undoCompletion}</button>}

              <span
                className={`font-label-md text-label-md text-center flex items-center justify-center gap-1 ${
                  task.completed ? 'text-primary font-semibold' : 'text-on-surface-variant'
                }`}
              >
                <span className="material-symbols-outlined text-[16px]">
                  {task.completed ? 'check_circle' : 'family_restroom'}
                </span>
                {task.completed
                  ? formatTranslation(t.notifiedTask, { name: caregiverName || t.familyCaregiver })
                  : formatTranslation(t.notifyTask, { name: caregiverName || t.familyCaregiver })}
              </span>
            </div>
          </div>
        ))}
      </div>}
    </section>
  );
}
