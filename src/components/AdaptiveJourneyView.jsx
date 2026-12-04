import React, { useEffect, useMemo, useState } from 'react';
import { formatTranslation } from '../data/translations';
import { translateAdjustmentReason } from '../data/adjustmentReasonTranslation.js';
import SpeechReadButton from './SpeechReadButton';
import { api } from '../api/client';

const GAME_ICONS = { basket: 'shopping_basket', sequence: 'pattern', missing: 'visibility_off', recognition: 'psychology', difference: 'difference' };
const gameName = (gameId, t, fallback) => ({ basket: t.gameBasket, sequence: t.gameSequence, missing: t.gameMissing, recognition: t.gameRecognition, difference: t.gameDifference })[gameId] || fallback;
const domainName = (gameId, t, fallback) => ({ basket: t.domainBasket, sequence: t.domainSequence, missing: t.domainMissing, recognition: t.domainRecognition, difference: t.domainDifference })[gameId] || fallback;

function getSuggestion(game, t) {
  const level = game.currentLevel || 1;
  if (game.automaticAdjustmentEnabled === false) return t.automaticPaused;
  if (level === 5 && game.successfulSessionsInRow >= (game.adaptationConfig?.promoteAfter || 3)) return t.expertKeep;
  if (game.challengingSessionsInRow > 0 && level > 1) {
    const remaining = Math.max(1, (game.adaptationConfig?.lowerAfter || 2) - game.challengingSessionsInRow);
    return formatTranslation(t.moreChallenging, { count: remaining });
  }
  if (game.successfulSessionsInRow > 0 && level < 5) {
    const remaining = Math.max(1, (game.adaptationConfig?.promoteAfter || 3) - game.successfulSessionsInRow);
    return formatTranslation(t.moreSteady, { count: remaining });
  }
  if (level === 1) return t.beginGentle;
  return t.continueLevel;
}

function AccuracyTrend({ sessions, t }) {
  const recent = [...sessions].sort((a, b) => new Date(a.playedAt) - new Date(b.playedAt)).slice(-5);
  if (!recent.length) return <p className="mt-2 text-[13px] text-on-surface-variant">{t.noSessionsRecorded}</p>;
  return (
    <div aria-label={`${t.accuracyTrend}: ${recent.map((session) => `${Math.round(session.accuracy)}${t.percent}`).join(', ')}`} className="mt-3 flex h-16 items-end gap-2" role="img">
      {recent.map((session, index) => (
        <div className="flex h-full flex-1 flex-col items-center justify-end gap-1" key={session.id || session._id || `${session.playedAt}-${index}`}>
          <span className="text-[11px] text-on-surface-variant">{Math.round(session.accuracy)}%</span>
          <div className="w-full rounded-t-md bg-primary/75" style={{ height: `${Math.max(8, session.accuracy)}%` }} />
        </div>
      ))}
    </div>
  );
}

