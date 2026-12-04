import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { api } from '../api/client';
import { formatTranslation } from '../data/translations';
import SpeechReadButton from './SpeechReadButton';
import DailyTrendView from './DailyTrendView';
import { getLocalDailySummaries } from '../services/offlineDailyStore';

const dateLabel = (value, language) => value ? new Intl.DateTimeFormat(language === 'Hindi' ? 'hi-IN' : language === 'Assamese' ? 'as-IN' : 'en-IN', { day: 'numeric', month: 'short', year: 'numeric' }).format(new Date(value)) : '—';
const numberLabel = (value, suffix = '', t) => Number.isFinite(Number(value)) ? `${Number(value).toFixed(Number.isInteger(Number(value)) ? 0 : 1)}${suffix}` : t.notRecorded;
const periodLabel = (insight, language) => `${dateLabel(insight.periodStart, language)} – ${dateLabel(insight.periodEnd, language)}`;
const reportName = (type, t) => ({ analysis: t.aiPerformance, recommendations: t.aiRecommendations, weekly_report: t.weeklyReport, monthly_report: t.monthlyReport, custom_report: t.customDateRange })[type] || t.aiPerformance;
const recommendationTypeLabel = (type, t) => ({ practice_game: t.practice, recent_game: t.game, challenge_variation: t.nextChallenge, maintain_difficulty: t.currentDifficulty, caregiver_review: t.caregiverView, routine_activity: t.routineTitle, daily_activity: t.dailyRoutineActivities })[type] || t.aiRecommendations;
const dailyDateLabel = (value, language) => {
  if (!value) return '—';
  const [year, month, day] = value.split('-').map(Number);
  return new Intl.DateTimeFormat(language === 'Hindi' ? 'hi-IN' : language === 'Assamese' ? 'as-IN' : 'en-IN', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' }).format(new Date(Date.UTC(year, month - 1, day, 12)));
};

function Metric({ label, value }) {
  return <div className="rounded-2xl bg-surface-container-low p-4"><p className="text-xs font-semibold uppercase tracking-wide text-on-surface-variant">{label}</p><p className="mt-1 text-xl font-bold text-on-surface">{value}</p></div>;
}

function SessionTrend({ points, field, label, t, language }) {
  const values = points.map((point) => Number(point[field])).filter(Number.isFinite);
  const max = Math.max(1, ...values);
  return <div className="mt-3"><p className="mb-1 text-xs font-bold uppercase text-on-surface-variant">{label}</p><div className="flex h-16 items-end gap-1 border-b border-outline-variant pb-1" role="img" aria-label={`${label} ${t.accuracyBySession}`}>{points.slice(-12).map((point, index) => { const value = Number(point[field]); return <div key={`${point.period}-${index}`} title={`${dateLabel(point.playedAt, language)}: ${numberLabel(value, field === 'accuracy' ? t.percent : ` ${t.responseSeconds}`, t)}`} className="flex-1 rounded-t-sm bg-primary/70" style={{ height: `${Number.isFinite(value) ? Math.max(5, value / max * 100) : 5}%` }} />; })}</div></div>;
}

export default function AIInsightsView({ patientId, patientName, timezone, onTaskAssigned, playAudioPrompt, t, language }) {
  const [history, setHistory] = useState([]);
  const [selected, setSelected] = useState(null);
  const [section, setSection] = useState('analysis');
  const [dailySummaries, setDailySummaries] = useState([]);
  const [dailySummaryError, setDailySummaryError] = useState('');
  const [levelReports, setLevelReports] = useState([]);
  const [levelReportsLoading, setLevelReportsLoading] = useState(true);
  const [levelReportsError, setLevelReportsError] = useState('');
  const [generatingLevelKey, setGeneratingLevelKey] = useState('');
  const [customStart, setCustomStart] = useState('');
  const [customEnd, setCustomEnd] = useState('');
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const refreshHistory = useCallback(async (preferredId) => {
    const { insights = [] } = await api.getPatientAIInsights(patientId, language);
    setHistory(insights);
    const targetId = preferredId || selected?._id || selected?.id;
    if (targetId) {
      const target = insights.find((item) => String(item._id || item.id) === String(targetId));
      if (target) {
        const { insight } = await api.getPatientAIInsight(patientId, targetId);
        setSelected(insight);
        return;
      }
    }
    if (insights.length) {
      const { insight } = await api.getPatientAIInsight(patientId, insights[0]._id || insights[0].id);
      setSelected(insight);
    } else setSelected(null);
  }, [patientId, selected, language]);

  useEffect(() => {
    let alive = true;
    api.getPatientAIInsights(patientId, language)
      .then(async ({ insights = [] }) => {
        if (!alive) return;
        setHistory(insights);
        if (insights.length) {
          const { insight } = await api.getPatientAIInsight(patientId, insights[0]._id || insights[0].id);
          if (alive) setSelected(insight);
        }
      })
      .catch(() => { if (alive) setError(t.insightLoadError); })
      .finally(() => { if (alive) setLoading(false); });
    return () => { alive = false; };
  }, [patientId, language, t.insightLoadError]);

  const refreshDailySummaries = useCallback(async () => {
    const localPromise = getLocalDailySummaries(patientId).catch(() => []);
    try {
      const [{ summaries = [] }, localSummaries] = await Promise.all([api.getPatientDailySummaries(patientId), localPromise]);
      const merged = new Map();
      for (const summary of [...localSummaries, ...summaries]) merged.set(summary.activityDate, summary);
      setDailySummaries([...merged.values()].sort((a, b) => b.activityDate.localeCompare(a.activityDate)));
      setDailySummaryError('');
    } catch {
      const localSummaries = await localPromise;
      setDailySummaries(localSummaries.sort((a, b) => b.activityDate.localeCompare(a.activityDate)));
      setDailySummaryError(localSummaries.length ? '' : t.dailySummaryLoadError);
    }
  }, [patientId, t.dailySummaryLoadError]);

  useEffect(() => {
    void refreshDailySummaries();
    window.addEventListener('online', refreshDailySummaries);
    return () => window.removeEventListener('online', refreshDailySummaries);
  }, [refreshDailySummaries]);

  const refreshLevelReports = useCallback(async () => {
    try {
      const journey = await api.getPatientJourney(patientId);
      setLevelReports((journey.levelProgress || []).filter((item) => item.completionDate).sort((a, b) => new Date(b.completionDate) - new Date(a.completionDate)));
      setLevelReportsError('');
    } catch {
      setLevelReportsError(t.levelReportsLoadError || t.insightLoadError);
    } finally {
      setLevelReportsLoading(false);
    }
  }, [patientId, t.levelReportsLoadError, t.insightLoadError]);

  useEffect(() => { void refreshLevelReports(); }, [refreshLevelReports]);

  const generate = async (reportType, force = false) => {
    setBusy(true);
    setError('');
    try {
      const payload = { reportType, force };
      if (reportType === 'custom_report') {
        if (!customStart || !customEnd) throw new Error(t.chooseBothDates);
        payload.startDate = customStart;
        payload.endDate = customEnd;
      }
      payload.language = language;
      const { insight } = await api.generatePatientAIInsight(patientId, payload);
      setSelected(insight);
      await refreshHistory(insight._id || insight.id);
    } catch {
      setError(t.analysisError);
    } finally { setBusy(false); }
  };

  const review = async (recommendation, status) => {
    if (!selected) return;
    setBusy(true);
    setError('');
    try {
      const { insight, assignedTask } = await api.reviewAIRecommendation(patientId, selected._id || selected.id, recommendation._id || recommendation.id, status);
      setSelected(insight);
      if (assignedTask) onTaskAssigned?.(assignedTask);
      await refreshHistory(insight._id || insight.id);
    } catch { setError(t.caregiverResponseError); }
    finally { setBusy(false); }
  };

  const generateLevelObservation = async (report) => {
    const key = `${report.gameId}:${report.level}`;
    setGeneratingLevelKey(key);
    setLevelReportsError('');
    try {
      const { levelProgress } = await api.generatePatientLevelObservation(patientId, report.gameId, report.level, language);
      setLevelReports((items) => items.map((item) => item.gameId === report.gameId && item.level === report.level ? levelProgress : item));
    } catch {
      setLevelReportsError(t.levelAIUnavailable);
    } finally {
      setGeneratingLevelKey('');
    }
  };

  const metrics = selected?.metrics || {};
  const games = metrics.games || [];
  const recommendations = selected?.recommendations || [];
  const levelComparisonGroups = [...new Set(levelReports.map((item) => item.gameId))].map((gameId) => ({
    gameId,
    gameName: levelReports.find((item) => item.gameId === gameId)?.gameName || gameId,
    reports: levelReports.filter((item) => item.gameId === gameId && item.averageAccuracy != null).sort((a, b) => a.level - b.level)
  })).filter((group) => group.reports.length > 0);
  const reports = useMemo(() => history.filter((item) => ['weekly_report', 'monthly_report', 'custom_report'].includes(item.reportType)), [history]);
  const retryType = selected?.reportType && selected.reportType !== 'recommendations'
    ? selected.reportType
    : section === 'analysis' ? 'analysis' : 'recommendations';

  if (loading) return <div className="rounded-3xl bg-surface-container-lowest p-8 text-center text-on-surface-variant">{t.loadingInsights}</div>;
  if (section === 'trends') return <DailyTrendView patientId={patientId} patientName={patientName} timezone={timezone} language={language} t={t} onBack={() => setSection('daily')} />;

  return (
    <div className="mx-auto max-w-7xl space-y-6 pb-28 pt-2 print:max-w-none print:pb-0">
      <header className="rounded-3xl border border-primary/15 bg-surface-container-lowest p-6 shadow-sm print:border-0 print:p-0 print:shadow-none">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div><p className="text-sm font-bold uppercase tracking-wider text-primary">YAADRA</p><h1 className="mt-1 text-3xl font-bold text-on-surface">{t.aiInsightsTitle}</h1><p className="mt-2 text-on-surface-variant">{formatTranslation(t.aiSubtitle, { name: patientName })}</p></div>
          <div className="flex flex-wrap gap-2 print:hidden">
            <button disabled={busy} onClick={() => setSection('trends')} className="min-h-11 rounded-xl bg-secondary-fixed px-4 font-semibold text-on-secondary-fixed">{t.trendAnalysisProgress}</button>
            <button disabled={busy} onClick={() => window.print()} className="min-h-11 rounded-xl border border-outline-variant px-4 font-semibold text-on-surface hover:bg-surface-container-low">{t.aiPrint}</button>
            <button disabled={busy} onClick={() => generate(retryType, true)} className="min-h-11 rounded-xl bg-primary px-4 font-semibold text-on-primary disabled:opacity-50">{busy ? t.working : t.retryGeneration}</button>
          </div>
        </div>
        <div className="mt-5 flex flex-wrap gap-2 print:hidden" role="tablist" aria-label={t.allSections}>
          <button role="tab" aria-selected={section === 'daily'} onClick={() => setSection('daily')} className={`min-h-11 rounded-full px-4 font-semibold ${section === 'daily' ? 'bg-primary text-on-primary' : 'bg-surface-container-low text-on-surface-variant'}`}>{t.dailyHighlights}</button>
          {[["analysis", t.aiPerformance], ["reports", t.aiReports], ["recommendations", t.aiRecommendations], ["levels", t.levelWiseAI]].map(([key, label]) => <button key={key} role="tab" aria-selected={section === key} onClick={() => setSection(key)} className={`min-h-11 rounded-full px-4 font-semibold ${section === key ? 'bg-primary text-on-primary' : 'bg-surface-container-low text-on-surface-variant'}`}>{label}</button>)}
        </div>
      </header>

      {error && <div role="alert" className="flex items-start justify-between gap-3 rounded-2xl bg-error-container p-4 text-on-error-container"><p>{error}</p><SpeechReadButton label={t.noVoiceLabel} playAudioPrompt={playAudioPrompt} text={error} /></div>}
      {selected?.generationMode === 'data_fallback' && <div className="rounded-2xl border border-secondary/20 bg-secondary-fixed/30 p-4 text-on-surface"><strong>{t.fallbackMode}</strong> {selected.fallbackReason || t.fallbackReason}</div>}

      {section === 'analysis' && <section className="space-y-5" aria-label={t.aiPerformance}>
        <div className="rounded-3xl bg-surface-container-lowest p-5 shadow-sm"><div className="mb-4 flex flex-wrap items-end justify-between gap-2"><div><h2 className="text-xl font-bold">{t.aiPerformance}</h2><p className="text-sm text-on-surface-variant">{selected ? `${reportName(selected.reportType, t)} · ${periodLabel(selected, language)}` : t.generateAnalysis}</p></div><button className="min-h-11 rounded-xl bg-primary px-4 font-semibold text-on-primary print:hidden" disabled={busy} onClick={() => generate('analysis')}>{t.analyze30}</button></div>
        {selected ? <><div className="flex items-start justify-between gap-3 rounded-2xl bg-primary/5 p-4"><p className="flex-1 leading-relaxed">{selected.summary}</p><SpeechReadButton label={t.noVoiceLabel} playAudioPrompt={playAudioPrompt} text={selected.summary} /></div><div className="mt-4 grid grid-cols-2 gap-3 md:grid-cols-4"><Metric label={t.gamesPlayed} value={metrics.totalGamesPlayed ?? '—'} /><Metric label={t.savedSessions} value={metrics.totalSessions ?? '—'} /><Metric label={t.completedSessions} value={metrics.completedSessions ?? '—'} /><Metric label={t.averageAccuracy} value={numberLabel(metrics.averageAccuracy, t.percent, t)} /><Metric label={t.averageResponseTime} value={numberLabel(metrics.averageResponseTime, ` ${t.responseSeconds}`, t)} /><Metric label={t.activityTime} value={numberLabel(metrics.totalRecordedActivitySeconds, ` ${t.responseSeconds}`, t)} /><Metric label={t.correctAnswers} value={metrics.correctAnswers ?? t.notRecorded} /><Metric label={t.incorrectAnswers} value={metrics.incorrectAnswers ?? t.notRecorded} /></div>
            {metrics.accuracyTrend?.length > 0 && <div className="mt-5 grid gap-4 rounded-2xl border border-outline-variant/50 p-4 md:grid-cols-2"><SessionTrend points={metrics.accuracyTrend} field="accuracy" label={t.accuracyTrend} t={t} language={language} /><SessionTrend points={metrics.accuracyTrend} field="responseTime" label={t.responseTrend} t={t} language={language} /></div>}
            {selected.observations?.length > 0 && <div className="mt-5 space-y-3"><h3 className="font-bold">{t.aiObservations} <span className="font-normal text-on-surface-variant">{t.measuredInterpretations}</span></h3>{selected.observations.map((item, index) => <article key={`${item.evidenceId}-${index}`} className="rounded-2xl border border-outline-variant/50 p-4"><h4 className="font-bold">{item.gameName || t.recordedActivity}</h4><p className="mt-1 text-sm text-on-surface-variant">{t.recorded} {item.evidence}</p><p className="mt-2">{item.interpretation}</p></article>)}</div>}
          </> : <p className="text-on-surface-variant">{t.noAnalysis}</p>}
        </div>
        {selected && <div className="space-y-4"><h2 className="text-xl font-bold">{t.gameHistory}</h2><div className="grid gap-4 lg:grid-cols-2">{games.map((game) => { const gameObservations = (selected.observations || []).filter((item) => item.gameId === game.gameId); const translatedName = ({ basket: t.gameBasket, sequence: t.gameSequence, missing: t.gameMissing, recognition: t.gameRecognition, difference: t.gameDifference })[game.gameId] || game.gameName; return <article key={game.gameId} className="rounded-3xl border border-primary/10 bg-surface-container-lowest p-5 shadow-sm"><div className="flex items-start justify-between gap-3"><div><h3 className="text-lg font-bold">{translatedName}</h3><p className="text-sm text-on-surface-variant">{game.sessions} · {t.sessions} · {t.level} {game.currentDifficulty ?? t.notRecorded}</p></div><span className="rounded-full bg-primary/10 px-3 py-1 font-bold text-primary">{numberLabel(game.accuracy, t.percent, t)} {t.avg}</span></div><div className="mt-4 grid grid-cols-2 gap-2 text-sm"><p>{t.latestScoreLabel} <strong>{numberLabel(game.latestScore, t.percent, t)}</strong></p><p>{t.responseTime} <strong>{numberLabel(game.averageResponseTime, ` ${t.responseSeconds}`, t)}</strong></p><p>{t.correct} <strong>{game.correctAnswers ?? t.notRecorded}</strong></p><p>{t.incorrect} <strong>{game.incorrectAnswers ?? t.notRecorded}</strong></p><p>{t.attempts} <strong>{game.attempts ?? t.notRecorded}</strong></p><p>{t.lastPlayed} <strong>{dateLabel(game.latestPlayedAt, language)}</strong></p></div>{game.accuracyTrend?.length > 0 && <div className="mt-3 grid gap-2 sm:grid-cols-2"><SessionTrend points={game.accuracyTrend} field="accuracy" label={t.accuracy} t={t} language={language} /><SessionTrend points={game.accuracyTrend} field="responseTime" label={t.responseTime} t={t} language={language} /></div>}{gameObservations.map((item, index) => <div key={`${item.evidenceId}-${index}`} className="mt-3 flex items-start justify-between gap-3 rounded-xl bg-primary/5 p-3 text-sm"><div><p><strong>{t.aiObservation}</strong> {item.interpretation}</p><p className="mt-1 text-on-surface-variant">{t.recordedEvidence} {item.evidence}</p></div><SpeechReadButton label={t.noVoiceLabel} playAudioPrompt={playAudioPrompt} text={`${t.aiObservation} ${item.interpretation}. ${t.recordedEvidence} ${item.evidence}`} /></div>)}</article>; })}</div></div>}
        {selected && <div className="rounded-2xl border border-secondary/30 bg-secondary-fixed/20 p-4"><h3 className="font-bold">{t.notTracked}</h3><ul className="mt-2 list-disc space-y-1 pl-5 text-sm">{(selected.unavailableMetrics || []).map((item) => <li key={item}>{item}</li>)}<li>{t.abandonedUnavailable}</li></ul></div>}
      </section>}

      {section === 'levels' && <section className="space-y-5" aria-label={t.levelWiseAI}>
        <div className="rounded-3xl bg-surface-container-lowest p-5 shadow-sm">
          <h2 className="text-2xl font-bold">{t.levelWiseAI}</h2>
          <p className="mt-1 text-sm text-on-surface-variant">{t.levelWiseAIDescription} {t.aiRecordedDisclaimer}</p>
          {levelReportsError && <p role="alert" className="mt-3 rounded-xl bg-error-container p-3 text-sm text-on-error-container">{levelReportsError}</p>}
          {levelReportsLoading ? <p className="mt-4 text-on-surface-variant">{t.loadingInsights}</p>
            : !levelReports.length ? <p className="mt-4 rounded-2xl bg-surface-container-low p-4 text-on-surface-variant">{t.levelNoReports}</p>
              : <>
                {levelComparisonGroups.length > 0 && <div className="mt-4 grid gap-4 md:grid-cols-2">
                  {levelComparisonGroups.map((group) => <section key={group.gameId} className="rounded-2xl bg-surface-container-low p-4">
                    <h3 className="font-semibold">{t.levelComparison}: {({ basket: t.gameBasket, sequence: t.gameSequence, missing: t.gameMissing, recognition: t.gameRecognition, difference: t.gameDifference })[group.gameId] || group.gameName}</h3>
                    <div className="mt-3 flex h-32 items-end gap-3 border-b border-outline-variant pb-1" role="img" aria-label={`${t.levelComparison}: ${group.reports.map((item) => `${t.level} ${item.level} ${item.averageAccuracy}%`).join(', ')}`}>
                      {group.reports.map((report) => <div className="flex h-full flex-1 flex-col items-center justify-end gap-1" key={`${report.gameId}:${report.level}`} title={`${t.level} ${report.level}: ${report.averageAccuracy}%`}>
                        <span className="text-xs font-semibold text-on-surface-variant">{report.averageAccuracy}%</span>
                        <div className="w-full max-w-14 rounded-t-md bg-primary/75" style={{ height: `${Math.max(6, report.averageAccuracy)}%` }} />
                        <span className="text-xs text-on-surface-variant">{t.level} {report.level}</span>
                      </div>)}
                    </div>
                  </section>)}
                </div>}
                <div className="mt-4 space-y-4">{levelReports.map((report) => {
                  const key = `${report.gameId}:${report.level}`;
                  const gameLabel = ({ basket: t.gameBasket, sequence: t.gameSequence, missing: t.gameMissing, recognition: t.gameRecognition, difference: t.gameDifference })[report.gameId] || report.gameName;
                  const observationReady = report.aiObservation?.status === 'ready' && (!report.aiObservation.language || report.aiObservation.language === language);
                  const observationUnavailable = report.aiObservation?.status === 'unavailable' && (!report.aiObservation.language || report.aiObservation.language === language);
                  const observationGenerating = report.aiObservation?.status === 'generating';
                  const fallbackSummary = formatTranslation(t.levelRecordSummary, { sessions: report.sessionsPlayed || 0, passed: report.completedSessions || 0, accuracy: report.averageAccuracy == null ? t.notRecorded : `${report.averageAccuracy}${t.percent}` });
                  return <article key={key} className="rounded-2xl border border-primary/10 bg-surface-container-low p-4">
                    <div className="flex flex-wrap items-start justify-between gap-3"><div><h3 className="text-lg font-bold">{gameLabel} · {t.level} {report.level} – {t.levelCompleted}</h3><p className="text-xs text-on-surface-variant">{t.levelStartDate}: {dateLabel(report.startDate, language)} · {t.levelReportDate}: {dateLabel(report.completionDate, language)}</p></div><span className="rounded-full bg-primary/10 px-3 py-1 font-bold text-primary">100%</span></div>
                    <div className="mt-3 grid grid-cols-2 gap-2 md:grid-cols-4"><Metric label={t.sessionsInLevel} value={report.sessionsPlayed ?? 0} /><Metric label={t.completedSessions} value={report.completedSessions ?? 0} /><Metric label={t.averageAccuracy} value={report.averageAccuracy == null ? t.notRecorded : `${report.averageAccuracy}${t.percent}`} /><Metric label={t.averageResponseTime} value={report.averageResponseTime == null ? t.notRecorded : `${report.averageResponseTime} ${t.responseSeconds}`} /></div>
                    <div className="mt-3 rounded-xl bg-surface-container-lowest p-3"><p className="font-semibold">{t.mainHighlights}</p><p className="mt-1 text-sm text-on-surface-variant">{fallbackSummary}</p><p className="mt-2 text-xs text-on-surface-variant">{t.sourceSessionCount}: {report.sourceSessionIds?.length || 0}</p></div>
                    <div className="mt-3 rounded-xl border border-outline-variant/40 bg-surface-container-lowest p-3"><p className="font-semibold">{observationReady ? t.levelAIObservation : t.recordedLevelSummary}</p><p className="mt-1 text-sm text-on-surface-variant">{observationReady ? report.aiObservation.text : fallbackSummary}</p>{observationUnavailable && <p className="mt-2 text-xs text-on-surface-variant">{t.levelAIUnavailable}</p>}{observationGenerating ? <p className="mt-3 text-sm text-on-surface-variant">{t.working}</p> : !observationReady && <button className="mt-3 min-h-10 rounded-lg bg-primary px-3 text-sm font-semibold text-on-primary disabled:opacity-50 print:hidden" disabled={generatingLevelKey === key} onClick={() => generateLevelObservation(report)} type="button">{generatingLevelKey === key ? t.working : t.generateLevelObservation}</button>}</div>
                  </article>;
                })}</div>
              </>}
        </div>
      </section>}

      {section === 'daily' && <section className="space-y-4" aria-label={t.dailyHighlights}>
        <div className="flex flex-wrap items-center justify-between gap-3"><div><h2 className="text-2xl font-bold">{t.dailyHighlights}</h2><p className="text-sm text-on-surface-variant">{t.dailyHighlightsDescription}</p></div><div className="flex gap-2"><button type="button" onClick={refreshDailySummaries} className="min-h-11 rounded-xl border border-outline-variant px-4 font-semibold">{t.commonTryAgain}</button><button type="button" onClick={() => setSection('trends')} className="min-h-11 rounded-xl bg-primary px-4 font-semibold text-on-primary">{t.trendAnalysisProgress}</button></div></div>
        {dailySummaryError && <p role="alert" className="rounded-xl bg-error-container p-4 text-on-error-container">{dailySummaryError}</p>}
        {!dailySummaries.length ? <div className="rounded-3xl bg-surface-container-lowest p-6 text-on-surface-variant">{t.noArchivedDays}</div> : dailySummaries.map((summary) => {
          const observation = summary.aiObservation?.translations?.[language] || summary.aiObservation?.text || '';
          return <article key={`${summary.activityDate}:${summary._id || summary.id}`} className="rounded-3xl border border-primary/10 bg-surface-container-lowest p-5 shadow-sm">
            <div className="flex flex-wrap items-start justify-between gap-3"><div><h3 className="text-lg font-bold">{dailyDateLabel(summary.activityDate, language)}</h3><p className="text-xs text-on-surface-variant">{summary.timezone || 'Asia/Kolkata'}{summary.syncStatus === 'pending_sync' ? ` · ${t.archivePendingSync}` : ''}</p></div><div className="rounded-full bg-primary/10 px-4 py-2 font-bold text-primary">{Number.isFinite(summary.dailyProgressPercentage) ? `${summary.dailyProgressPercentage}%` : '—'}</div></div>
            <div className="mt-4 grid grid-cols-2 gap-3 md:grid-cols-4"><Metric label={t.dailyProgress} value={Number.isFinite(summary.dailyProgressPercentage) ? `${summary.dailyProgressPercentage}%` : t.metricNotRecorded} /><Metric label={t.activitiesCompleted} value={`${summary.completedActivitiesCount ?? '—'} / ${summary.plannedActivitiesCount ?? '—'}`} /><Metric label={t.gamesPlayed} value={summary.gamesPlayed ?? 0} /><Metric label={t.completedGameSessions} value={summary.completedGameSessions ?? 0} />{summary.totalActivityDurationSeconds != null && <Metric label={t.activityDuration} value={`${Math.round(summary.totalActivityDurationSeconds / 60)} ${t.minutes}`} />}</div>
            <div className="mt-4 rounded-2xl bg-primary/5 p-4"><p><strong>{t.mainHighlights}</strong> {summary.mainHighlights?.length ? summary.mainHighlights.slice(0, 3).join(' · ') : t.noHighlightsRecorded}</p><p className="mt-2"><strong>{t.aiObservation}</strong> {observation || (summary.aiObservation?.status === 'pending' || summary.aiObservation?.status === 'generating' ? t.aiObservationPending : t.noObservationAvailable)}</p></div>
            {summary.dailyGameProgress?.length > 0 && <details className="mt-3 rounded-2xl bg-surface-container-low p-4"><summary className="cursor-pointer font-semibold">{t.dailyGameProgress}</summary><div className="mt-3 grid gap-2 md:grid-cols-2">{summary.dailyGameProgress.map((game) => {
              const gameName = ({ basket: t.gameBasket, sequence: t.gameSequence, missing: t.gameMissing, recognition: t.gameRecognition, difference: t.gameDifference })[game.gameId] || game.gameName;
              const levelLabel = t[`levelName${game.currentLevel}`] || `${t.level} ${game.currentLevel}`;
              return <article key={game.gameId} className="rounded-xl bg-surface-container-lowest p-3"><h4 className="font-bold">{gameName}</h4><p className="mt-1 text-sm">{t.dailyGameLevel}: {t.level} {game.levelReached || game.currentLevel} · {levelLabel} · {Number(game.progressPercentage || 0)}%</p><p className="text-sm text-on-surface-variant">{t.dailyGameSessions}: {game.completedSessions || 0}{game.expertLevelCompleted ? ` · ${t.dailyExpertCompleted}` : ''}</p>{game.levelHistory?.length > 0 && <ul className="mt-2 space-y-1 text-xs text-on-surface-variant">{game.levelHistory.filter((item) => item.completedSessions > 0 || item.completed).map((item) => <li key={item.level}>{t.level} {item.level}: {Number(item.progressPercentage || 0)}% · {item.completedSessions || 0} {t.sessions}{item.completed ? ` · ${t.levelCompleted}` : ''}</li>)}</ul>}</article>;
            })}</div></details>}
            <details className="mt-3 rounded-2xl bg-surface-container-low p-4"><summary className="cursor-pointer font-semibold">{t.reviewDayDetails}</summary><div className="mt-3 space-y-3"><p>{t.sourceRecords}: {(summary.sourceSessionIds?.length || 0) + (summary.sourceActivityCompletionIds?.length || 0)}</p>{summary.gamePerformanceSummary?.length > 0 ? <div className="grid gap-2 md:grid-cols-2">{summary.gamePerformanceSummary.map((game) => <div key={game.gameId} className="rounded-xl bg-surface-container-lowest p-3"><strong>{game.gameName}</strong><p>{t.gamesPlayed}: {game.sessions} · {t.completedGameSessions}: {game.completedSessions}</p><p>{t.accuracy}: {game.averageAccuracy == null ? t.metricNotRecorded : `${game.averageAccuracy}%`} · {t.responseTime}: {game.averageResponseTime == null ? t.metricNotRecorded : `${game.averageResponseTime} ${t.responseSeconds}`} · {t.averageAttempts}: {game.averageAttempts == null ? t.metricNotRecorded : game.averageAttempts}</p></div>)}</div> : <p className="text-sm text-on-surface-variant">{t.noGameSessions}</p>}</div></details>
          </article>;
        })}
      </section>}

      {section === 'reports' && <section className="space-y-5" aria-label={t.aiReports}><div className="grid gap-4 md:grid-cols-3">{[['weekly_report', t.aiWeekly], ['monthly_report', t.aiMonthly]].map(([type, label]) => <article key={type} className="rounded-3xl bg-surface-container-lowest p-5 shadow-sm"><h2 className="text-lg font-bold">{label}</h2><p className="my-2 text-sm text-on-surface-variant">{t.reportPeriodSummary}</p><button disabled={busy} onClick={() => generate(type)} className="min-h-11 w-full rounded-xl bg-primary px-4 font-semibold text-on-primary">{t.generate}</button></article>)}<article className="rounded-3xl bg-surface-container-lowest p-5 shadow-sm"><h2 className="text-lg font-bold">{t.customDateRange}</h2><div className="my-2 grid grid-cols-2 gap-2"><label className="text-sm">{t.from}<input aria-label={t.reportStartDate} className="mt-1 w-full rounded-lg border border-outline-variant bg-surface p-2" type="date" value={customStart} onChange={(e) => setCustomStart(e.target.value)} /></label><label className="text-sm">{t.to}<input aria-label={t.reportEndDate} className="mt-1 w-full rounded-lg border border-outline-variant bg-surface p-2" type="date" value={customEnd} onChange={(e) => setCustomEnd(e.target.value)} /></label></div><button disabled={busy} onClick={() => generate('custom_report')} className="min-h-11 w-full rounded-xl bg-primary px-4 font-semibold text-on-primary">{t.generate}</button></article></div>
        <div className="rounded-3xl bg-surface-container-lowest p-5 shadow-sm"><div className="flex flex-wrap items-center justify-between gap-3"><div><h2 className="text-xl font-bold">{t.reportPreview}</h2><p className="text-sm text-on-surface-variant">{selected ? `${patientName} · ${periodLabel(selected, language)} · ${t.generated} ${dateLabel(selected.generatedAt, language)}` : t.choosePeriod}</p></div><button onClick={() => window.print()} disabled={!selected} className="min-h-11 rounded-xl border border-outline-variant px-4 font-semibold print:hidden">{t.aiPrint}</button></div>{selected ? <div className="mt-4 space-y-4"><div className="flex items-start justify-between gap-3 rounded-2xl bg-primary/5 p-4"><p className="flex-1">{selected.summary}</p><SpeechReadButton label={t.noVoiceLabel} playAudioPrompt={playAudioPrompt} text={selected.summary} /></div><div className="grid gap-3 md:grid-cols-2">{games.map((game) => { const observation = (selected.observations || []).find((item) => item.gameId === game.gameId); const translatedName = ({ basket: t.gameBasket, sequence: t.gameSequence, missing: t.gameMissing, recognition: t.gameRecognition, difference: t.gameDifference })[game.gameId] || game.gameName; return <article key={game.gameId} className="rounded-2xl border border-outline-variant/50 p-4"><h3 className="font-bold">{translatedName}</h3><p>{game.sessions} {t.sessions} · {t.averageAccuracy} {numberLabel(game.accuracy, t.percent, t)} · {t.latestScoreLabel} {numberLabel(game.latestScore, t.percent, t)} · {t.avgResponse} {numberLabel(game.averageResponseTime, ` ${t.responseSeconds}`, t)}</p><p className="text-sm text-on-surface-variant">{t.completionRate}: {t.notRecorded}</p>{observation && <p className="mt-2 text-sm"><strong>{t.aiObservation}</strong> {observation.interpretation}</p>}</article>; })}</div><div className="rounded-xl bg-surface-container-low p-4"><h3 className="font-bold">{t.routineSnapshot}</h3><p>{metrics.routineSummary?.assignedActivities ?? 0} {t.assigned} · {metrics.routineSummary?.completedActivities ?? 0} {t.completed} · {metrics.routineSummary?.pendingActivities ?? 0} {t.pending} · {metrics.routineSummary?.completionPercentage == null ? t.noRoutinePercent : `${metrics.routineSummary.completionPercentage}%`}</p><p className="text-xs text-on-surface-variant">{t.routineSnapshotNote}</p>{metrics.routineSummary?.activities?.length > 0 && <ul className="mt-2 list-disc pl-5 text-sm">{metrics.routineSummary.activities.map((activity) => <li key={activity.id}>{activity.title} — {activity.completed ? t.completed : t.pending}</li>)}</ul>}</div></div> : <p className="mt-4 text-on-surface-variant">{t.noReportSelected}</p>}</div>
        <div className="rounded-3xl bg-surface-container-lowest p-5 shadow-sm"><h2 className="text-xl font-bold">{t.reportHistory}</h2>{reports.length ? <ul className="mt-3 divide-y divide-outline-variant/50">{reports.map((item) => <li key={item._id || item.id} className="flex flex-wrap items-center justify-between gap-2 py-3"><div><p className="font-semibold">{reportName(item.reportType, t)}</p><p className="text-sm text-on-surface-variant">{periodLabel(item, language)} · {t.generated} {dateLabel(item.generatedAt, language)}</p></div><button className="min-h-10 rounded-xl border border-outline-variant px-3 font-semibold print:hidden" onClick={async () => { try { const { insight } = await api.getPatientAIInsight(patientId, item._id || item.id); setSelected(insight); setError(''); } catch { setError(t.reportOpenError); } }}>{t.open}</button></li>)}</ul> : <p className="mt-3 text-on-surface-variant">{t.savedReportsHere}</p>}</div>
      </section>}

      {section === 'recommendations' && <section className="space-y-5" aria-label={t.aiRecommendations}><div className="rounded-3xl bg-surface-container-lowest p-5 shadow-sm"><div className="flex flex-wrap items-center justify-between gap-3"><div><h2 className="text-xl font-bold">{t.personalizedSuggestions}</h2><p className="text-sm text-on-surface-variant">{t.reviewBeforeAssign}</p></div><button disabled={busy} onClick={() => generate('recommendations')} className="min-h-11 rounded-xl bg-primary px-4 font-semibold text-on-primary">{t.generateSuggestions}</button></div>{recommendations.length ? <div className="mt-4 grid gap-4 md:grid-cols-2">{recommendations.map((item) => <article key={item._id || item.id} className="rounded-2xl border border-outline-variant/50 p-4"><div className="flex items-start justify-between gap-2"><div><span className="text-xs font-bold uppercase tracking-wide text-primary">{recommendationTypeLabel(item.recommendationType, t)}</span><h3 className="mt-1 text-lg font-bold">{item.targetType === 'game' ? ({ basket: t.gameBasket, sequence: t.gameSequence, missing: t.gameMissing, recognition: t.gameRecognition, difference: t.gameDifference })[item.targetId] || item.targetName : item.targetName}</h3></div><span className="rounded-full bg-surface-container-low px-3 py-1 text-sm capitalize">{({ pending: t.pending, accepted: t.completed, rejected: t.reject, dismissed: t.dismiss })[item.status] || item.status}</span></div><p className="mt-3"><strong>{t.reason}</strong> {item.reason}</p><p className="mt-2"><strong>{t.suggestedAction}</strong> {item.action}</p><div className="mt-3 rounded-xl bg-primary/5 p-3 text-sm"><strong>{t.supportingRecords}</strong>{(item.supportingData || []).map((proof, index) => <p key={index} className="mt-1">{proof}</p>)}</div><SpeechReadButton className="mt-3" label={t.noVoiceLabel} playAudioPrompt={playAudioPrompt} text={`${item.targetName}. ${t.reason} ${item.reason}. ${t.suggestedAction} ${item.action}. ${(item.supportingData || []).join(". ")}`} /><p className="mt-2 text-xs text-on-surface-variant">{t.generated} {dateLabel(item.createdAt || selected?.generatedAt, language)}</p>{item.status === 'pending' ? <div className="mt-4 flex flex-wrap gap-2 print:hidden"><button disabled={busy} onClick={() => review(item, 'accepted')} className="min-h-11 rounded-xl bg-primary px-4 font-semibold text-on-primary">{item.targetType === 'routine' ? t.confirmSuggestion : t.acceptAssign}</button><button disabled={busy} onClick={() => review(item, 'rejected')} className="min-h-11 rounded-xl border border-outline-variant px-4 font-semibold">{t.reject}</button><button disabled={busy} onClick={() => review(item, 'dismissed')} className="min-h-11 rounded-xl border border-outline-variant px-4 font-semibold">{t.dismiss}</button></div> : item.targetType === 'game' && item.status === 'accepted' ? <p className="mt-3 text-sm font-semibold text-primary">{t.addedActivityList}</p> : null}</article>)}</div> : <div className="mt-4 rounded-2xl bg-surface-container-low p-5 text-on-surface-variant">{selected ? t.noSuggestions : t.generateToSeeSuggestions}</div>}</div></section>}

      <footer className="text-xs text-on-surface-variant print:mt-6">{t.generated} {dateLabel(selected?.generatedAt, language)} · {t.insightFooter}</footer>
    </div>
  );
}
