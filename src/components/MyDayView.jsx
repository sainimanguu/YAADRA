import React from 'react';
import GameProgressColumns from './GameProgressColumns';
import { formatTranslation } from '../data/translations';
import { getDailyCompletionState, getScheduledActivityStatus } from '../../shared/activitySchedule.js';

function formatSessionDate(value, language) {
  if (!value) return '';
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return '';
  const locale = language === 'Assamese' ? 'as-IN' : language === 'Hindi' ? 'hi-IN' : 'en-IN';
  return new Intl.DateTimeFormat(locale, {
    day: 'numeric',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit'
  }).format(d);
}

function formatActivityDate(value, language) {
  if (!value) return '';
  const d = new Date(`${value}T12:00:00Z`);
  const locale = language === 'Assamese' ? 'as-IN' : language === 'Hindi' ? 'hi-IN' : 'en-IN';
  return new Intl.DateTimeFormat(locale, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' }).format(d);
}

export default function MyDayView({
  t,
  language,
  playAudioPrompt,
  dailyTasks = [],
  gameStats,
  gameProgressList = [],
  recentSessions = [],
  assessment,
  currentDayName,
  dailyDay,
  dailyActionError,
  dailySyncPending = false,
  onToggleTask,
  onUndoTask,
  allowUncomplete = true,
  activityNow = new Date(),
  activityDate,
  timezone,
  pendingActivityIds = [],
  patientProfile,
  onPlayGame
}) {
  const scheduleItems = dailyTasks;
  const totalStars = assessment?.totalStars ?? gameStats?.totalStars ?? 0;
  const routineTitle = `${currentDayName || t.today} · ${t.dailyRoutine}`;
  const completionState = getDailyCompletionState(scheduleItems, dailyDay?.plannedActivities ?? scheduleItems.length);
  const statusLabels = {
    pending: t.activityStatusPending,
    upcoming: t.activityStatusUpcoming,
    due: t.activityStatusDue,
    overdue: t.activityStatusOverdue,
    completed: t.activityStatusCompleted
  };

  return (
    <div className="animate-entrance flex flex-col gap-space-xl pb-28 pt-2">
      <div className="bg-surface-container-lowest rounded-3xl p-space-xl border border-primary/15 shadow-md flex flex-wrap items-center justify-between gap-4">
        <div>
          <span className="font-label-md text-primary uppercase font-bold tracking-wider text-[13px]">
            {t.navMyDay} · {t.myDaySchedule} • {patientProfile?.name}
          </span>
          <h2 className="font-headline-lg text-[30px] text-on-surface mt-1">
            {routineTitle}
          </h2>
          <p className="font-body-lg text-on-surface-variant mt-1">
            {t.caretaker}: <strong>{patientProfile?.caretakerName || '—'}</strong> • {t.caregiver}: <strong>{patientProfile?.caregiverName || '—'}</strong>
          </p>
        </div>
        <button
          className="audio-pulse-btn h-12 px-space-lg rounded-full bg-secondary-fixed text-on-secondary-fixed font-headline-sm flex items-center gap-2 cursor-pointer shadow-sm"
          onClick={() =>
            playAudioPrompt(
              formatTranslation(t.readSchedule, { name: patientProfile?.name || t.patientName, count: dailyTasks.filter((x) => !x.completed).length })
            )
          }
          type="button"
        >
          <span className="material-symbols-outlined text-[24px]">volume_up</span>
          <span>{t.listenBtn}</span>
        </button>
      </div>

      <section className="rounded-3xl border border-primary/15 bg-surface-container-lowest p-5 shadow-sm" aria-label={t.dailyProgress}>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div><h3 className="text-lg font-bold text-on-surface">{t.dailyProgress}</h3><p className="text-sm text-on-surface-variant">{formatActivityDate(dailyDay?.activityDate, language)}{dailyDay?.timezone ? ` · ${dailyDay.timezone}` : ''}</p></div>
          <div className="rounded-full bg-primary/10 px-4 py-2 text-lg font-bold text-primary">{dailyDay?.dailyProgressPercentage == null ? '—' : `${dailyDay.dailyProgressPercentage}%`}</div>
        </div>
        {scheduleItems.length ? <>
          <div className="mt-4 h-3 overflow-hidden rounded-full bg-surface-container-high" role="img" aria-label={`${t.dailyProgress}: ${dailyDay?.dailyProgressPercentage ?? 0}%`}><div className="h-full rounded-full bg-primary transition-all" style={{ width: `${dailyDay?.dailyProgressPercentage ?? 0}%` }} /></div>
          <p className="mt-2 text-sm text-on-surface-variant">{dailyDay?.completedActivities ?? scheduleItems.filter((task) => task.completed).length} {t.activitiesCompleted} / {dailyDay?.plannedActivities ?? scheduleItems.length} {t.plannedActivities}</p>
          <p className="mt-1 text-sm text-on-surface-variant">{dailyDay?.gamesPlayed ?? 0} {t.gamesPlayed} · {dailyDay?.completedGameSessions ?? 0} {t.completedGameSessions}</p>
        </> : <p className="mt-4 rounded-2xl bg-surface-container-low p-4 text-on-surface-variant">{t.dailyTasksEmpty}</p>}
        {dailySyncPending && <p className="mt-3 rounded-xl bg-secondary-fixed/40 px-3 py-2 text-sm text-on-surface">{t.archivePendingSync}</p>}
        {dailyActionError && <p role="alert" className="mt-3 rounded-xl bg-error-container px-3 py-2 text-sm text-on-error-container">{t[dailyActionError] || t.offlineStorageError}</p>}
        {completionState === 'complete' && <div role="status" className="mt-4 rounded-2xl border border-primary/20 bg-primary/10 p-4 text-primary"><p className="flex items-center gap-2 text-lg font-bold"><span className="material-symbols-outlined" aria-hidden="true">task_alt</span>{t.allActivitiesDone}</p><p className="mt-1 text-sm">{t.dailyCompletionPraise}</p></div>}
      </section>

      {/* Separate Game Progress Columns */}
      <GameProgressColumns
        gameProgressList={gameProgressList}
        onPlayGame={onPlayGame}
        t={t}
        language={language}
      />

      {/* Previous Game Session Records */}
      <div className="bg-surface-container-lowest rounded-3xl p-space-xl border border-secondary/20 shadow-sm flex flex-col gap-space-md">
        <div className="flex items-center justify-between border-b border-secondary/10 pb-space-sm">
          <h3 className="font-headline-md text-on-surface flex items-center gap-2">
            <span className="material-symbols-outlined text-secondary">monitoring</span>
            {t.progressTitle} <span className="text-[12px] bg-secondary/10 text-secondary px-2 py-0.5 rounded-full ml-2">{t.caregiverView}</span>
          </h3>
          <div className="flex items-center gap-2 font-headline-sm text-[#ffb300]">
            <span>{t.totalStars}: {totalStars}</span>
            <span className="material-symbols-outlined text-[24px]" style={{ fontVariationSettings: "'FILL' 1" }}>star</span>
          </div>
        </div>

        {recentSessions.length > 0 ? (
          <div className="flex flex-col gap-2 mt-2">
            {recentSessions.slice(0, 10).map((record) => (
              <div key={record.id || record._id} className="flex items-center justify-between bg-surface-container-high p-space-md rounded-xl">
                <div className="flex items-center gap-space-md">
                  <div className="w-10 h-10 rounded-full bg-primary/10 text-primary flex items-center justify-center font-bold text-[12px] uppercase">
                    {record.gameId.substring(0, 2)}
                  </div>
                  <div>
                    <p className="font-headline-sm text-[16px] text-on-surface">{({ basket: t.gameBasket, sequence: t.gameSequence, missing: t.gameMissing, recognition: t.gameRecognition, difference: t.gameDifference })[record.gameId] || record.gameName}</p>
                    <p className="font-label-md text-[12px] text-on-surface-variant">{formatSessionDate(record.playedAt, language)}</p>
                  </div>
                </div>
                <div className="text-right">
                  <p className="font-label-md text-[14px] text-on-surface">
                    <span className="text-primary font-bold">{t.level} {record.level}</span> • {record.passed ? t.completed : t.practice}
                  </p>
                  <p className="font-label-md text-[13px] text-on-surface-variant">
                    {t.score}: {Math.round(record.accuracy)}% • {Number(record.responseTime).toFixed(1)}s
                  </p>
                </div>
              </div>
            ))}
          </div>
        ) : (
          <p className="text-on-surface-variant font-body-md py-space-md italic">
            {formatTranslation(t.noActivitiesPlayed, { name: patientProfile?.name || '' })}
          </p>
        )}
      </div>

      {/* Daily Routine Schedule */}
      <div className="bg-surface-container-lowest rounded-3xl p-space-xl border border-primary/10 shadow-sm flex flex-col gap-space-md">
        <h3 className="font-headline-md text-on-surface">{t.dailyChecklist}</h3>
        {scheduleItems.map((item) => (
          <div
            key={item.id || item._id}
            className={`flex items-center justify-between gap-3 p-space-lg rounded-2xl border transition-all ${
              item.completed
                ? 'bg-primary/5 border-primary/20 text-primary'
                : 'bg-surface-container-low border-outline-variant/30 text-on-surface-variant'
            }`}
          >
            <div className="flex items-center gap-space-md">
              <div
                className={`w-12 h-12 rounded-xl flex items-center justify-center font-bold shadow-sm ${
                  item.completed
                    ? 'bg-primary text-on-primary'
                    : 'bg-surface-container-high text-on-surface-variant'
                }`}
              >
                <span className="material-symbols-outlined text-[24px]">{item.icon}</span>
              </div>
              <div className="flex flex-col">
                <span className="font-label-md text-[13px] font-bold opacity-80">{item.time}</span>
                <span className="font-headline-sm text-[18px] text-on-surface">{item.title}</span>
                {(item.description || item.desc) && <span className="font-body-md text-[14px] text-on-surface-variant">{item.description || item.desc}</span>}
                {(() => {
                  const status = getScheduledActivityStatus({ task: item, now: activityNow, timezone: timezone || dailyDay?.timezone || patientProfile?.timezone, activityDate: activityDate || dailyDay?.activityDate });
                  const helper = status === 'upcoming'
                    ? formatTranslation(t.availableAtTime, { time: item.time })
                    : status === 'due' ? t.activityDueNow : status === 'overdue' ? t.activityStillPending : '';
                  return <><span className={`mt-1 w-fit rounded-full px-2 py-0.5 text-xs font-semibold ${status === 'completed' ? 'bg-primary/10 text-primary' : status === 'overdue' ? 'bg-error-container text-on-error-container' : status === 'due' ? 'bg-secondary-fixed text-on-secondary-fixed' : 'bg-surface-container-high text-on-surface-variant'}`}>{statusLabels[status]}</span>{helper && <span className="mt-1 text-sm text-on-surface-variant">{helper}</span>}</>;
                })()}
              </div>
            </div>
            <div className="flex shrink-0 flex-col items-end gap-2">
              {(() => {
                const status = getScheduledActivityStatus({ task: item, now: activityNow, timezone: timezone || dailyDay?.timezone || patientProfile?.timezone, activityDate: activityDate || dailyDay?.activityDate });
                const isSaving = pendingActivityIds.includes(String(item.id || item._id));
                return <button type="button" disabled={item.completed || status === 'upcoming' || isSaving} onClick={() => onToggleTask?.(item, true)} aria-pressed={Boolean(item.completed)} aria-label={`${item.completed ? t.activityStatusCompleted : t.markComplete}: ${item.title}`} className={`min-h-12 shrink-0 rounded-xl px-4 font-semibold disabled:cursor-default disabled:opacity-80 ${item.completed ? 'bg-primary text-on-primary' : 'bg-secondary-fixed text-on-secondary-fixed'}`}>
                  <span className="inline-flex items-center gap-2"><span className="material-symbols-outlined">{item.completed ? 'check_circle' : 'radio_button_unchecked'}</span>{isSaving ? t.saving : item.completed ? t.activityStatusCompleted : t.markComplete}</span>
                </button>;
              })()}
              {item.completed && allowUncomplete && <button type="button" onClick={() => onUndoTask?.(item)} className="min-h-9 rounded-lg border border-outline-variant px-3 text-xs font-semibold text-on-surface-variant">{t.undoCompletion}</button>}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