function GameJourneyCard({ game, sessions, onSaveLevel, onToggleAutomatic, saving, t, playAudioPrompt }) {
  const [pendingLevel, setPendingLevel] = useState(game.currentLevel || 1);
  const currentLevel = game.currentLevel || 1;
  const levelNames = [t.levelName1, t.levelName2, t.levelName3, t.levelName4, t.levelName5];
  const levelName = (level) => levelNames[level - 1] || t.levelName1;
  const recentSessions = sessions.filter((session) => session.gameId === game.gameId && session.level === currentLevel).slice(0, 5);
  const latestSession = recentSessions[0];
  const levelSteps = Array.from({ length: 5 }, (_, index) => index + 1);
  const currentSuccessful = game.successfulSessionsInRow || 0;
  const currentRequired = game.adaptationConfig?.promoteAfter || 3;

  return (
    <article className="rounded-[24px] border border-primary/10 bg-surface-container-lowest p-5 shadow-sm sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="flex items-center gap-3">
          <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-primary/10 text-primary"><span className="material-symbols-outlined text-[25px]">{GAME_ICONS[game.gameId] || 'extension'}</span></span>
          <div><h2 className="font-headline-sm text-[20px] text-on-surface">{gameName(game.gameId, t, game.gameName)}</h2><p className="text-[13px] text-on-surface-variant">{domainName(game.gameId, t, game.cognitiveDomain)}</p></div>
        </div>
        <span className={`rounded-full px-3 py-1.5 text-[12px] font-semibold ${game.automaticAdjustmentEnabled === false ? 'bg-surface-container-high text-on-surface-variant' : 'bg-primary-fixed text-on-primary-fixed-variant'}`}>
          {game.automaticAdjustmentEnabled === false ? t.automaticChangesPaused : t.automaticChangesOn}
        </span>
      </div>

      <div className="mt-5 rounded-2xl bg-surface-container-low p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div><p className="text-[12px] text-on-surface-variant">{t.currentDifficulty}</p><p className="font-headline-sm text-[20px] text-primary">{t.level} {currentLevel} · {levelName(currentLevel)}</p></div>
          <p className="text-right text-[12px] text-on-surface-variant">{t.previousLevel}<br /><strong className="text-[14px] text-on-surface">{t.level} {game.previousLevel || currentLevel} · {levelName(game.previousLevel || currentLevel)}</strong></p>
        </div>
        <div aria-label={`${t.journeyTitle}. ${t.currentLevel} ${currentLevel} of 5.`} className="mt-4 grid grid-cols-5 gap-2" role="img">
          {levelSteps.map((level) => (
            <div className="flex flex-col items-center gap-1.5" key={level}>
              <span className={`flex h-8 w-8 items-center justify-center rounded-full text-[13px] font-bold ${level < currentLevel && game.completedLevels?.includes(level) ? 'bg-primary/25 text-primary' : level === currentLevel ? 'bg-primary text-on-primary ring-4 ring-primary/15' : 'bg-surface-container-high text-on-surface-variant'}`}>{game.completedLevels?.includes(level) ? '✓' : level}</span>
              <span className="text-center text-[10px] leading-tight text-on-surface-variant sm:text-[11px]">{levelName(level)}</span>
            </div>
          ))}
        </div>
        <div className="mt-3 flex items-center justify-between gap-2 text-[12px] text-on-surface-variant">
          <span>{formatTranslation(t.levelProgressSessions, { completed: currentSuccessful, required: currentRequired })}</span>
          <span>{game.overallProgress || 0}%</span>
        </div>
      </div>

      <div className="mt-4 grid gap-4 sm:grid-cols-2">
        <div className="rounded-2xl border border-primary/10 p-4">
          <p className="text-[12px] font-semibold text-on-surface-variant">{t.historicalSessions}</p>
          <p className="mt-1 font-headline-sm text-[24px] text-on-surface">{game.totalSessions || 0}</p>
          <p className="mt-2 text-[12px] font-semibold text-on-surface-variant">{t.recentAccuracy}</p>
          <AccuracyTrend sessions={recentSessions} t={t} />
        </div>
        <div className="rounded-2xl border border-primary/10 p-4">
          <p className="text-[12px] font-semibold text-on-surface-variant">{t.nextChallenge}</p>
          <div className="mt-1 flex items-start justify-between gap-2"><p className="text-[14px] leading-5 text-on-surface">{getSuggestion(game, t)}</p><SpeechReadButton label={t.noVoiceLabel} playAudioPrompt={playAudioPrompt} text={`${gameName(game.gameId, t, game.gameName)}. ${t.nextChallenge}. ${getSuggestion(game, t)}`} /></div>
          <p className="mt-4 text-[12px] font-semibold text-on-surface-variant">{t.latestSessionNote}</p>
          <p className="mt-1 text-[13px] leading-5 text-on-surface-variant">{translateAdjustmentReason(latestSession?.adjustmentReason, t)}</p>
        </div>
      </div>

      <div className="mt-4 border-t border-primary/10 pt-4">
        <h3 className="font-label-md text-[15px] text-on-surface">{t.caregiverControls}</h3>
        <div className="mt-3 flex flex-col gap-3 sm:flex-row sm:items-end">
          <label className="flex-1 text-[13px] font-semibold text-on-surface-variant">{t.setDifficulty}
            <select className="mt-1 min-h-12 w-full rounded-xl border border-outline-variant bg-surface px-3 text-[15px] text-on-surface" onChange={(event) => setPendingLevel(Number(event.target.value))} value={pendingLevel}>
              {levelNames.map((name, index) => <option key={name} value={index + 1}>{t.level} {index + 1} · {name}</option>)}
            </select>
          </label>
          <button className="min-h-12 rounded-xl bg-primary px-4 font-label-md text-on-primary disabled:opacity-50" disabled={saving || pendingLevel === currentLevel} onClick={() => onSaveLevel(game.gameId, pendingLevel)} type="button">{saving ? t.savingLevel : t.saveLevel}</button>
          <button className="min-h-12 rounded-xl border border-primary/25 px-4 font-label-md text-primary hover:bg-primary/5 disabled:opacity-50" disabled={saving} onClick={() => onToggleAutomatic(game.gameId, game.automaticAdjustmentEnabled === false)} type="button">{game.automaticAdjustmentEnabled === false ? t.resumeAutomatic : t.pauseAutomatic}</button>
        </div>
      </div>
    </article>
  );
}

