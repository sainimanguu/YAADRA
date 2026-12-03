import React from 'react';
import { formatTranslation } from '../data/translations';

export default function CaregiverSupportCard({
  t,
  playAudioPrompt,
  onCallCaregiver,
  caregiverName,
  caretakerName,
  relationship,
  locationStatus
}) {
  const activeCaregiver = caregiverName || t.caregiver;
  const activeCaretaker = caretakerName || t.caretaker;
  const activeRelation = relationship || t.familyCaregiver;
  const activeStatus = locationStatus || t.atHome;

  return (
    <section className="animate-entrance delay-400 bg-surface-container-lowest rounded-3xl p-space-xl border border-error/15 shadow-[0_8px_28px_-4px_rgba(186,26,26,0.08)] mb-space-xl hover:shadow-lg transition-all duration-300">
      <div className="flex flex-col lg:flex-row items-center justify-between gap-space-xl">
        <div className="flex items-center gap-space-lg w-full lg:w-auto">
          <div className="relative shrink-0">
            <div className="w-20 h-20 rounded-full overflow-hidden shadow-md bg-surface-container-high ring-4 ring-primary/20 transition-transform duration-300 hover:scale-105">
              <img
                alt={`${t.caregiverLabel} ${activeCaregiver}`}
                className="w-full h-full object-cover"
                src="https://lh3.googleusercontent.com/aida-public/AB6AXuD75wvISImN2stcwb04_gSt2U3wfhx2jo79vOYNkHt_MAF7LcAtNcvQ-Gy_98h9hDaiY85A_ct8J9aa5MCAshrE3NXkxw_p-S9dL_1nuSVFZZtfGRjVOBWwgFD50SsCVZ-Of34mdkoOOcR9CShsSW3_vKRjCg1hNKgd19Xg7yBbS27KVpjW7vjt8Pjv4RnDnuK5cv2iemLrJ_kk-lvFt0T1Gfn8oaJ4QvUV8kUUs3n1mp1JrFOwkMIdsw"
                onError={(e) => {
                  e.target.src = "https://images.unsplash.com/photo-1573496359142-b8d87734a5a2?auto=format&fit=crop&w=300&q=80";
                }}
              />
            </div>
            <div className="absolute bottom-0 right-0 w-7 h-7 rounded-full bg-primary text-on-primary flex items-center justify-center shadow-md border-2 border-surface-container-lowest" title={activeStatus}>
              <span className="material-symbols-outlined text-[16px]">home</span>
            </div>
          </div>
          <div className="flex flex-col">
            <div className="flex items-center gap-space-xs">
              <span className="relative flex h-3 w-3">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-primary opacity-75"></span>
                <span className="relative inline-flex rounded-full h-3 w-3 bg-primary"></span>
              </span>
              <span className="font-label-md text-label-md text-primary font-bold tracking-wide uppercase text-[13px]">
                {activeStatus} • {activeRelation}
              </span>
            </div>
            <h3 className="font-headline-md text-headline-md text-on-surface mt-0.5">{formatTranslation(t.talkTo, { name: activeCaregiver })}</h3>
            <p className="font-body-md text-body-md text-on-surface-variant">
              {t.caregiverLabel} <strong>{activeCaregiver}</strong> • {t.caretakerLabel} <strong>{activeCaretaker}</strong>. {t.pressToSpeak}
            </p>
          </div>
        </div>

        <div className="flex flex-col sm:flex-row items-center gap-space-md w-full lg:w-auto shrink-0">
          <button
            className="w-full sm:w-auto min-w-[240px] h-touch-target-lg px-space-2xl rounded-2xl bg-error text-on-error font-headline-md text-headline-md flex items-center justify-center gap-space-md shadow-lg hover:bg-error/90 hover:-translate-y-0.5 hover:shadow-xl active:scale-95 transition-all duration-200 cursor-pointer"
            onClick={() => onCallCaregiver(activeCaregiver)}
            type="button"
          >
            <span className="material-symbols-outlined text-[32px]" style={{ fontVariationSettings: "'FILL' 1" }}>call</span>
            <span>{t.call.replace('{name}', activeCaregiver)}</span>
          </button>
          <button
            className="h-touch-target-min px-space-lg rounded-2xl bg-surface-container-high text-on-surface font-label-md text-label-md flex items-center gap-space-xs shrink-0 hover:bg-surface-container-highest hover:-translate-y-0.5 active:scale-95 transition-all duration-200 border border-outline-variant/30 cursor-pointer"
            onClick={() => playAudioPrompt(formatTranslation(t.callExplanation, { name: activeCaregiver }))}
            type="button"
          >
            <span className="material-symbols-outlined text-[20px] text-primary">info</span>
            <span>{t.howItWorks}</span>
          </button>
        </div>
      </div>
    </section>
  );
}
