import React from 'react';

export default function MemoryActivityCard({ t, playAudioPrompt, onOpenMemoryGame }) {
  return (
    <section className="animate-entrance delay-200 relative bg-surface-container-lowest rounded-3xl p-space-2xl border border-primary/15 shadow-[0_12px_36px_-6px_rgba(18,82,56,0.1)] overflow-hidden mb-space-xl hover:shadow-[0_16px_40px_-4px_rgba(18,82,56,0.14)] transition-all duration-300">
      <div aria-hidden="true" className="absolute top-0 inset-x-0 h-1.5 bg-gradient-to-r from-primary via-tertiary-container to-secondary opacity-90 animate-pulse"></div>
      
      <div className="flex flex-col lg:flex-row items-stretch lg:items-center justify-between gap-space-2xl">
        <div className="flex flex-col max-w-2xl justify-center">
          <div className="flex items-center gap-space-sm mb-space-sm flex-wrap">
            <span className="px-space-md py-1 rounded-full bg-primary/10 text-primary border border-primary/20 font-label-md text-label-md flex items-center gap-space-2xs transition-all hover:bg-primary/15">
              <span className="material-symbols-outlined text-[18px]" style={{ fontVariationSettings: "'FILL' 1" }}>eco</span>
              {t.memoryTag}
            </span>
            <span className="px-space-md py-1 rounded-full bg-secondary-fixed/70 text-on-secondary-fixed border border-secondary/20 font-label-md text-label-md flex items-center gap-1">
              <span className="material-symbols-outlined text-[16px]">schedule</span> {t.threeMins}
            </span>
          </div>

          <h2 className="font-headline-lg text-[32px] text-on-surface mb-space-xs flex items-center gap-space-sm">
            <span>{t.memoryTitle}</span>
            <button
              className="audio-pulse-btn w-10 h-10 rounded-full bg-secondary-fixed/80 text-on-secondary-fixed flex items-center justify-center hover:bg-secondary-fixed hover:-translate-y-0.5 active:scale-95 transition-all duration-200 shadow-sm cursor-pointer"
              aria-label={t.noVoiceLabel}
              onClick={() => playAudioPrompt(t.memoryDesc)}
              title={t.noVoiceLabel}
              type="button"
            >
              <span className="material-symbols-outlined text-[22px]">volume_up</span>
            </button>
          </h2>

          <p className="font-body-xl text-body-xl text-on-surface-variant leading-relaxed">
            {t.memoryDesc}
          </p>
        </div>

        <div className="flex flex-col sm:flex-row items-center gap-space-xl shrink-0">
          <div className="w-32 h-32 md:w-36 md:h-36 rounded-3xl overflow-hidden shadow-md bg-surface-container-high relative shrink-0 ring-4 ring-primary/10 transition-transform duration-300 hover:scale-105">
            <img
              alt={t.familiarPhotoAlt}
              className="w-full h-full object-cover transition-transform duration-700 hover:scale-110"
              src="https://lh3.googleusercontent.com/aida-public/AB6AXuCc8VBlNT9JPjJzi8ibgw52nfAiHj0ZaLCKXt1ao0A-I6gE8kzHOXbsruZN5ewmZ1dCA_x084gAIxSemPNoRLVqJGq0wKFQRj4HndizzEyfqoscf7oJasSHBgQiOFVq6-6lOlRvJyXWTVfX0cMBC3VsMjf0Z-fr96pg5dTopKxkpVGEZiSY0tWfBWyGPNBbH8XR5Cadnchsq2sKTt2mUH3oiIqAK6yQmQhuWkrrnMUQ5-UMcHkLuaMRWg"
              onError={(e) => {
                e.target.src = "https://images.unsplash.com/photo-1544717305-2782549b5136?auto=format&fit=crop&w=400&q=80";
              }}
            />
            <div className="absolute bottom-2 right-2 w-8 h-8 rounded-full bg-primary text-on-primary flex items-center justify-center shadow-md">
              <span className="material-symbols-outlined text-[18px]">extension</span>
            </div>
          </div>

          <div className="flex flex-col w-full sm:w-auto items-center sm:items-start gap-space-2xs">
            <button
              className="w-full sm:w-auto min-w-[240px] h-touch-target-lg px-space-2xl rounded-2xl bg-primary text-on-primary font-headline-md text-headline-md flex items-center justify-center gap-space-md shadow-lg hover:bg-primary-container hover:shadow-xl hover:-translate-y-0.5 transition-all duration-200 active:scale-95 cursor-pointer"
              id="memoryActivityBtn"
              onClick={onOpenMemoryGame}
              type="button"
            >
              <span className="material-symbols-outlined text-[32px]" style={{ fontVariationSettings: "'FILL' 1" }}>play_arrow</span>
              <span>{t.playNow}</span>
            </button>
            <span className="font-label-md text-label-md text-on-surface-variant flex items-center gap-space-2xs mt-1">
              <span className="material-symbols-outlined text-[18px] text-primary">touch_app</span>
              {t.tapToStart}
            </span>
          </div>
        </div>
      </div>
    </section>
  );
}