function LevelProgressHistory({ gameProgressList, levelProgress, t, language }) {
  const locale = language === 'Assamese' ? 'as-IN' : language === 'Hindi' ? 'hi-IN' : 'en-IN';
  const levelNames = [t.levelName1, t.levelName2, t.levelName3, t.levelName4, t.levelName5];
  const formatDate = (value) => value ? new Intl.DateTimeFormat(locale, { dateStyle: 'medium' }).format(new Date(value)) : '—';
  const labelFor = (record, level, currentLevel) => record?.completionDate ? t.levelCompleted : level === currentLevel ? t.levelActive : t.levelLocked;

  return (
    <section className="mb-6 rounded-[24px] border border-primary/10 bg-surface-container-lowest p-5 shadow-sm sm:p-6">
      <div className="mb-4"><h2 className="font-headline-sm text-[21px] text-on-surface">{t.levelJourneyHistory}</h2><p className="text-[13px] text-on-surface-variant">{t.levelJourneyDescription}</p></div>
      <div className="space-y-5">
        {gameProgressList.map((game) => {
          const rows = levelProgress.filter((record) => record.gameId === game.gameId).sort((a, b) => a.level - b.level);
          return <article key={game.gameId} className="rounded-2xl bg-surface-container-low p-4">
            <h3 className="mb-3 font-semibold text-on-surface">{gameName(game.gameId, t, game.gameName)}</h3>
            <ol className="space-y-2">
              {Array.from({ length: 5 }, (_, index) => index + 1).map((level) => {
                const record = rows.find((item) => item.level === level);
                const complete = Boolean(record?.completionDate);
                const active = level === game.currentLevel;
                return <li key={level} className="rounded-xl border border-outline-variant/30 bg-surface-container-lowest p-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2"><span className={`flex h-7 w-7 items-center justify-center rounded-full text-xs font-bold ${complete ? 'bg-primary/15 text-primary' : active ? 'bg-secondary-fixed text-on-secondary-fixed' : 'bg-surface-container-high text-on-surface-variant'}`}>{complete ? '✓' : level}</span><strong className="text-sm text-on-surface">{t.level} {level} · {levelNames[level - 1]}</strong></div>
                    <span className="text-xs font-semibold text-on-surface-variant">{labelFor(record, level, game.currentLevel)}</span>
                  </div>
                  <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-on-surface-variant">
                    <span>{t.levelProgress}: {record?.progressPercentage ?? 0}%</span>
                    <span>{t.sessionsInLevel}: {record?.sessionsPlayed ?? 0}</span>
                    {record?.startDate && <span>{t.levelStartDate}: {formatDate(record.startDate)}</span>}
                    {record?.averageAccuracy != null && <span>{t.averageAccuracy}: {record.averageAccuracy}%</span>}
                    {record?.completionDate && <span>{t.levelCompletionDate}: {formatDate(record.completionDate)}</span>}
                  </div>
                  {complete && <details className="mt-2 rounded-lg bg-surface-container-low p-3 text-sm">
                    <summary className="cursor-pointer font-semibold text-primary">{t.viewLevelReport}</summary>
                    <p className="mt-2 text-on-surface-variant">{formatTranslation(t.levelRecordSummary, { sessions: record.sessionsPlayed || 0, passed: record.completedSessions || 0, accuracy: record.averageAccuracy == null ? t.notRecorded : `${record.averageAccuracy}${t.percent}` })}</p>
                    {record.averageResponseTime != null && <p className="mt-1 text-xs text-on-surface-variant">{t.averageResponseTime}: {record.averageResponseTime} {t.responseSeconds}</p>}
                    <p className="mt-1 text-xs text-on-surface-variant">{t.sourceSessionCount}: {record.sourceSessionIds?.length || 0}</p>
                  </details>}
                  {!complete && active && <p className="mt-2 text-xs text-on-surface-variant">{formatTranslation(t.levelProgressSessions, { completed: game.successfulSessionsInRow || 0, required: game.adaptationConfig?.promoteAfter || 3 })}</p>}
                </li>;
              })}
            </ol>
          </article>;
        })}
      </div>
    </section>
  );
}

