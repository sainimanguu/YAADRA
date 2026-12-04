import React from 'react';
import { PERSONAL_MEMORY_GAMES } from './PersonalMemoryGame';

export default function GameSelectionModal({
  isOpen,
  onClose,
  onSelectGame,
  t,
  totalStars,
  gameProgressList = [],
  dailyGameProgress = []
}) {
  if (!isOpen) return null;

  const progressByGame = Object.fromEntries(
    gameProgressList.map((g) => [g.gameId, g])
  );
  const dailyByGame = Object.fromEntries(dailyGameProgress.map((g) => [g.gameId, g]));

  const games = [
    { id: 'basket', title: t.gameBasket, icon: 'shopping_basket', color: 'text-primary bg-primary/10' },
    { id: 'sequence', title: t.gameSequence, icon: 'pattern', color: 'text-secondary bg-secondary/10' },
    { id: 'missing', title: t.gameMissing, icon: 'visibility_off', color: 'text-tertiary-container bg-tertiary-container/10' },
    { id: 'recognition', title: t.gameRecognition, icon: 'psychology', color: 'text-primary-container bg-primary-container/10' },
    { id: 'difference', title: t.gameDifference, icon: 'difference', color: 'text-error bg-error/10' },
    ...PERSONAL_MEMORY_GAMES.map((game) => ({
      id: game.id,
      title: ({ 'who-is-this': t.memoryGameWho, 'where-taken': t.memoryGameWhere, 'remember-object': t.memoryGameObject, 'memory-questions': t.memoryGameQuestions, 'photo-matching': t.memoryGameMatching })[game.id],
      subtitle: ({ 'who-is-this': t.memoryGameWhoDesc, 'where-taken': t.memoryGameWhereDesc, 'remember-object': t.memoryGameObjectDesc, 'memory-questions': t.memoryGameQuestionsDesc, 'photo-matching': t.memoryGameMatchingDesc })[game.id],
      icon: game.icon,
      color: 'text-primary bg-primary/10'
    }))
  ];

  const handleGameSelect = (id) => {
    onSelectGame(id);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-on-surface/50 backdrop-blur-md animate-entrance">
      <div className="bg-surface-container-lowest max-w-2xl w-full rounded-3xl p-space-xl border border-primary/20 shadow-2xl overflow-hidden relative">
        <div className="flex items-center justify-between pb-space-md border-b border-primary/10 mb-space-lg">
          <div className="flex items-center gap-space-md">
            <div className="w-12 h-12 rounded-2xl bg-primary text-on-primary flex items-center justify-center font-bold">
              <span className="material-symbols-outlined text-[28px]">sports_esports</span>
            </div>
            <div>
              <h2 className="font-headline-md text-headline-md text-on-surface">
                {t.gameSelectionTitle}
              </h2>
              <div className="flex items-center gap-2 mt-1 font-label-md text-[14px]">
                <span className="text-on-surface-variant">{t.totalStars}:</span>
                <span className="inline-flex items-center gap-1 font-bold text-[#b27b00]">
                  <span className="material-symbols-outlined text-[18px] text-[#ffb300]" style={{ fontVariationSettings: "'FILL' 1" }}>star</span>
                  {totalStars}
                </span>
              </div>
            </div>
          </div>
          <button
            aria-label={t.commonClose}
            className="w-10 h-10 rounded-full bg-surface-container-high hover:bg-surface-container-highest text-on-surface flex items-center justify-center transition-all cursor-pointer"
            onClick={onClose}
            type="button"
          >
            <span className="material-symbols-outlined text-[24px]">close</span>
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-space-md max-h-[60vh] overflow-y-auto pr-2 pb-2">
          {games.map((game) => {
            const p = progressByGame[game.id];
            const daily = dailyByGame[game.id];
            const disabled = Boolean(daily?.expertLevelCompleted);
            return (
              <button
                key={game.id}
                onClick={() => handleGameSelect(game.id)}
                disabled={disabled}
                className="flex items-center gap-space-md p-space-md rounded-2xl border-2 border-surface-container-high hover:border-primary bg-surface-container-lowest hover:bg-primary/5 transition-all cursor-pointer text-left shadow-sm group disabled:cursor-not-allowed disabled:opacity-60"
              >
                <div className={`w-14 h-14 rounded-xl flex items-center justify-center transition-transform group-hover:scale-110 shrink-0 ${game.color}`}>
                  <span className="material-symbols-outlined text-[32px]">{game.icon}</span>
                </div>
                <div className="flex-1">
                  <span className="font-headline-sm text-[18px] text-on-surface block group-hover:text-primary transition-colors">
                    {game.title}
                  </span>
                  <span className="font-body-md text-[13px] text-on-surface-variant">
                    {game.subtitle || (daily
                      ? `${t.level} ${daily.currentLevel || 1} • ${daily.progressPercentage || 0}%${disabled ? ` · ${t.dailyExpertCompleted}` : ''}`
                      : p ? `${t.level} ${p.currentLevel} • ${p.overallProgress}%`
                      : t.tapToStart)}
                  </span>
                </div>
                <span className="material-symbols-outlined text-primary opacity-0 group-hover:opacity-100 transition-opacity">
                  chevron_right
                </span>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
