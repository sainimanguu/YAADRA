import React from 'react';

export default function SpeechReadButton({ playAudioPrompt, text, label, className = '' }) {
  const content = String(text || '').trim();
  if (!content || !playAudioPrompt) return null;

  return (
    <button
      aria-label={`${label}. ${content}`}
      className={`inline-flex min-h-11 min-w-11 items-center justify-center rounded-full bg-secondary-fixed text-on-secondary-fixed transition hover:bg-secondary-fixed-dim focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary ${className}`}
      onClick={() => playAudioPrompt(content)}
      title={label}
      type="button"
    >
      <span aria-hidden="true" className="material-symbols-outlined">volume_up</span>
    </button>
  );
}