export default function AdaptiveJourneyView({ patientId, dailyGameProgress = [], gameProgressList = [], recentSessions = [], adjustmentHistory = [], levelProgress = [], onSaveLevel, onToggleAutomatic, savingGameId, error = '', t, language, playAudioPrompt }) {
  const [dailySummaries, setDailySummaries] = useState([]);
  const [selectedDate, setSelectedDate] = useState('');
  useEffect(() => {
    let cancelled = false;
    if (!patientId) return undefined;
    api.getPatientDailySummaries(patientId).then(({ summaries = [] }) => {
      if (cancelled) return;
      const ordered = [...summaries].sort((a, b) => b.activityDate.localeCompare(a.activityDate));
      setDailySummaries(ordered);
      setSelectedDate((current) => ordered.some((item) => item.activityDate === current) ? current : ordered[0]?.activityDate || '');
    }).catch(() => { if (!cancelled) setDailySummaries([]); });
    return () => { cancelled = true; };
  }, [patientId]);
  const selectedDailySummary = dailySummaries.find((item) => item.activityDate === selectedDate);
  const selectedGameProgress = selectedDailySummary?.dailyGameProgress || dailyGameProgress;
  const locale = language === 'Assamese' ? 'as-IN' : language === 'Hindi' ? 'hi-IN' : 'en-IN';
  const sortedHistory = useMemo(() => [...adjustmentHistory].sort((a, b) => new Date(b.adjustedAt) - new Date(a.adjustedAt)), [adjustmentHistory]);
  return (
    <section className="animate-entrance pb-20 pt-3">
      <div className="mb-6 rounded-[28px] bg-gradient-to-br from-primary to-primary-container p-6 text-on-primary shadow-lg sm:p-8">
        <div className="mb-3 inline-flex items-center gap-2 rounded-full bg-white/15 px-3 py-1.5 text-[13px] font-semibold"><span className="material-symbols-outlined text-[18px]">route</span> {t.journeyEyebrow}</div>
        <h1 className="font-headline-lg text-[32px] sm:text-[38px]">{t.journeyTitle}</h1>
        <p className="mt-2 max-w-3xl text-[15px] leading-6 text-white/85">{t.journeyDescription}</p>
        <p className="mt-3 inline-flex items-center gap-2 text-[13px] text-white/85"><span className="material-symbols-outlined text-[18px]">favorite</span> {t.noDiagnosis}</p>
      </div>

      {error && <p aria-live="polite" className="mb-5 rounded-xl bg-error-container px-4 py-3 text-[14px] text-on-error-container">{error}</p>}

      <section className="mb-6 rounded-[24px] border border-primary/10 bg-surface-container-lowest p-5 shadow-sm sm:p-6">
        <div className="flex flex-wrap items-end justify-between gap-3"><div><h2 className="font-headline-sm text-[21px] text-on-surface">{t.dailyGameProgress}</h2><p className="text-sm text-on-surface-variant">{t.journeyDailyHistoryDescription}</p></div>
          <label className="text-sm font-semibold text-on-surface-variant">{t.selectActivityDate}<select className="mt-1 block min-h-11 rounded-xl border border-outline-variant bg-surface px-3 text-on-surface" value={selectedDate} onChange={(event) => setSelectedDate(event.target.value)} disabled={!dailySummaries.length}><option value="">{dailySummaries.length ? t.selectActivityDate : t.noArchivedDays}</option>{dailySummaries.map((item) => { const [year, month, day] = item.activityDate.split('-').map(Number); return <option key={item.activityDate} value={item.activityDate}>{new Intl.DateTimeFormat(locale, { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' }).format(new Date(Date.UTC(year, month - 1, day, 12)))}</option>; })}</select></label>
        </div>
        {selectedGameProgress.length ? <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">{selectedGameProgress.map((game) => <article key={game.gameId} className="rounded-2xl bg-surface-container-low p-4"><h3 className="font-semibold text-on-surface">{gameName(game.gameId, t, game.gameName)}</h3><p className="mt-1 text-sm text-on-surface-variant">{t.dailyGameLevel}: {t.level} {game.levelReached || game.currentLevel || 1} · {Number(game.progressPercentage || 0)}%</p><p className="text-sm text-on-surface-variant">{t.dailyGameSessions}: {game.completedSessions || 0}{game.expertLevelCompleted ? ` · ${t.dailyExpertCompleted}` : ''}</p>{game.levelHistory?.filter((entry) => entry.completed || entry.completedSessions > 0).map((entry) => <p key={entry.level} className="mt-1 text-xs text-on-surface-variant">{t.level} {entry.level}: {entry.progressPercentage || 0}% · {entry.completedSessions || 0} {t.sessions}{entry.completed ? ` · ${t.levelCompleted}` : ''}</p>)}</article>)}</div> : <p className="mt-4 rounded-xl bg-surface-container-low p-4 text-sm text-on-surface-variant">{t.dailyGameNoRecord}</p>}
      </section>

      <div className="mb-6 grid gap-4 md:grid-cols-2">
        {gameProgressList.map((game) => <GameJourneyCard key={game.gameId} game={game} onSaveLevel={onSaveLevel} onToggleAutomatic={onToggleAutomatic} saving={savingGameId === game.gameId} sessions={recentSessions} t={t} playAudioPrompt={playAudioPrompt} />)}
      </div>

      <LevelProgressHistory gameProgressList={gameProgressList} levelProgress={levelProgress} t={t} language={language} />

      <section className="rounded-[24px] border border-primary/10 bg-surface-container-lowest p-5 shadow-sm sm:p-6">
        <div className="flex items-center gap-3"><span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-secondary-fixed text-secondary"><span className="material-symbols-outlined">history</span></span><div><h2 className="font-headline-sm text-[21px] text-on-surface">{t.difficultyHistory}</h2><p className="text-[13px] text-on-surface-variant">{t.adjustmentHistoryDescription}</p></div></div>
        {sortedHistory.length ? (
          <ol className="mt-4 space-y-3">
            {sortedHistory.map((entry) => (
              <li className="flex gap-3 rounded-2xl bg-surface-container-low p-4" key={entry._id || entry.id}>
                <span className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-primary/10 text-primary"><span className="material-symbols-outlined text-[19px]">{entry.adjustmentType === 'automatic' ? 'auto_awesome' : 'tune'}</span></span>
                <div className="min-w-0 flex-1"><div className="flex flex-wrap items-baseline justify-between gap-2"><p className="font-label-md text-[14px] text-on-surface">{gameName(entry.gameId, t, entry.gameId)}: {t.level} {entry.previousLevel} → {entry.currentLevel}</p><time className="text-[11px] text-on-surface-variant">{entry.adjustedAt ? new Intl.DateTimeFormat(locale, { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(entry.adjustedAt)) : ''}</time></div><p className="mt-1 text-[13px] leading-5 text-on-surface-variant">{translateAdjustmentReason(entry.reason, t)}</p><p className="mt-1 text-[11px] font-semibold uppercase tracking-wide text-primary">{entry.adjustmentType === 'automatic' ? t.automaticAdjustment : entry.adjustmentType === 'setting' ? t.caregiverSetting : t.caregiverAdjustment}</p></div>
              </li>
            ))}
          </ol>
        ) : <p className="mt-4 rounded-2xl bg-surface-container-low p-4 text-[14px] text-on-surface-variant">{t.noLevelChanges}</p>}
      </section>
    </section>
  );
}
