import React from 'react';

export default function HelpView({ t, playAudioPrompt, onCallCaregiver, patientProfile }) {
  const caregiverName = patientProfile?.caregiverName || t.caregiver;
  const caretakerName = patientProfile?.caretakerName || t.caretaker;
  const relationship = patientProfile?.relationship || t.familyCaregiver;
  const locationStatus = patientProfile?.locationStatus || t.atHome;
  const caregiverPhone = patientProfile?.caregiverPhone || '';
  const caretakerPhone = patientProfile?.caretakerPhone || '';

  return (
    <div className="animate-entrance flex flex-col gap-space-xl pb-28 pt-2">
      <div className="bg-surface-container-lowest rounded-3xl p-space-xl border border-error/20 shadow-md flex items-center justify-between gap-4">
        <div>
          <span className="font-label-md text-error uppercase font-bold tracking-wider text-[13px]">
            {t.helpAssistance}
          </span>
          <h2 className="font-headline-lg text-[30px] text-on-surface mt-1">
            {t.caregiverSupport}
          </h2>
          <p className="font-body-lg text-on-surface-variant mt-1">
            {t.helpDescription}
          </p>
        </div>
        <button
          className="audio-pulse-btn h-12 px-space-lg rounded-full bg-secondary-fixed text-on-secondary-fixed font-headline-sm flex items-center gap-2 cursor-pointer shadow-sm shrink-0"
          onClick={() => playAudioPrompt(`${t.helpDescription} ${t.caregiverLabel} ${caregiverName}. ${t.caretakerLabel} ${caretakerName}.`)}
          type="button"
        >
          <span className="material-symbols-outlined text-[24px]">volume_up</span>
          <span>{t.listenBtn}</span>
        </button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-space-xl">
        <div className="bg-surface-container-lowest rounded-3xl p-space-xl border border-error/30 shadow-md flex flex-col justify-between hover:shadow-lg transition-all">
          <div className="flex items-center gap-space-md mb-space-md">
            <img
              alt={`${t.caregiverLabel} ${caregiverName}`}
              className="w-16 h-16 rounded-full object-cover ring-2 ring-error/30"
              src="https://lh3.googleusercontent.com/aida-public/AB6AXuD75wvISImN2stcwb04_gSt2U3wfhx2jo79vOYNkHt_MAF7LcAtNcvQ-Gy_98h9hDaiY85A_ct8J9aa5MCAshrE3NXkxw_p-S9dL_1nuSVFZZtfGRjVOBWwgFD50SsCVZ-Of34mdkoOOcR9CShsSW3_vKRjCg1hNKgd19Xg7yBbS27KVpjW7vjt8Pjv4RnDnuK5cv2iemLrJ_kk-lvFt0T1Gfn8oaJ4QvUV8kUUs3n1mp1JrFOwkMIdsw"
              onError={(e) => { e.target.src = "https://images.unsplash.com/photo-1573496359142-b8d87734a5a2?auto=format&fit=crop&w=300&q=80"; }}
            />
            <div>
              <span className="font-label-md text-[13px] text-error font-bold uppercase">{relationship}</span>
              <h3 className="font-headline-md text-on-surface">{caregiverName}</h3>
              <span className="font-body-md text-primary font-semibold">
                {locationStatus}{caregiverPhone ? ` • ${caregiverPhone}` : ''}
              </span>
            </div>
          </div>
          <button
            className="w-full h-16 rounded-2xl bg-error text-on-error font-headline-md text-[20px] flex items-center justify-center gap-3 shadow-lg hover:bg-error/90 transition-all cursor-pointer"
            onClick={() => onCallCaregiver(caregiverName)}
            type="button"
          >
            <span className="material-symbols-outlined text-[30px]" style={{ fontVariationSettings: "'FILL' 1" }}>call</span>
            <span>{t.callOnSpeaker.replace('{name}', caregiverName)}</span>
          </button>
        </div>

        <div className="bg-surface-container-lowest rounded-3xl p-space-xl border border-primary/20 shadow-md flex flex-col justify-between hover:shadow-lg transition-all">
          <div className="flex items-center gap-space-md mb-space-md">
            <div className="w-16 h-16 rounded-full bg-primary/10 text-primary flex items-center justify-center font-bold">
              <span className="material-symbols-outlined text-[32px]">support_agent</span>
            </div>
            <div>
              <span className="font-label-md text-[13px] text-primary font-bold uppercase">{t.assignedCaretaker}</span>
              <h3 className="font-headline-md text-on-surface">{caretakerName}</h3>
              <span className="font-body-md text-on-surface-variant">
                {caretakerPhone ? `${t.contact} ${caretakerPhone}` : t.primarySupport}
              </span>
            </div>
          </div>
          <button
            className="w-full h-16 rounded-2xl bg-primary text-on-primary font-headline-md text-[20px] flex items-center justify-center gap-3 shadow-lg hover:bg-primary-container transition-all cursor-pointer"
            onClick={() => onCallCaregiver(caretakerName)}
            type="button"
          >
            <span className="material-symbols-outlined text-[30px]" style={{ fontVariationSettings: "'FILL' 1" }}>call</span>
            <span>{t.call.replace('{name}', caretakerName)}</span>
          </button>
        </div>
      </div>
    </div>
  );
}
