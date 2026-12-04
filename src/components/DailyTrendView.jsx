import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import 'chart.js/auto';
import { Bar, Line } from 'react-chartjs-2';
import { api } from '../api/client';
import { addCalendarDays, addCalendarMonths, getMonthRange, getWeekRange, resolveTrendDateRange } from '../../shared/trendDates';

const COLORS = ['#7654c8', '#2e8fb8', '#df9b3d', '#4e9b72', '#c7687b'];
const finite = (value) => typeof value === 'number' && Number.isFinite(value);
const utcDate = (value) => new Date(`${value}T12:00:00.000Z`);

function dateInTimezone(date, timezone) {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: timezone || 'Asia/Kolkata', year: 'numeric', month: '2-digit', day: '2-digit'
  }).formatToParts(date);
  const values = Object.fromEntries(parts.map(({ type, value }) => [type, value]));
  return `${values.year}-${values.month}-${values.day}`;
}

const localeFor = (language) => language === 'Hindi' ? 'hi-IN' : language === 'Assamese' ? 'as-IN' : 'en-IN';
const formatDate = (value, language, options = { day: 'numeric', month: 'short', year: 'numeric' }) => value
  ? new Intl.DateTimeFormat(localeFor(language), { ...options, timeZone: 'UTC' }).format(utcDate(value))
  : '—';
const formatMonth = (value, language) => new Intl.DateTimeFormat(localeFor(language), { month: 'long', year: 'numeric', timeZone: 'UTC' }).format(utcDate(`${value.slice(0, 7)}-01`));

function calendarDates(startDate, endDate) {
  const dates = [];
  for (let current = startDate; current <= endDate; current = addCalendarDays(current, 1)) dates.push(current);
  return dates;
}

function longRange(startDate, endDate, language) {
  const start = formatDate(startDate, language, { day: 'numeric', month: 'long' });
  const end = formatDate(endDate, language, { day: 'numeric', month: 'long', year: 'numeric' });
  return `${start}${language === 'English' ? ' to ' : ' – '}${end}`;
}

function aggregatePeriod(records, start, end) {
  const rows = records.filter((row) => row.activityDate >= start && row.activityDate <= end);
  const progress = rows.filter((row) => finite(row.dailyProgressPercentage));
  const durations = rows.map((row) => row.totalActivityDurationSeconds).filter(finite);
  return {
    days: rows.length,
    progress: progress.length ? Number((progress.reduce((sum, row) => sum + row.dailyProgressPercentage, 0) / progress.length).toFixed(1)) : null,
    completed: rows.reduce((sum, row) => sum + (Number(row.completedActivitiesCount) || 0), 0),
    games: rows.reduce((sum, row) => sum + (Number(row.gamesPlayed) || 0), 0),
    participation: rows.filter((row) => (Number(row.completedActivitiesCount) || 0) > 0 || (Number(row.gamesPlayed) || 0) > 0).length,
    duration: durations.length ? durations.reduce((sum, value) => sum + value, 0) : null,
    highlights: [...new Set(rows.flatMap((row) => row.mainHighlights || []))]
  };
}

