import React from 'react';

export default function SpeechStatusControls({ status, message, t, onPause, onResume, onStop }) {
  if (!['starting', 'speaking', 'paused', 'unavailable', 'unsupported', 'error'].includes(status)) return null;
  const active = ['starting', 'speaking', 'paused'].includes(status);
  return (
    <div className="fixed right-4 top-24 z-[60] flex max-w-[min(90vw,32rem)] items-center gap-2 rounded-2xl border border-primary/20 bg-surface-container-lowest/95 p-3 text-on-surface shadow-lg" role="status" aria-live="polite">
      <span className="material-symbols-outlined text-primary" aria-hidden="true">{status === 'speaking' ? 'graphic_eq' : status === 'paused' ? 'pause_circle' : status === 'error' || status === 'unsupported' || status === 'unavailable' ? 'info' : 'volume_up'}</span>
      <span className="min-w-0 flex-1 text-sm">{message}</span>
      {(status === 'starting' || status === 'speaking') && <button className="min-h-11 min-w-11 rounded-xl border border-outline-variant" aria-label={t.commonPause} title={t.commonPause} onClick={onPause} type="button"><span className="material-symbols-outlined">pause</span></button>}
      {status === 'paused' && <button className="min-h-11 min-w-11 rounded-xl border border-outline-variant" aria-label={t.commonResume} title={t.commonResume} onClick={onResume} type="button"><span className="material-symbols-outlined">play_arrow</span></button>}
      {active && <button className="min-h-11 min-w-11 rounded-xl border border-outline-variant" aria-label={t.commonStop} title={t.commonStop} onClick={onStop} type="button"><span className="material-symbols-outlined">stop</span></button>}
    </div>
  );
}
