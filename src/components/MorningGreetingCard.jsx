import React from 'react';

export default function MorningGreetingCard({ t, playAudioPrompt, patientProfile, greetingKey = 'greetingMorning' }) {
  const greetingText = patientProfile ? `${t[greetingKey] || t.greetingMorning}, ${patientProfile.name}` : (t[greetingKey] || t.greetingMorning);
  return (
    <section className="animate-entrance delay-100 flex flex-col md:flex-row md:items-center justify-between gap-space-lg bg-surface-container-lowest/90 backdrop-blur-sm rounded-3xl p-space-xl border border-primary/10 shadow-[0_4px_20px_-2px_rgba(18,82,56,0.06)] mb-space-xl hover:shadow-md transition-all duration-300">
      <div className="flex items-center gap-space-lg">
        <div className="w-16 h-16 rounded-2xl bg-primary-fixed/60 border border-primary/15 flex items-center justify-center shrink-0 shadow-sm group">
          <span className="material-symbols-outlined text-primary text-[36px] transition-transform duration-500 group-hover:rotate-45">sunny</span>
        </div>
        <div className="flex flex-col">
          <h1 className="font-headline-lg text-headline-lg text-on-surface tracking-tight flex items-center gap-2">
            {greetingText}
          </h1>
          <p className="font-body-xl text-body-xl text-on-surface-variant mt-1 leading-relaxed">
            {t.morningDesc}
          </p>
        </div>
      </div>

      <button
        aria-label={t.noVoiceLabel}
        className="audio-pulse-btn h-touch-target-min px-space-xl rounded-2xl bg-secondary-fixed text-on-secondary-fixed font-audio-callout text-audio-callout flex items-center justify-center gap-space-sm shadow-sm hover:shadow-md hover:bg-secondary-fixed-dim hover:-translate-y-0.5 transition-all duration-200 shrink-0 active:scale-95 border border-secondary/20 cursor-pointer"
        onClick={() => playAudioPrompt(t.morningDesc)}
        type="button"
      >
        <span className="material-symbols-outlined text-secondary text-[28px]" style={{ fontVariationSettings: "'FILL' 1" }}>volume_up</span>
        <span>{t.readToMe}</span>
      </button>
    </section>
  );
}