function ChartPanel({ title, labels, datasets, yLabel, type = 'line', suffix = '', language, t, maxY }) {
  const hasMeasuredValue = datasets.some((dataset) => dataset.data.some(finite));
  if (!hasMeasuredValue) {
    return <section className="rounded-2xl bg-surface-container-low p-4">
      <h3 className="font-bold">{title}</h3>
      <p className="mt-4 flex min-h-44 items-center justify-center text-center text-sm text-on-surface-variant">{t.metricNotRecorded}</p>
    </section>;
  }
  const Chart = type === 'bar' ? Bar : Line;
  const data = {
    labels,
    datasets: datasets.map((dataset) => ({
      ...dataset,
      borderWidth: 2,
      borderColor: dataset.color,
      backgroundColor: type === 'bar' ? `${dataset.color}B8` : `${dataset.color}22`,
      pointBackgroundColor: dataset.color,
      pointBorderColor: dataset.color,
      pointRadius: labels.length <= 1 ? 5 : labels.length > 60 ? 0 : 2,
      pointHoverRadius: 5,
      tension: 0.28,
      spanGaps: false
    }))
  };
  const options = {
    responsive: true,
    maintainAspectRatio: false,
    interaction: { mode: 'index', intersect: false },
    plugins: {
      legend: { display: datasets.length > 1, position: 'bottom', labels: { usePointStyle: true, boxWidth: 8 } },
      tooltip: {
        callbacks: {
          label: (context) => {
            if (context.raw == null) return `${context.dataset.label}: ${t.metricNotRecorded}`;
            const formatted = new Intl.NumberFormat(localeFor(language), { maximumFractionDigits: 1 }).format(context.raw);
            return `${context.dataset.label}: ${formatted}${suffix}`;
          }
        }
      }
    },
    scales: {
      x: { title: { display: true, text: t.trendXAxisDate }, grid: { display: false }, ticks: { maxRotation: 0, autoSkip: true, maxTicksLimit: 12 } },
      y: {
        beginAtZero: true,
        ...(maxY ? { max: maxY } : {}),
        title: { display: true, text: yLabel },
        ticks: { callback: (value) => `${value}${suffix}` },
        grid: { color: 'rgba(120, 120, 140, 0.13)' }
      }
    }
  };
  return <section className="rounded-2xl bg-surface-container-low p-4">
    <h3 className="font-bold">{title}</h3>
    <div className="relative mt-3 h-56 min-w-0 sm:h-64"><Chart data={data} options={options} aria-label={title} /></div>
  </section>;
}

