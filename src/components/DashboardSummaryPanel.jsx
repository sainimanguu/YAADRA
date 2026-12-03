import React, { useState, useEffect } from 'react';
import SpeechReadButton from './SpeechReadButton';

function formatDateTime(value, language) {
  if (!value) return '—';
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return '—';
  const locale = language === 'Assamese' ? 'as-IN' : language === 'Hindi' ? 'hi-IN' : 'en-IN';
  return new Intl.DateTimeFormat(locale, {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit'
  }).format(d);
}

function gameName(gameId, fallback, t) {
  return ({ basket: t.gameBasket, sequence: t.gameSequence, missing: t.gameMissing, recognition: t.gameRecognition, difference: t.gameDifference })[gameId] || fallback;
}

function formatResponseTime(value, language) {
  const locale = language === 'Assamese' ? 'as-IN' : language === 'Hindi' ? 'hi-IN' : 'en-IN';
  return new Intl.NumberFormat(locale, { maximumFractionDigits: 1 }).format(Number(value));
}

export default function DashboardSummaryPanel({
  patientProfile,
  dailyTasks = [],
  recentSessions = [],
  assessment,
  t,
  language,
  playAudioPrompt,
  onEditPatientProfile,
  onSwitchPatient,
  onSaveRemarks
}) {
  const [remarks, setRemarks] = useState(assessment?.caregiverRemarks || '');
  const [savingRemarks, setSavingRemarks] = useState(false);
  const [remarksSaved, setRemarksSaved] = useState(false);

  useEffect(() => {
    setRemarks(assessment?.caregiverRemarks || '');
  }, [assessment?.caregiverRemarks, patientProfile?.id]);

  const completedTasksCount = dailyTasks.filter((t) => t.completed).length;
  const pendingTasksCount = dailyTasks.length - completedTasksCount;

  const handleSaveRemarks = async (e) => {
    e.preventDefault();
    if (!onSaveRemarks) return;
    setSavingRemarks(true);
    setRemarksSaved(false);
    try {
      await onSaveRemarks(remarks);
      setRemarksSaved(true);
      setTimeout(() => setRemarksSaved(false), 3000);
    } finally {
      setSavingRemarks(false);
    }
  };

  return (
    <div className="flex flex-col gap-space-xl mb-space-xl">
      {/* Patient & Caretaker/Caregiver Information Card */}
      <section className="animate-entrance delay-100 bg-surface-container-lowest rounded-3xl p-space-xl border border-primary/15 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-3 pb-4 mb-5 border-b border-primary/10">
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 rounded-2xl bg-primary/10 text-primary flex items-center justify-center">
              <span className="material-symbols-outlined text-[28px]">badge</span>
            </div>
            <div>
              <span className="font-label-md text-[12px] uppercase tracking-wider text-primary font-bold">
                {t.dashboardRecord}
              </span>
              <h2 className="font-headline-md text-[22px] text-on-surface">
                {t.careTeamOverview}
              </h2>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <SpeechReadButton
              label={t.noVoiceLabel}
              playAudioPrompt={playAudioPrompt}
              text={`${t.patientDetails}: ${patientProfile.name}. ${t.caretakerName}: ${patientProfile.caretakerName || t.notAssigned}. ${t.caregiverName}: ${patientProfile.caregiverName || t.notAssigned}. ${t.age}: ${patientProfile.age ? `${patientProfile.age} ${t.years}` : t.notSpecified}. ${t.gender}: ${patientProfile.gender === 'Female' ? t.female : patientProfile.gender === 'Male' ? t.male : patientProfile.gender || t.notSpecified}.`}
            />
            {onEditPatientProfile && <button
              type="button"
              onClick={onEditPatientProfile}
              className="px-4 py-2 rounded-xl bg-surface-container-high hover:bg-surface-container-highest text-on-surface font-label-md text-[14px] flex items-center gap-1.5 cursor-pointer transition-all"
            >
              <span className="material-symbols-outlined text-[18px]">edit</span>
              <span>{t.editDetails}</span>
            </button>}
            {onSwitchPatient && <button
              type="button"
              onClick={onSwitchPatient}
              className="px-4 py-2 rounded-xl bg-secondary-fixed text-on-secondary-fixed hover:bg-secondary-fixed-dim font-label-md text-[14px] flex items-center gap-1.5 cursor-pointer transition-all"
            >
              <span className="material-symbols-outlined text-[18px]">switch_account</span>
              <span>{t.switchPatient}</span>
            </button>}
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {/* Patient Details */}
          <div className="p-4 rounded-2xl bg-surface-container-low/70 border border-outline-variant/30">
            <span className="font-label-md text-[12px] uppercase tracking-wider text-primary font-bold">
              {t.patientDetails}
            </span>
            <h3 className="font-headline-sm text-[20px] text-on-surface mt-1">
              {patientProfile.name}
            </h3>
            <div className="mt-2 space-y-1 text-[14px] text-on-surface-variant">
              <p>
                {t.ageGender}:{' '}
                <strong className="text-on-surface">
                  {patientProfile.age ? `${patientProfile.age} ${t.years}` : t.notSpecified}
                  {patientProfile.gender ? ` • ${patientProfile.gender}` : ''}
                </strong>
              </p>
              <p>
                {t.joined}: <strong className="text-on-surface">{patientProfile.joinedDate || '—'}</strong>
              </p>
              {patientProfile.phone && (
                <p>
                  {t.phone}: <strong className="text-on-surface">{patientProfile.phone}</strong>
                </p>
              )}
              {patientProfile.address && (
                <p>
                  {t.address}: <strong className="text-on-surface">{patientProfile.address}</strong>
                </p>
              )}
              {patientProfile.medicalNotes && (
                <p className="pt-1 text-[13px] italic">{t.notes}: {patientProfile.medicalNotes}</p>
              )}
            </div>
          </div>

          {/* Caretaker & Caregiver Details */}
          <div className="p-4 rounded-2xl bg-secondary-fixed/20 border border-secondary/20">
            <span className="font-label-md text-[12px] uppercase tracking-wider text-secondary font-bold">
              {t.careTeam}
            </span>
            <div className="mt-2 space-y-2.5 text-[14px]">
              <div className="p-2.5 rounded-xl bg-surface-container-lowest border border-secondary/15">
                <span className="block text-[11px] uppercase tracking-wide text-on-surface-variant">
                  {t.caretakerName}
                </span>
                <strong className="text-[16px] text-on-surface">{patientProfile.caretakerName || t.notAssigned}</strong>
                {patientProfile.caretakerPhone && (
                  <span className="block text-[12px] text-on-surface-variant">{patientProfile.caretakerPhone}</span>
                )}
              </div>
              <div className="p-2.5 rounded-xl bg-surface-container-lowest border border-secondary/15">
                <span className="block text-[11px] uppercase tracking-wide text-on-surface-variant">
                  {t.caregiverName} ({patientProfile.relationship || t.familyCaregiver})
                </span>
                <strong className="text-[16px] text-on-surface">{patientProfile.caregiverName || t.notAssigned}</strong>
                {(patientProfile.caregiverPhone || patientProfile.locationStatus) && (
                  <span className="block text-[12px] text-on-surface-variant">
                    {[patientProfile.locationStatus, patientProfile.caregiverPhone].filter(Boolean).join(' • ')}
                  </span>
                )}
              </div>
            </div>
          </div>

          {/* Completed vs Pending Activities Summary */}
          <div className="p-4 rounded-2xl bg-tertiary-fixed/25 border border-tertiary/20 flex flex-col justify-between">
            <div>
              <span className="font-label-md text-[12px] uppercase tracking-wider text-tertiary font-bold">
                {t.dailyRoutineActivities}
              </span>
              <div className="grid grid-cols-2 gap-3 mt-3">
                <div className="p-3 rounded-xl bg-surface-container-lowest border border-primary/20 text-center">
                  <span className="block font-headline-lg text-[26px] text-primary">{completedTasksCount}</span>
                  <span className="font-label-md text-[12px] text-on-surface-variant">{t.completed}</span>
                </div>
                <div className="p-3 rounded-xl bg-surface-container-lowest border border-tertiary/25 text-center">
                  <span className="block font-headline-lg text-[26px] text-tertiary">{pendingTasksCount}</span>
                  <span className="font-label-md text-[12px] text-on-surface-variant">{t.pending}</span>
                </div>
              </div>
            </div>
            <p className="text-[13px] text-on-surface-variant mt-3">
              {t.totalTasks} <strong>{dailyTasks.length}</strong> • {t.databaseSynced}
            </p>
          </div>
        </div>
      </section>

      {/* Assessment & Historical Game Session Records */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-space-xl">
        {/* Assessment & Performance Results */}
        <div className="lg:col-span-5 bg-surface-container-lowest rounded-3xl p-space-xl border border-secondary/20 shadow-sm flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-4 pb-3 border-b border-secondary/10">
              <h3 className="font-headline-md text-[20px] text-on-surface flex items-center gap-2">
                <span className="material-symbols-outlined text-secondary">analytics</span>
                {t.activitySummary}
              </h3>
              <span className="px-2.5 py-1 rounded-full bg-secondary/10 text-secondary font-label-md text-[12px]">
                {t.planningOnly}
              </span>
            </div>

            <div className="grid grid-cols-2 gap-3 mb-4">
              <div className="p-3 rounded-2xl bg-surface-container-low border border-outline-variant/30">
                <span className="text-[12px] text-on-surface-variant block">{t.overallAccuracyLabel}</span>
                <strong className="font-headline-md text-[22px] text-primary">
                  {assessment?.totalSessionsPlayed ? `${assessment.overallAccuracy}%` : '—'}
                </strong>
              </div>
              <div className="p-3 rounded-2xl bg-surface-container-low border border-outline-variant/30">
                <span className="text-[12px] text-on-surface-variant block">{t.avgResponse}</span>
                <strong className="font-headline-md text-[22px] text-secondary">
                  {assessment?.totalSessionsPlayed ? `${assessment.averageResponseTime}s` : '—'}
                </strong>
              </div>
              <div className="p-3 rounded-2xl bg-surface-container-low border border-outline-variant/30">
                <span className="text-[12px] text-on-surface-variant block">{t.sessionsRecorded}</span>
                <strong className="font-headline-md text-[22px] text-on-surface">
                  {assessment?.totalSessionsPlayed || 0}
                </strong>
              </div>
              <div className="p-3 rounded-2xl bg-surface-container-low border border-outline-variant/30">
                  <span className="text-[12px] text-on-surface-variant block">{t.activityStars}</span>
                <strong className="font-headline-md text-[22px] text-[#b27b00]">
                  {assessment?.totalStars || 0}
                </strong>
              </div>
            </div>

            <div className="space-y-2 text-[14px] p-3.5 rounded-2xl bg-surface-container-low/70 border border-outline-variant/30 mb-4">
              <p>
                <span className="text-on-surface-variant">{t.mostPlayed} </span>
                <strong className="text-on-surface">{assessment?.strongestDomain || t.noSessionsYet}</strong>
              </p>
              <p>
                <span className="text-on-surface-variant">{t.exploreNext} </span>
                <strong className="text-on-surface">{assessment?.focusArea || t.chooseActivity}</strong>
              </p>
            </div>
          </div>

          <form onSubmit={handleSaveRemarks} className="pt-2">
            <label className="block font-label-md text-[13px] text-on-surface mb-1">
              {t.caregiverNote}
            </label>
            <div className="flex gap-2">
              <input
                type="text"
                value={remarks}
                onChange={(e) => setRemarks(e.target.value)}
                placeholder={t.notePlaceholder}
                className="flex-1 bg-surface-container-high rounded-xl px-3.5 py-2 text-[14px] border border-outline-variant/30 focus:border-secondary outline-none"
              />
              <button
                type="submit"
                disabled={savingRemarks}
                className="px-4 py-2 rounded-xl bg-secondary text-on-secondary font-label-md text-[13px] cursor-pointer hover:bg-secondary/90 disabled:opacity-60"
              >
                {savingRemarks ? t.saving : t.save}
              </button>
            </div>
            {remarksSaved && (
              <p className="text-[12px] text-primary mt-1 font-medium">{t.noteSavedToRecord}</p>
            )}
          </form>
        </div>

        {/* Previous Game Session Records */}
        <div className="lg:col-span-7 bg-surface-container-lowest rounded-3xl p-space-xl border border-primary/15 shadow-sm flex flex-col">
          <div className="flex items-center justify-between mb-4 pb-3 border-b border-primary/10">
            <h3 className="font-headline-md text-[20px] text-on-surface flex items-center gap-2">
              <span className="material-symbols-outlined text-primary">history</span>
              {t.previousSessions} ({recentSessions.length})
            </h3>
          </div>

          {recentSessions.length === 0 ? (
            <div className="flex-1 flex flex-col items-center justify-center py-10 text-center bg-surface-container-low/50 rounded-2xl border border-outline-variant/20">
              <span className="material-symbols-outlined text-[40px] text-primary/50">sports_esports</span>
              <p className="font-headline-sm text-[17px] text-on-surface mt-2">
                {t.noGameSessionsFor.replace('{name}', patientProfile.name)}
              </p>
              <p className="font-body-md text-[14px] text-on-surface-variant mt-1">
                {t.noSessions}
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto max-h-[340px] overflow-y-auto pr-1">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-outline-variant/40 text-[12px] uppercase text-on-surface-variant">
                    <th className="py-2 pr-3">{t.game}</th>
                    <th className="py-2 px-3">{t.level}</th>
                    <th className="py-2 px-3">{t.score}</th>
                    <th className="py-2 px-3">{t.time}</th>
                    <th className="py-2 px-3">{t.status}</th>
                    <th className="py-2 pl-3">{t.playedAt}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-outline-variant/20 text-[14px]">
                  {recentSessions.map((session) => (
                    <tr key={session.id || session._id} className="hover:bg-surface-container-low/60">
                      <td className="py-2.5 pr-3 font-medium text-on-surface">{gameName(session.gameId, session.gameName, t)}</td>
                      <td className="py-2.5 px-3 text-secondary font-semibold">{t.level} {session.level}</td>
                      <td className="py-2.5 px-3 font-semibold text-on-surface">{session.score}%</td>
                      <td className="py-2.5 px-3 text-on-surface-variant">{formatResponseTime(session.responseTime, language)} {t.responseSeconds}</td>
                      <td className="py-2.5 px-3">
                        <span
                          className={`px-2 py-0.5 rounded-full text-[12px] font-label-md ${
                            session.passed
                              ? 'bg-primary/15 text-primary'
                              : 'bg-tertiary-fixed/60 text-on-tertiary-fixed'
                          }`}
                        >
                          {session.passed ? t.completedStatus : t.practice}
                        </span>
                      </td>
                      <td className="py-2.5 pl-3 text-[12px] text-on-surface-variant whitespace-nowrap">
                        {formatDateTime(session.playedAt, language)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
