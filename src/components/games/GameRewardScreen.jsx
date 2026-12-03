import React from 'react';
import confetti from 'canvas-confetti';

export function celebrateGameSuccess() {
  confetti({ particleCount: 100, spread: 90, origin: { y: 0.6 } });
}

export default function GameRewardScreen({ onPlayAgain, onClose, t, playAudioPrompt }) {
  return (
    <div className="flex flex-col items-center text-center py-space-xl gap-space-md animate-entrance">
      <div className="w-24 h-24 rounded-full bg-primary/10 text-primary flex items-center justify-center shadow-inner relative">
        <span className="material-symbols-outlined text-[64px] animate-pulse text-[#ffb300]" style={{ fontVariationSettings: "'FILL' 1" }}>star</span>
      </div>
      <h3 className="font-headline-lg text-primary text-[28px] mt-2">
        {t.gameRewardTitle}
      </h3>
      <p className="font-body-xl text-on-surface-variant max-w-md">
        {t.gameRewardDesc} <br />
        <span className="font-bold text-[#ffb300]">{t.starEarned}</span>
      </p>

      <button aria-label={t.listenGameCompletion} className="min-h-11 rounded-xl border border-outline-variant px-4 font-semibold" onClick={() => playAudioPrompt(`${t.gameRewardDesc} ${t.starEarned}`)} type="button">
        <span className="material-symbols-outlined mr-2 align-middle">volume_up</span>{t.listenGameCompletion}
      </button>
      
      <div className="flex flex-col sm:flex-row items-center gap-space-md mt-space-lg w-full sm:w-auto">
        <button
          className="w-full sm:w-auto px-space-xl py-3 rounded-2xl bg-surface-container-high text-on-surface font-headline-sm hover:bg-surface-container-highest transition-all cursor-pointer shadow-sm"
          onClick={onPlayAgain}
          type="button"
        >
          {t.playAgain}
        </button>
        <button
          className="w-full sm:w-auto px-space-xl py-3 rounded-2xl bg-primary text-on-primary font-headline-sm shadow-md hover:bg-primary-container transition-all cursor-pointer"
          onClick={onClose}
          type="button"
        >
          {t.close}
        </button>
      </div>
    </div>
  );
}