export default function DailyTrendView({ patientId, patientName, timezone, language, t, onBack }) {
  const [clockNow, setClockNow] = useState(() => new Date());
  const today = dateInTimezone(clockNow, timezone);
  const [mode, setMode] = useState('daily');
  const [selectedDate, setSelectedDate] = useState(today);
  const [customStart, setCustomStart] = useState(() => getWeekRange(today).startDate);
  const [customEnd, setCustomEnd] = useState(today);
  const [compareDateOne, setCompareDateOne] = useState('');
  const [compareDateTwo, setCompareDateTwo] = useState('');
  const [comparePeriods, setComparePeriods] = useState(false);
  const [periodDateOne, setPeriodDateOne] = useState(today);
  const [periodDateTwo, setPeriodDateTwo] = useState(() => addCalendarDays(today, -7));
  const [selectedGameId, setSelectedGameId] = useState('all');
  const [records, setRecords] = useState([]);
  const [observation, setObservation] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const requestNumber = useRef(0);

  useEffect(() => {
    const timer = setInterval(() => setClockNow(new Date()), 60_000);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    setSelectedDate(today);
    setCustomStart(getWeekRange(today).startDate);
    setCustomEnd(today);
    setPeriodDateOne(today);
    setPeriodDateTwo(addCalendarDays(today, -7));
  }, [patientId, timezone, today]);

  const range = useMemo(() => {
    if (comparePeriods || mode === 'compare') {
      return { startDate: addCalendarDays(today, -3650), endDate: today, mode: 'compare' };
    }
    try {
      const dates = resolveTrendDateRange({ mode, selectedDate, startDate: customStart, endDate: customEnd });
      return { ...dates, mode };
    } catch {
      return { startDate: '', endDate: '', mode };
    }
  }, [comparePeriods, mode, selectedDate, customStart, customEnd, today]);
  const displayRange = useMemo(() => {
    if (mode === 'daily' || mode === 'weekly' || mode === 'monthly') return resolveTrendDateRange({ mode, selectedDate });
    return range;
  }, [mode, selectedDate, range]);

  const load = useCallback(async () => {
    const requestId = ++requestNumber.current;
    if (!range.startDate || !range.endDate || range.startDate > range.endDate) {
      setRecords([]);
      setObservation(null);
      setError(t.chooseBothDates);
      return;
    }
    setLoading(true);
    setError('');
    setRecords([]);
    setObservation(null);
    try {
      const response = await api.generatePatientDailyTrend(patientId, {
        mode: range.mode,
        selectedDate,
        startDate: range.startDate,
        endDate: range.endDate,
        language
      });
      if (requestId !== requestNumber.current) return;
      const daily = response.metrics?.daily || [];
      setRecords(daily);
      setObservation(response.observation || null);
      if (daily.length) {
        const ascending = [...daily].sort((a, b) => a.activityDate.localeCompare(b.activityDate));
        setCompareDateOne((current) => current && ascending.some((row) => row.activityDate === current) ? current : ascending.at(-1).activityDate);
        setCompareDateTwo((current) => current && ascending.some((row) => row.activityDate === current) ? current : ascending[0].activityDate);
      }
    } catch {
      if (requestId === requestNumber.current) setError(t.trendLoadError);
    } finally {
      if (requestId === requestNumber.current) setLoading(false);
    }
  }, [patientId, range, selectedDate, language, t.chooseBothDates, t.trendLoadError]);

  useEffect(() => { void load(); }, [load]);

  const displayedRange = mode === 'daily'
    ? `${t.dailyTrendTitle.replace('{date}', formatDate(selectedDate, language, { day: 'numeric', month: 'long', year: 'numeric' }))}`
    : mode === 'weekly'
      ? t.weeklyTrendTitle.replace('{range}', longRange(displayRange.startDate, displayRange.endDate, language))
      : mode === 'monthly'
        ? t.monthlyTrendTitle.replace('{month}', formatMonth(selectedDate, language))
        : mode === 'custom'
          ? t.customTrendTitle.replace('{range}', `${formatDate(displayRange.startDate, language)} – ${formatDate(displayRange.endDate, language)}`)
          : t.compareTrendTitle;

  const chartDates = useMemo(() => {
    if (mode === 'daily') return [selectedDate];
    if (mode === 'weekly' || mode === 'monthly') return calendarDates(displayRange.startDate, displayRange.endDate);
    return records.map((row) => row.activityDate).sort();
  }, [mode, selectedDate, displayRange.startDate, displayRange.endDate, records]);
  const chartLabels = useMemo(() => chartDates.map((date) => formatDate(date, language, { day: 'numeric', month: 'short' })), [chartDates, language]);
  const recordsByDate = useMemo(() => new Map(records.map((row) => [row.activityDate, row])), [records]);
  const dailyRow = mode === 'daily' ? recordsByDate.get(selectedDate) : null;
  const dailyHasNoParticipationOrPlan = Boolean(dailyRow)
    && (Number(dailyRow.gamesPlayed) || 0) === 0
    && (Number(dailyRow.completedActivitiesCount) || 0) === 0
    && !(Number(dailyRow.plannedActivitiesCount) > 0);
  const hasVisibleRecords = records.length > 0 && !dailyHasNoParticipationOrPlan;

  const activityDatasets = useMemo(() => {
    const fields = [
      ['dailyProgressPercentage', t.dailyProgress, '%'],
      ['gamesPlayed', t.gamesPlayed, ''],
      ['completedActivitiesCount', t.activitiesCompleted, ''],
      ['totalActivityDurationSeconds', t.activityDuration, ` ${t.responseSeconds}`]
    ];
    return fields.map(([field, label], index) => ({
      field, label, color: COLORS[index], data: chartDates.map((date) => {
        const row = recordsByDate.get(date);
        return row && finite(row[field]) ? row[field] : null;
      })
    }));
  }, [chartDates, recordsByDate, t.dailyProgress, t.gamesPlayed, t.activitiesCompleted, t.activityDuration, t.responseSeconds]);

  const gameOptions = useMemo(() => {
    const games = new Map();
    for (const row of records) for (const game of row.gamePerformanceSummary || []) games.set(game.gameId, game.gameName);
    return [...games.entries()].map(([gameId, gameName]) => ({ gameId, gameName }));
  }, [records]);
  const visibleGames = selectedGameId === 'all' ? gameOptions : gameOptions.filter((game) => game.gameId === selectedGameId);
  const gameDatasets = useMemo(() => {
    const metrics = [
      ['averageAccuracy', t.accuracy, '%', 100],
      ['averageResponseTime', t.responseTime, ` ${t.responseSeconds}`, null],
      ['completedSessions', t.completedGameSessions, '', null]
    ];
    return metrics.map(([field, title, suffix, maxY]) => ({
      field, title, suffix, maxY,
      datasets: visibleGames.map((game, index) => ({
        label: game.gameName,
        color: COLORS[index % COLORS.length],
        data: chartDates.map((date) => {
          const dailyGame = (recordsByDate.get(date)?.gamePerformanceSummary || []).find((item) => item.gameId === game.gameId);
          return dailyGame && finite(dailyGame[field]) ? dailyGame[field] : null;
        })
      }))
    }));
  }, [chartDates, recordsByDate, visibleGames, t.accuracy, t.responseTime, t.responseSeconds, t.completedGameSessions]);

  const comparison = useMemo(() => ({
    first: records.find((row) => row.activityDate === compareDateOne),
    second: records.find((row) => row.activityDate === compareDateTwo)
  }), [records, compareDateOne, compareDateTwo]);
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
    const makeRange = (date) => mode === 'weekly' ? getWeekRange(date) : getMonthRange(date);
    const firstRange = makeRange(periodDateOne);
    const secondRange = makeRange(periodDateTwo);
    return {
      first: { range: firstRange, ...aggregatePeriod(records, firstRange.startDate, firstRange.endDate) },
      second: { range: secondRange, ...aggregatePeriod(records, secondRange.startDate, secondRange.endDate) }
    };
  }, [comparePeriods, mode, periodDateOne, periodDateTwo, records]);

  const movePeriod = (amount) => {
    const nextDate = mode === 'daily'
      ? addCalendarDays(selectedDate, amount)
      : mode === 'weekly'
        ? addCalendarDays(selectedDate, amount * 7)
        : addCalendarMonths(selectedDate, amount);
    if (nextDate <= today) setSelectedDate(nextDate);
  };
  const nextPeriodDate = mode === 'daily' ? addCalendarDays(selectedDate, 1) : mode === 'weekly' ? addCalendarDays(selectedDate, 7) : addCalendarMonths(selectedDate, 1);
  const nextDisabled = nextPeriodDate > today;
  const metricValue = (record, key, suffix = '') => record && finite(record[key]) ? `${record[key]}${suffix}` : t.metricNotRecorded;
  const setModeAndFetch = (nextMode) => {
    setComparePeriods(false);
    setMode(nextMode);
  };

  return <div className="mx-auto max-w-7xl space-y-5 pb-28 pt-2">
    <header className="flex flex-wrap items-center justify-between gap-3 rounded-3xl border border-primary/15 bg-surface-container-lowest p-5 shadow-sm">
      <div><button type="button" onClick={onBack} className="mb-2 min-h-10 rounded-xl border border-outline-variant px-3 font-semibold">← {t.backToInsights}</button><h1 className="text-2xl font-bold">{t.trendAnalysisProgress}</h1><p className="text-sm text-on-surface-variant">{patientName}</p><p className="mt-1 text-sm font-semibold text-primary">{displayedRange}</p></div>
      <button type="button" onClick={() => window.print()} className="min-h-11 rounded-xl border border-outline-variant px-4 font-semibold print:hidden">{t.aiPrint}</button>
    </header>

    <section className="rounded-3xl bg-surface-container-lowest p-5 shadow-sm">
      <div className="flex flex-wrap gap-2" role="tablist" aria-label={t.trendViews}>{[['daily', t.dailyView], ['weekly', t.weeklyView], ['monthly', t.monthlyView], ['custom', t.customRange], ['compare', t.compareDates]].map(([key, label]) => <button key={key} type="button" role="tab" aria-selected={mode === key} onClick={() => setModeAndFetch(key)} className={`min-h-11 rounded-full px-4 font-semibold ${mode === key ? 'bg-primary text-on-primary' : 'bg-surface-container-low text-on-surface-variant'}`}>{label}</button>)}</div>

      <div className="mt-4 flex flex-wrap items-end gap-3">
        {mode === 'daily' && <>
          <label className="text-sm">{t.selectTrendDate}<input type="date" max={today} value={selectedDate} onChange={(event) => setSelectedDate(event.target.value)} className="mt-1 min-h-11 rounded-lg border border-outline-variant bg-surface px-3" /></label>
          <button type="button" onClick={() => movePeriod(-1)} className="min-h-11 rounded-xl border border-outline-variant px-4 font-semibold">← {t.previousDay}</button>
          <button type="button" onClick={() => movePeriod(1)} disabled={nextDisabled} className="min-h-11 rounded-xl border border-outline-variant px-4 font-semibold disabled:opacity-50">{t.nextDay} →</button>
        </>}
        {mode === 'weekly' && <>
          <label className="text-sm">{t.selectWeek}<input type="date" max={today} value={selectedDate} onChange={(event) => setSelectedDate(event.target.value)} className="mt-1 min-h-11 rounded-lg border border-outline-variant bg-surface px-3" /></label>
          <button type="button" onClick={() => movePeriod(-1)} className="min-h-11 rounded-xl border border-outline-variant px-4 font-semibold">← {t.previousWeek}</button>
          <button type="button" onClick={() => movePeriod(1)} disabled={nextDisabled} className="min-h-11 rounded-xl border border-outline-variant px-4 font-semibold disabled:opacity-50">{t.nextWeek} →</button>
        </>}
        {mode === 'monthly' && <>
          <label className="text-sm">{t.selectMonth}<input type="month" max={today.slice(0, 7)} value={selectedDate.slice(0, 7)} onChange={(event) => event.target.value && setSelectedDate(`${event.target.value}-01`)} className="mt-1 min-h-11 rounded-lg border border-outline-variant bg-surface px-3" /></label>
          <button type="button" onClick={() => movePeriod(-1)} className="min-h-11 rounded-xl border border-outline-variant px-4 font-semibold">← {t.previousMonth}</button>
          <button type="button" onClick={() => movePeriod(1)} disabled={nextDisabled} className="min-h-11 rounded-xl border border-outline-variant px-4 font-semibold disabled:opacity-50">{t.nextMonth} →</button>
        </>}
        {mode === 'custom' && <>
          <label className="text-sm">{t.startDate}<input type="date" max={today} value={customStart} onChange={(event) => setCustomStart(event.target.value)} className="mt-1 min-h-11 rounded-lg border border-outline-variant bg-surface px-3" /></label>
          <label className="text-sm">{t.endDate}<input type="date" max={today} value={customEnd} onChange={(event) => setCustomEnd(event.target.value)} className="mt-1 min-h-11 rounded-lg border border-outline-variant bg-surface px-3" /></label>
        </>}
        {mode === 'compare' && <p className="pb-2 text-sm text-on-surface-variant">{t.compareHistoryRange.replace('{range}', `${formatDate(range.startDate, language)} – ${formatDate(range.endDate, language)}`)}</p>}
      </div>

      {['weekly', 'monthly'].includes(mode) && <label className="mt-4 flex items-center gap-3 text-sm"><input type="checkbox" checked={comparePeriods} onChange={(event) => setComparePeriods(event.target.checked)} />{mode === 'weekly' ? t.compareWeeks : t.compareMonths}</label>}
      {periodComparison && <div className="mt-3 grid gap-3 sm:grid-cols-2">
        <label className="text-sm">{t.periodOne}<input type="date" max={today} value={periodDateOne} onChange={(event) => setPeriodDateOne(event.target.value)} className="mt-1 w-full rounded-lg border border-outline-variant bg-surface p-2" /></label>
        <label className="text-sm">{t.periodTwo}<input type="date" max={today} value={periodDateTwo} onChange={(event) => setPeriodDateTwo(event.target.value)} className="mt-1 w-full rounded-lg border border-outline-variant bg-surface p-2" /></label>
      </div>}
      {error && <p role="alert" className="mt-3 rounded-xl bg-error-container p-3 text-on-error-container">{error}</p>}
      {loading && <p role="status" className="mt-3 text-sm text-on-surface-variant">{t.commonLoading}</p>}
      {!loading && !hasVisibleRecords && <p className="mt-4 rounded-2xl bg-surface-container-low p-4 text-center text-on-surface-variant">{mode === 'daily' ? t.noActivityForDate : t.noActivityInRange}</p>}
      {observation && observation.status !== 'insufficient_data' && hasVisibleRecords && <div className="mt-4 space-y-3 rounded-2xl bg-primary/5 p-4">
        <p><strong>{t.trendObservation}</strong> {observation.text}</p>
        {observation.details?.map((detail, index) => <p key={`${detail.evidenceId}-${index}`} className="text-sm"><strong>{gameOptions.find((game) => game.gameId === detail.gameId)?.gameName || t.gameWisePerformance}:</strong> {detail.text}</p>)}
        {observation.suggestion && <p className="text-sm"><strong>{t.caregiverSuggestion}</strong> {observation.suggestion}</p>}
        {observation.status === 'pending' && <p className="text-xs text-on-surface-variant">{t.dataFallbackTrend}</p>}
      </div>}
      {observation?.status === 'insufficient_data' && hasVisibleRecords && <p className="mt-4 rounded-2xl bg-primary/5 p-4 text-sm text-on-surface-variant">{observation.text}</p>}
    </section>

    {hasVisibleRecords && <>
      <section className="rounded-3xl bg-surface-container-lowest p-5 shadow-sm">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3"><h2 className="text-xl font-bold">{t.overallDailyProgress}</h2><p className="text-sm text-on-surface-variant">{t.chartDataSource}</p></div>
        <div className="grid gap-4 lg:grid-cols-2">
          <ChartPanel type="bar" labels={chartLabels} datasets={[activityDatasets[0]]} title={activityDatasets[0].label} yLabel={activityDatasets[0].label} suffix="%" language={language} t={t} maxY={100} />
          <ChartPanel type="bar" labels={chartLabels} datasets={[activityDatasets[1]]} title={activityDatasets[1].label} yLabel={activityDatasets[1].label} language={language} t={t} />
          <ChartPanel type="bar" labels={chartLabels} datasets={[activityDatasets[2]]} title={activityDatasets[2].label} yLabel={activityDatasets[2].label} language={language} t={t} />
          <ChartPanel type="line" labels={chartLabels} datasets={[activityDatasets[3]]} title={activityDatasets[3].label} yLabel={activityDatasets[3].label} suffix={` ${t.responseSeconds}`} language={language} t={t} />
        </div>
      </section>

      {gameOptions.length > 0 && <section className="rounded-3xl bg-surface-container-lowest p-5 shadow-sm">
        <div className="mb-4 flex flex-wrap items-end justify-between gap-3"><div><h2 className="text-xl font-bold">{t.gameWisePerformance}</h2><p className="text-sm text-on-surface-variant">{t.gameMetricsComparableNote}</p></div><label className="text-sm">{t.chooseGame}<select value={selectedGameId} onChange={(event) => setSelectedGameId(event.target.value)} className="mt-1 min-h-11 rounded-lg border border-outline-variant bg-surface px-3"><option value="all">{t.allGames}</option>{gameOptions.map((game) => <option key={game.gameId} value={game.gameId}>{game.gameName}</option>)}</select></label></div>
        <div className="grid gap-4 lg:grid-cols-2">{gameDatasets.map((metric) => <ChartPanel key={metric.field} type={metric.field === 'completedSessions' ? 'bar' : 'line'} labels={chartLabels} datasets={metric.datasets} title={metric.title} yLabel={metric.title} suffix={metric.suffix} language={language} t={t} maxY={metric.maxY} />)}</div>
      </section>}

      {comparison.first && comparison.second && <section className="rounded-3xl bg-surface-container-lowest p-5 shadow-sm">
        <h2 className="text-xl font-bold">{t.dateComparison}</h2>
        <div className="mt-3 grid gap-3 sm:grid-cols-2">
          <label className="text-sm">{t.dateOne}<select value={compareDateOne} onChange={(event) => setCompareDateOne(event.target.value)} className="mt-1 w-full rounded-lg border border-outline-variant bg-surface p-2">{records.map((row) => <option key={row.activityDate} value={row.activityDate} disabled={records.length > 1 && row.activityDate === compareDateTwo}>{formatDate(row.activityDate, language)}</option>)}</select></label>
          <label className="text-sm">{t.dateTwo}<select value={compareDateTwo} onChange={(event) => setCompareDateTwo(event.target.value)} className="mt-1 w-full rounded-lg border border-outline-variant bg-surface p-2">{records.map((row) => <option key={row.activityDate} value={row.activityDate} disabled={records.length > 1 && row.activityDate === compareDateOne}>{formatDate(row.activityDate, language)}</option>)}</select></label>
        </div>
        <div className="mt-4 grid grid-cols-3 gap-3 border-b border-outline-variant/50 pb-3 text-sm font-bold"><span>{t.comparisonMetric}</span><span>{formatDate(comparison.first.activityDate, language)}</span><span>{formatDate(comparison.second.activityDate, language)}</span></div>
        {[[t.dailyProgress, 'dailyProgressPercentage', '%'], [t.activitiesCompleted, 'completedActivitiesCount', ''], [t.gamesPlayed, 'gamesPlayed', ''], [t.activityDuration, 'totalActivityDurationSeconds', ` ${t.responseSeconds}`]].map(([label, key, suffix]) => <div key={key} className="grid grid-cols-3 gap-3 border-b border-outline-variant/50 py-3 text-sm"><span className="font-semibold">{label}</span><span>{metricValue(comparison.first, key, suffix)}</span><span>{metricValue(comparison.second, key, suffix)}</span></div>)}
        {[comparison.first, comparison.second].map((row) => <p key={row.activityDate} className="mt-3 text-sm text-on-surface-variant"><strong>{formatDate(row.activityDate, language)}:</strong> {row.mainHighlights?.join(', ') || t.noHighlightsRecorded}</p>)}
        {dateComparisonGames.length > 0 && <div className="mt-4 overflow-x-auto rounded-2xl bg-surface-container-low p-4"><h3 className="font-bold">{t.gameWisePerformance}</h3><div className="mt-2 grid min-w-[34rem] grid-cols-3 gap-2 border-b border-outline-variant/50 pb-2 text-xs font-bold"><span>{t.game} · {t.accuracy}</span><span>{formatDate(comparison.first.activityDate, language)}</span><span>{formatDate(comparison.second.activityDate, language)}</span></div>{dateComparisonGames.map((game) => <React.Fragment key={game.gameId}><div className="grid min-w-[34rem] grid-cols-3 gap-2 border-b border-outline-variant/50 py-2 text-sm"><span className="font-semibold">{game.gameName} · {t.accuracy}</span><span>{game.first?.averageAccuracy == null ? t.metricNotRecorded : `${game.first.averageAccuracy}%`}</span><span>{game.second?.averageAccuracy == null ? t.metricNotRecorded : `${game.second.averageAccuracy}%`}</span></div><div className="grid min-w-[34rem] grid-cols-3 gap-2 border-b border-outline-variant/50 py-2 text-xs text-on-surface-variant"><span>{t.completedGameSessions}</span><span>{game.first?.completedSessions ?? t.metricNotRecorded}</span><span>{game.second?.completedSessions ?? t.metricNotRecorded}</span></div><div className="grid min-w-[34rem] grid-cols-3 gap-2 border-b border-outline-variant/50 py-2 text-xs text-on-surface-variant"><span>{t.responseTime}</span><span>{game.first?.averageResponseTime == null ? t.metricNotRecorded : `${game.first.averageResponseTime} ${t.responseSeconds}`}</span><span>{game.second?.averageResponseTime == null ? t.metricNotRecorded : `${game.second.averageResponseTime} ${t.responseSeconds}`}</span></div></React.Fragment>)}</div>}
      </section>}

      {periodComparison && <section className="rounded-3xl bg-surface-container-lowest p-5 shadow-sm"><h2 className="text-xl font-bold">{mode === 'weekly' ? t.compareWeeks : t.compareMonths}</h2><div className="mt-3 grid grid-cols-3 gap-3 border-b border-outline-variant/50 pb-3 text-sm font-bold"><span>{t.comparisonMetric}</span><span>{mode === 'weekly' ? longRange(periodComparison.first.range.startDate, periodComparison.first.range.endDate, language) : formatMonth(periodComparison.first.range.startDate, language)}</span><span>{mode === 'weekly' ? longRange(periodComparison.second.range.startDate, periodComparison.second.range.endDate, language) : formatMonth(periodComparison.second.range.startDate, language)}</span></div>{[[t.dailyProgress, 'progress', '%'], [t.activitiesCompleted, 'completed', ''], [t.gamesPlayed, 'games', ''], [t.dailyParticipation, 'participation', ` ${t.daysUnit}`], [t.activityDuration, 'duration', ` ${t.responseSeconds}`]].map(([label, key, suffix]) => <div key={key} className="grid grid-cols-3 gap-3 border-b border-outline-variant/50 py-3 text-sm"><span className="font-semibold">{label}</span><span>{metricValue(periodComparison.first, key, suffix)}</span><span>{metricValue(periodComparison.second, key, suffix)}</span></div>)}</section>}
    </>}
  </div>;
}
