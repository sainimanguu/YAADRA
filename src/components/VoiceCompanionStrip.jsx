import React from 'react';

export default function VoiceCompanionStrip({
  t,
  lastSpokenMessage,
  playAudioPrompt,
  speechStatus = 'idle',
  speechStatusMessage = '',
  onPause,
  onResume,
  onStop
}) {
  return (
    <div
      className="animate-entrance delay-500 flex items-center justify-between gap-space-lg bg-surface-container-high/80 backdrop-blur-sm border border-primary/10 text-on-surface rounded-2xl p-space-lg shadow-sm transition-all duration-300"
      id="voiceToast"
    >
      <div className="flex items-center gap-space-md">
        <div className="w-12 h-12 rounded-2xl bg-secondary-fixed text-on-secondary-fixed flex items-center justify-center shrink-0 shadow-sm relative overflow-hidden">
          <span className="material-symbols-outlined text-[26px]">record_voice_over</span>
        </div>


        <div className="hidden sm:flex items-center gap-1 h-6 px-2 bg-surface-container-lowest/80 rounded-full border border-primary/10" id="soundWaveform" title={speechStatusMessage || t.voiceCompanionTitle} aria-live="polite">
          <span className={`w-1 bg-secondary rounded-full ${speechStatus === 'speaking' ? 'bar-1' : 'h-1'}`}></span>
          <span className={`w-1 bg-primary rounded-full ${speechStatus === 'speaking' ? 'bar-2' : 'h-1'}`}></span>
          <span className={`w-1 bg-tertiary-container rounded-full ${speechStatus === 'speaking' ? 'bar-3' : 'h-1'}`}></span>
          <span className={`w-1 bg-secondary rounded-full ${speechStatus === 'speaking' ? 'bar-4' : 'h-1'}`}></span>
        </div>

        <div className="flex flex-col">
          <span className="font-label-md text-[13px] text-primary font-bold uppercase tracking-wider flex items-center gap-1.5">
            <span className={`w-2 h-2 rounded-full ${speechStatus === 'speaking' ? 'bg-primary animate-pulse' : 'bg-outline-variant'}`}></span>
            {t.voiceCompanionTitle}
          </span>
          <p className="font-body-lg text-body-lg text-on-surface mt-0.5 transition-all duration-300" id="toastMessage">
            {speechStatusMessage || lastSpokenMessage || t.defaultVoiceToast}
          </p>
        </div>
      </div>

      <button
        aria-label={`${t.repeatAudio}: ${lastSpokenMessage || t.defaultVoiceToast}`}
        className="px-space-lg py-2.5 rounded-xl bg-surface-container-lowest text-on-surface font-label-md text-label-md shadow-sm shrink-0 hover:bg-surface-container-low hover:-translate-y-0.5 border border-primary/10 transition-all duration-200 active:scale-95 flex items-center gap-1 cursor-pointer"
        onClick={() => playAudioPrompt(lastSpokenMessage || t.defaultVoiceToast)}
        type="button"
      >
        <span className="material-symbols-outlined text-[18px]">replay</span>
        <span>{t.repeatAudio}</span>
      </button>
      {(speechStatus === 'speaking' || speechStatus === 'starting') && <button aria-label={t.commonPause} className="min-h-11 rounded-xl border border-outline-variant px-3" onClick={onPause} type="button"><span className="material-symbols-outlined">pause</span></button>}
      {speechStatus === 'paused' && <button aria-label={t.commonResume} className="min-h-11 rounded-xl border border-outline-variant px-3" onClick={onResume} type="button"><span className="material-symbols-outlined">play_arrow</span></button>}
      {['speaking', 'starting', 'paused'].includes(speechStatus) && <button aria-label={t.commonStop} className="min-h-11 rounded-xl border border-outline-variant px-3" onClick={onStop} type="button"><span className="material-symbols-outlined">stop</span></button>}
    </div>
  );
}
