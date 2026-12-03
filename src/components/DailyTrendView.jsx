import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { api } from '../api/client';

const localDate = (date) => date.toISOString().slice(0, 10);
const offsetDate = (value, days) => {
  const date = new Date(`${value}T12:00:00Z`);
  date.setUTCDate(date.getUTCDate() + days);
  return localDate(date);
};
const localeFor = (language) => language === 'Hindi' ? 'hi-IN' : language === 'Assamese' ? 'as-IN' : 'en-IN';
const showDate = (value, language) => value ? new Intl.DateTimeFormat(localeFor(language), { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' }).format(new Date(`${value}T12:00:00Z`)) : '—';
const dateInTimezone = (date, timezone) => {
  const parts = new Intl.DateTimeFormat('en-CA', { timeZone: timezone || 'Asia/Kolkata', year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(date);
  const values = Object.fromEntries(parts.map(({ type, value }) => [type, value]));
  return `${values.year}-${values.month}-${values.day}`;
};
const finite = (value) => typeof value === 'number' && Number.isFinite(value);

function BarChart({ points, field, label, suffix = '', language, t }) {
  const valid = points.filter((point) => finite(point[field]));
  if (!valid.length) return <div className="rounded-2xl bg-surface-container-low p-4 text-sm text-on-surface-variant">{t.metricNotRecorded}: {label}</div>;
  const max = Math.max(1, ...valid.map((point) => point[field]));
  return <section className="rounded-2xl bg-surface-container-low p-4">
    <h3 className="font-bold">{label}</h3>
    <div className="mt-4 flex min-h-44 items-end gap-2 overflow-x-auto border-b border-outline-variant pb-2" role="img" aria-label={label}>
      {valid.map((point) => <div key={point.date} className="flex h-40 min-w-12 flex-1 flex-col items-center justify-end gap-1" title={`${showDate(point.date, language)}: ${point[field]}${suffix}`}>
        <span className="text-[11px] font-semibold">{point[field]}{suffix}</span>
        <div className="w-full rounded-t-md bg-primary/75" style={{ height: `${Math.max(6, point[field] / max * 100)}%` }} />
        <span className="w-14 truncate text-center text-[10px] text-on-surface-variant">{new Intl.DateTimeFormat(localeFor(language), { day: 'numeric', month: 'short', timeZone: 'UTC' }).format(new Date(`${point.date}T12:00:00Z`))}</span>
      </div>)}
    </div>
  </section>;
}

function aggregatePeriod(records, start, end) {
  const rows = records.filter((row) => row.activityDate >= start && row.activityDate <= end);
  const progress = rows.filter((row) => finite(row.dailyProgressPercentage));
  const durations = rows.map((row) => row.totalActivityDurationSeconds).filter(finite);
  return {
    days: rows.length,
    progress: progress.length ? Math.round(progress.reduce((sum, row) => sum + row.dailyProgressPercentage, 0) / progress.length) : null,
    completed: rows.reduce((sum, row) => sum + (Number(row.completedActivitiesCount) || 0), 0),
    games: rows.reduce((sum, row) => sum + (Number(row.gamesPlayed) || 0), 0),
    participation: rows.filter((row) => (Number(row.completedActivitiesCount) || 0) > 0 || (Number(row.gamesPlayed) || 0) > 0).length,
    duration: durations.length ? durations.reduce((sum, value) => sum + value, 0) : null,
    highlights: [...new Set(rows.flatMap((row) => row.mainHighlights || []))]
  };
}

function bucketRecords(records, mode) {
  const buckets = new Map();
  for (const row of records) {
    const date = new Date(`${row.activityDate}T12:00:00Z`);
    let key = row.activityDate;
    let label = row.activityDate;
    if (mode === 'weekly') {
      const monday = new Date(date);
      monday.setUTCDate(monday.getUTCDate() - ((monday.getUTCDay() + 6) % 7));
      key = localDate(monday);
      label = key;
    } else if (mode === 'monthly') {
      key = row.activityDate.slice(0, 7);
      label = key;
    }
    const bucket = buckets.get(key) || { key, label, records: [] };
    bucket.records.push(row);
    buckets.set(key, bucket);
  }
  return [...buckets.values()].sort((a, b) => a.key.localeCompare(b.key)).map((bucket) => {
    const summary = aggregatePeriod(bucket.records, bucket.records[0].activityDate, bucket.records.at(-1).activityDate);
    return { date: mode === 'daily' ? bucket.key : bucket.records.at(-1).activityDate, label: bucket.label, dailyProgressPercentage: summary.progress, completedActivitiesCount: summary.completed, gamesPlayed: summary.games, totalActivityDurationSeconds: summary.duration, participation: bucket.records.filter((row) => (row.completedActivitiesCount || 0) > 0 || (row.gamesPlayed || 0) > 0).length };
  });
}

export default function DailyTrendView({ patientId, patientName, timezone, language, t, onBack }) {
  const today = dateInTimezone(new Date(), timezone);
  const [mode, setMode] = useState('daily');
  const [startDate, setStartDate] = useState(offsetDate(today, -29));
  const [endDate, setEndDate] = useState(today);
  const [compareDateOne, setCompareDateOne] = useState('');
  const [compareDateTwo, setCompareDateTwo] = useState('');
  const [comparePeriods, setComparePeriods] = useState(false);
  const [periodDateOne, setPeriodDateOne] = useState(today);
  const [periodDateTwo, setPeriodDateTwo] = useState(offsetDate(today, -7));
  const [records, setRecords] = useState([]);
  const [observation, setObservation] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    if (!startDate || !endDate || startDate > endDate) { setError(t.chooseBothDates); return; }
    setLoading(true);
    setError('');
    try {
      const { metrics } = await api.generatePatientDailyTrend(patientId, { startDate, endDate, language });
      setRecords(metrics.daily || []);
      setObservation(null);
      if (metrics.daily?.length) {
        const ascending = [...metrics.daily].sort((a, b) => a.activityDate.localeCompare(b.activityDate));
        setCompareDateOne((current) => current && ascending.some((row) => row.activityDate === current) ? current : ascending.at(-1).activityDate);
        setCompareDateTwo((current) => current && ascending.some((row) => row.activityDate === current) ? current : (ascending.length > 1 ? ascending[0].activityDate : ascending[0].activityDate));
      }
    } catch { setError(t.trendLoadError); }
    finally { setLoading(false); }
  }, [patientId, startDate, endDate, language, t.chooseBothDates, t.trendLoadError]);

  useEffect(() => { void load(); }, [load]);

  const chartPoints = useMemo(() => bucketRecords(records, mode === 'weekly' || mode === 'monthly' ? mode : 'daily'), [records, mode]);
  const comparison = useMemo(() => {
    const first = records.find((row) => row.activityDate === compareDateOne);
    const second = records.find((row) => row.activityDate === compareDateTwo);
    return { first, second };
  }, [records, compareDateOne, compareDateTwo]);
  const dateComparisonGames = useMemo(() => {
    const firstGames = comparison.first?.gamePerformanceSummary || [];
    const secondGames = comparison.second?.gamePerformanceSummary || [];
    const ids = [...new Set([...firstGames, ...secondGames].map((game) => game.gameId))];
    return ids.map((gameId) => ({
      gameId,
      gameName: firstGames.find((game) => game.gameId === gameId)?.gameName || secondGames.find((game) => game.gameId === gameId)?.gameName || gameId,
      first: firstGames.find((game) => game.gameId === gameId),
      second: secondGames.find((game) => game.gameId === gameId)
    }));
  }, [comparison]);
  const periodComparison = useMemo(() => {
    if (!comparePeriods || !['weekly', 'monthly'].includes(mode)) return null;
    const days = mode === 'weekly' ? 6 : -1;
    const makeRange = (date) => {
      if (mode === 'monthly') {
        const start = `${date.slice(0, 7)}-01`;
        const nextMonth = new Date(`${start}T12:00:00Z`); nextMonth.setUTCMonth(nextMonth.getUTCMonth() + 1);
        return [start, offsetDate(localDate(nextMonth), -1)];
      }
      const dateObj = new Date(`${date}T12:00:00Z`);
      dateObj.setUTCDate(dateObj.getUTCDate() - ((dateObj.getUTCDay() + 6) % 7));
      const start = localDate(dateObj);
      return [start, offsetDate(start, days)];
    };
    const [firstStart, firstEnd] = makeRange(periodDateOne);
    const [secondStart, secondEnd] = makeRange(periodDateTwo);
    return { first: { range: [firstStart, firstEnd], ...aggregatePeriod(records, firstStart, firstEnd) }, second: { range: [secondStart, secondEnd], ...aggregatePeriod(records, secondStart, secondEnd) } };
  }, [comparePeriods, mode, periodDateOne, periodDateTwo, records]);

  const askForObservation = async () => {
    setLoading(true); setError('');
    try {
      const { observation: result } = await api.generatePatientDailyTrend(patientId, { startDate, endDate, language });
      setObservation(result);
    } catch { setError(t.trendLoadError); }
    finally { setLoading(false); }
  };

  const gameNames = useMemo(() => [...new Set(records.flatMap((row) => (row.gamePerformanceSummary || []).map((game) => game.gameName)))], [records]);
  const gamePoints = useMemo(() => gameNames.map((gameName) => ({ gameName, points: records.flatMap((row) => {
    const game = (row.gamePerformanceSummary || []).find((item) => item.gameName === gameName);
    return game ? [{ date: row.activityDate, accuracy: game.averageAccuracy, score: game.averageScore, responseTime: game.averageResponseTime, sessions: game.sessions, attempts: game.averageAttempts }] : [];
  }) })), [records, gameNames]);
  const comparisonRow = (title, value) => <div className="grid grid-cols-3 gap-3 border-b border-outline-variant/50 py-3 text-sm last:border-0"><span className="font-semibold">{title}</span><span>{value(comparison.first)}</span><span>{value(comparison.second)}</span></div>;
  const tbd = (record, key, suffix = '') => record && finite(record[key]) ? `${record[key]}${suffix}` : t.metricNotRecorded;

  return <div className="mx-auto max-w-7xl space-y-5 pb-28 pt-2">
    <header className="flex flex-wrap items-center justify-between gap-3 rounded-3xl border border-primary/15 bg-surface-container-lowest p-5 shadow-sm">
      <div><button type="button" onClick={onBack} className="mb-2 min-h-10 rounded-xl border border-outline-variant px-3 font-semibold">← {t.backToInsights}</button><h1 className="text-2xl font-bold">{t.trendAnalysisProgress}</h1><p className="text-sm text-on-surface-variant">{patientName}</p></div>
      <button type="button" onClick={() => window.print()} className="min-h-11 rounded-xl border border-outline-variant px-4 font-semibold print:hidden">{t.aiPrint}</button>
    </header>
    <section className="rounded-3xl bg-surface-container-lowest p-5 shadow-sm">
      <div className="flex flex-wrap gap-2" role="tablist" aria-label={t.trendViews}>{[['daily', t.dailyView], ['weekly', t.weeklyView], ['monthly', t.monthlyView], ['custom', t.customRange], ['compare', t.compareDates]].map(([key, label]) => <button key={key} type="button" role="tab" aria-selected={mode === key} onClick={() => { if (key === 'compare') { setStartDate(offsetDate(today, -3650)); setEndDate(today); } setMode(key); }} className={`min-h-11 rounded-full px-4 font-semibold ${mode === key ? 'bg-primary text-on-primary' : 'bg-surface-container-low text-on-surface-variant'}`}>{label}</button>)}</div>
      <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <label className="text-sm">{t.startDate}<input type="date" value={startDate} onChange={(event) => setStartDate(event.target.value)} className="mt-1 w-full rounded-lg border border-outline-variant bg-surface p-2" /></label>
        <label className="text-sm">{t.endDate}<input type="date" value={endDate} onChange={(event) => setEndDate(event.target.value)} className="mt-1 w-full rounded-lg border border-outline-variant bg-surface p-2" /></label>
        <button type="button" onClick={load} disabled={loading} className="min-h-11 self-end rounded-xl bg-primary px-4 font-semibold text-on-primary disabled:opacity-60">{loading ? t.commonLoading : t.applyDateRange}</button>
        <button type="button" onClick={askForObservation} disabled={loading} className="min-h-11 self-end rounded-xl border border-outline-variant px-4 font-semibold disabled:opacity-60">{t.generateTrendObservation}</button>
      </div>
      {['weekly', 'monthly'].includes(mode) && <label className="mt-4 flex items-center gap-3 text-sm"><input type="checkbox" checked={comparePeriods} onChange={(event) => { setComparePeriods(event.target.checked); if (event.target.checked) { setStartDate(offsetDate(today, -3650)); setEndDate(today); } }} />{mode === 'weekly' ? t.compareWeeks : t.compareMonths}</label>}
      {comparePeriods && <div className="mt-3 grid gap-3 sm:grid-cols-2"><label className="text-sm">{t.periodOne}<input type="date" value={periodDateOne} onChange={(event) => setPeriodDateOne(event.target.value)} className="mt-1 w-full rounded-lg border border-outline-variant bg-surface p-2" /></label><label className="text-sm">{t.periodTwo}<input type="date" value={periodDateTwo} onChange={(event) => setPeriodDateTwo(event.target.value)} className="mt-1 w-full rounded-lg border border-outline-variant bg-surface p-2" /></label></div>}
      {error && <p role="alert" className="mt-3 rounded-xl bg-error-container p-3 text-on-error-container">{error}</p>}
      {observation && <p className="mt-4 rounded-2xl bg-primary/5 p-4"><strong>{t.trendObservation}</strong> {observation.text}</p>}
    </section>

    {!loading && records.length < 2 ? <div className="rounded-3xl bg-surface-container-lowest p-6 text-center text-on-surface-variant">{t.notEnoughActivity}</div> : records.length > 0 && <>
      <section className="rounded-3xl bg-surface-container-lowest p-5 shadow-sm"><h2 className="mb-4 text-xl font-bold">{t.overallDailyProgress}</h2><div className="grid gap-4 lg:grid-cols-2"><BarChart points={chartPoints} field="dailyProgressPercentage" label={t.dailyProgress} suffix="%" language={language} t={t} /><BarChart points={chartPoints} field="gamesPlayed" label={t.gamesPlayed} language={language} t={t} /><BarChart points={chartPoints} field="completedActivitiesCount" label={t.activitiesCompleted} language={language} t={t} /><BarChart points={chartPoints} field="participation" label={t.dailyParticipation} language={language} t={t} /><BarChart points={chartPoints} field="totalActivityDurationSeconds" label={t.activityDuration} suffix={` ${t.responseSeconds}`} language={language} t={t} /></div></section>
      {gamePoints.map((group) => <section key={group.gameName} className="rounded-3xl bg-surface-container-lowest p-5 shadow-sm"><h2 className="mb-4 text-xl font-bold">{t.gameWisePerformance}: {group.gameName}</h2><div className="grid gap-4 lg:grid-cols-2"><BarChart points={group.points} field="accuracy" label={t.accuracy} suffix="%" language={language} t={t} /><BarChart points={group.points} field="score" label={t.score} language={language} t={t} /><BarChart points={group.points} field="responseTime" label={t.responseTime} suffix={` ${t.responseSeconds}`} language={language} t={t} /><BarChart points={group.points} field="sessions" label={t.completedGameSessions} language={language} t={t} /><BarChart points={group.points} field="attempts" label={t.averageAttempts} language={language} t={t} /></div></section>)}
      <section className="rounded-3xl bg-surface-container-lowest p-5 shadow-sm"><h2 className="text-xl font-bold">{t.dateComparison}</h2><div className="mt-3 grid gap-3 sm:grid-cols-2"><label className="text-sm">{t.dateOne}<select value={compareDateOne} onChange={(event) => setCompareDateOne(event.target.value)} className="mt-1 w-full rounded-lg border border-outline-variant bg-surface p-2">{records.map((row) => <option key={row.activityDate} value={row.activityDate} disabled={records.length > 1 && row.activityDate === compareDateTwo}>{showDate(row.activityDate, language)}</option>)}</select></label><label className="text-sm">{t.dateTwo}<select value={compareDateTwo} onChange={(event) => setCompareDateTwo(event.target.value)} className="mt-1 w-full rounded-lg border border-outline-variant bg-surface p-2">{records.map((row) => <option key={row.activityDate} value={row.activityDate} disabled={records.length > 1 && row.activityDate === compareDateOne}>{showDate(row.activityDate, language)}</option>)}</select></label></div><div className="mt-4 grid grid-cols-3 gap-3 border-b border-outline-variant/50 pb-3 text-sm font-bold"><span>{t.comparisonMetric}</span><span>{showDate(comparison.first?.activityDate, language)}</span><span>{showDate(comparison.second?.activityDate, language)}</span></div>{comparisonRow(t.dailyProgress, (row) => tbd(row, 'dailyProgressPercentage', '%'))}{comparisonRow(t.activitiesCompleted, (row) => tbd(row, 'completedActivitiesCount'))}{comparisonRow(t.gamesPlayed, (row) => tbd(row, 'gamesPlayed'))}{comparisonRow(t.activityDuration, (row) => tbd(row, 'totalActivityDurationSeconds', ` ${t.responseSeconds}`))}{comparisonRow(t.mainHighlights, (row) => row?.mainHighlights?.join(', ') || t.metricNotRecorded)}{comparisonRow(t.aiObservation, (row) => row?.aiObservation?.translations?.[language] || row?.aiObservation?.text || t.noObservationAvailable)}
        {dateComparisonGames.length > 0 && <div className="mt-4 rounded-2xl bg-surface-container-low p-4"><h3 className="font-bold">{t.gameWisePerformance}</h3><div className="mt-2 grid grid-cols-3 gap-2 border-b border-outline-variant/50 pb-2 text-xs font-bold"><span>{t.game}</span><span>{showDate(comparison.first?.activityDate, language)}</span><span>{showDate(comparison.second?.activityDate, language)}</span></div>{dateComparisonGames.map((game) => <React.Fragment key={game.gameId}><div className="grid grid-cols-3 gap-2 border-b border-outline-variant/50 py-2 text-sm"><span className="font-semibold">{game.gameName} · {t.accuracy}</span><span>{game.first?.averageAccuracy == null ? t.metricNotRecorded : `${game.first.averageAccuracy}%`}</span><span>{game.second?.averageAccuracy == null ? t.metricNotRecorded : `${game.second.averageAccuracy}%`}</span></div><div className="grid grid-cols-3 gap-2 border-b border-outline-variant/50 py-2 text-xs text-on-surface-variant"><span>{t.score}</span><span>{game.first?.averageScore == null ? t.metricNotRecorded : game.first.averageScore}</span><span>{game.second?.averageScore == null ? t.metricNotRecorded : game.second.averageScore}</span></div><div className="grid grid-cols-3 gap-2 border-b border-outline-variant/50 py-2 text-xs text-on-surface-variant"><span>{t.gamesPlayed}</span><span>{game.first?.sessions ?? t.metricNotRecorded}</span><span>{game.second?.sessions ?? t.metricNotRecorded}</span></div><div className="grid grid-cols-3 gap-2 border-b border-outline-variant/50 py-2 text-xs text-on-surface-variant"><span>{t.responseTime}</span><span>{game.first?.averageResponseTime == null ? t.metricNotRecorded : `${game.first.averageResponseTime} ${t.responseSeconds}`}</span><span>{game.second?.averageResponseTime == null ? t.metricNotRecorded : `${game.second.averageResponseTime} ${t.responseSeconds}`}</span></div></React.Fragment>)}</div>}
      </section>
      {periodComparison && <section className="rounded-3xl bg-surface-container-lowest p-5 shadow-sm"><h2 className="text-xl font-bold">{mode === 'weekly' ? t.compareWeeks : t.compareMonths}</h2><div className="mt-3 grid grid-cols-3 gap-3 border-b border-outline-variant/50 pb-3 text-sm font-bold"><span>{t.comparisonMetric}</span><span>{showDate(periodComparison.first.range[0], language)} – {showDate(periodComparison.first.range[1], language)}</span><span>{showDate(periodComparison.second.range[0], language)} – {showDate(periodComparison.second.range[1], language)}</span></div>{[[t.dailyProgress, 'progress', '%'], [t.activitiesCompleted, 'completed', ''], [t.gamesPlayed, 'games', ''], [t.dailyParticipation, 'participation', ` ${t.daysUnit}`], [t.activityDuration, 'duration', ` ${t.responseSeconds}`]].map(([label, key, suffix]) => <div key={key} className="grid grid-cols-3 gap-3 border-b border-outline-variant/50 py-3 text-sm"><span className="font-semibold">{label}</span><span>{tbd(periodComparison.first, key, suffix)}</span><span>{tbd(periodComparison.second, key, suffix)}</span></div>)}</section>}
    </>}
  </div>;
}
