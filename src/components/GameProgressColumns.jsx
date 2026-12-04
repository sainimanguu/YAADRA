import React from 'react';
import { formatTranslation } from '../data/translations';

const GAME_META = {
  basket: {
    icon: 'shopping_basket',
    accentBg: 'bg-primary/10',
    accentText: 'text-primary',
    barColor: 'bg-primary',
    borderColor: 'border-primary/20'
  },
  sequence: {
    icon: 'pattern',
    accentBg: 'bg-secondary/10',
    accentText: 'text-secondary',
    barColor: 'bg-secondary',
    borderColor: 'border-secondary/20'
  },
  missing: {
    icon: 'visibility_off',
    accentBg: 'bg-tertiary-container/10',
    accentText: 'text-tertiary-container',
    barColor: 'bg-tertiary-container',
    borderColor: 'border-tertiary-container/20'
  },
  recognition: {
    icon: 'psychology',
    accentBg: 'bg-primary-container/15',
    accentText: 'text-primary-container',
    barColor: 'bg-primary-container',
    borderColor: 'border-primary-container/25'
  },
  difference: {
    icon: 'difference',
    accentBg: 'bg-error/10',
    accentText: 'text-error',
    barColor: 'bg-error',
    borderColor: 'border-error/20'
  }
};

function formatPlayedDate(dateValue, language, t) {
  if (!dateValue) return t.notPlayedYet;
  const d = new Date(dateValue);
  if (Number.isNaN(d.getTime())) return t.notPlayedYet;
  const locale = language === 'Assamese' ? 'as-IN' : language === 'Hindi' ? 'hi-IN' : 'en-IN';
  return new Intl.DateTimeFormat(locale, {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit'
  }).format(d);
}

function getTranslatedGameName(gameId, fallbackName, t) {
  if (!t) return fallbackName;
  const map = {
    basket: t.gameBasket,
    sequence: t.gameSequence,
    missing: t.gameMissing,
    recognition: t.gameRecognition,
    difference: t.gameDifference
  };
  return map[gameId] || fallbackName;
}

export default function GameProgressColumns({
  gameProgressList = [],
  dailyGameProgress = [],
  onPlayGame,
  onOpenJourney,
  t,
  language
}) {
  return (
    <section className="animate-entrance delay-200 bg-surface-container-lowest rounded-3xl p-space-xl border border-primary/15 shadow-sm mb-space-xl">
      <div className="flex flex-wrap items-center justify-between gap-3 pb-space-md mb-space-lg border-b border-primary/10">
        <div>
          <span className="font-label-md text-[12px] uppercase tracking-wider text-primary font-bold">
            {t.cognitiveDomains}
          </span>
          <h2 className="font-headline-md text-[24px] text-on-surface flex items-center gap-2">
            <span className="material-symbols-outlined text-primary">view_column</span>
            {t.gameProgressColumns}
          </h2>
        </div>
        <span className="px-3 py-1 rounded-full bg-surface-container-high text-on-surface-variant font-label-md text-[13px]">
          {t.fiveGamesPersonalized}
        </span>
        {onOpenJourney && <button className="min-h-10 rounded-xl border border-primary/20 px-4 font-label-md text-[13px] text-primary hover:bg-primary/5" onClick={onOpenJourney} type="button">{t.viewJourney}</button>}
      </div>

      {/* 5 Separate Identifiable Game Columns */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
        {gameProgressList.map((game) => {
          const meta = GAME_META[game.gameId] || GAME_META.basket;
          const today = dailyGameProgress.find((entry) => entry.gameId === game.gameId);
          const currentLevel = today?.currentLevel || 1;
          const progressPercentage = today?.progressPercentage ?? 0;
          const levelSessions = today?.levelHistory?.find((entry) => Number(entry.level) === currentLevel)?.completedSessions || 0;
          const completionLabel = today?.expertLevelCompleted ? t.dailyExpertCompleted : today?.completedSessions ? t.dailyGameInProgress : t.pending;
          const statusStyle =
            today?.expertLevelCompleted
              ? 'bg-primary/15 text-primary border-primary/30'
              : today?.completedSessions
                ? 'bg-secondary-fixed/80 text-on-secondary-fixed border-secondary/30'
                : 'bg-surface-container-high text-on-surface-variant border-outline-variant/40';

          const displayName = getTranslatedGameName(game.gameId, game.gameName, t);

          return (
            <div
              key={game.gameId}
              data-testid={`game-column-${game.gameId}`}
              className={`flex flex-col justify-between rounded-2xl p-4 bg-surface-container-low/60 border ${meta.borderColor} shadow-sm hover:shadow-md transition-all`}
            >
              <div>
                {/* Header */}
                <div className="flex items-start justify-between gap-2 mb-3">
                  <div className={`w-11 h-11 rounded-xl ${meta.accentBg} ${meta.accentText} flex items-center justify-center shrink-0`}>
                    <span className="material-symbols-outlined text-[24px]">{meta.icon}</span>
                  </div>
                  <span className={`px-2.5 py-0.5 rounded-full font-label-md text-[11px] border ${statusStyle}`}>
                    {completionLabel}
                  </span>
                </div>

                <h3 className="font-headline-sm text-[17px] text-on-surface leading-snug">
                  {displayName}
                </h3>
                <p className="font-body-md text-[12px] text-on-surface-variant mt-0.5 mb-3">
                  {({ basket: t.domainBasket, sequence: t.domainSequence, missing: t.domainMissing, recognition: t.domainRecognition, difference: t.domainDifference })[game.gameId] || game.cognitiveDomain}
                </p>

                {/* Progress Bar */}
                <div className="mb-4">
                  <div className="flex items-center justify-between text-[13px] font-label-md mb-1">
                    <span className="text-on-surface-variant">{formatTranslation(t.levelProgressLabel, { level: currentLevel })}</span>
                    <span className={`font-bold ${meta.accentText}`}>{progressPercentage}%</span>
                  </div>
                  <div className="w-full h-2.5 rounded-full bg-surface-container-highest overflow-hidden">
                    <div
                      className={`h-full rounded-full ${meta.barColor} transition-all duration-500`}
                      style={{ width: `${progressPercentage}%` }}
                    />
                  </div>
                </div>

                {/* Metrics */}
                <dl className="grid grid-cols-2 gap-2 text-[13px] mb-4">
                  <div className="bg-surface-container-lowest rounded-xl p-2 border border-outline-variant/20">
                    <dt className="text-on-surface-variant text-[11px]">{t.sessionsInLevel}</dt>
                    <dd className="font-headline-sm text-[16px] text-on-surface">{levelSessions}</dd>
                  </div>
                  <div className="bg-surface-container-lowest rounded-xl p-2 border border-outline-variant/20">
                    <dt className="text-on-surface-variant text-[11px]">{t.historicalSessions}</dt>
                    <dd className="font-headline-sm text-[16px] text-primary">{game.totalSessions}</dd>
                  </div>
                  <div className="bg-surface-container-lowest rounded-xl p-2 border border-outline-variant/20">
                    <dt className="text-on-surface-variant text-[11px]">{t.latestScore}</dt>
                    <dd className="font-headline-sm text-[16px] text-on-surface">
                      {game.totalSessions > 0 ? `${game.latestScore}%` : '—'}
                    </dd>
                  </div>
                  <div className="bg-surface-container-lowest rounded-xl p-2 border border-outline-variant/20">
                    <dt className="text-on-surface-variant text-[11px]">{t.currentLevel}</dt>
                    <dd className="font-headline-sm text-[16px] text-secondary">{t.level} {currentLevel}</dd>
                  </div>
                </dl>

                <div className="text-[12px] text-on-surface-variant bg-surface-container-lowest rounded-xl p-2.5 border border-outline-variant/20 mb-3">
                  <span className="block text-[11px] uppercase tracking-wide opacity-75">{t.lastPlayed}</span>
                  <span className="font-medium text-on-surface">{formatPlayedDate(game.lastPlayedAt, language, t)}</span>
                </div>
              </div>

              {onPlayGame && (
                <button
                  type="button"
                  onClick={() => onPlayGame(game.gameId)}
                  disabled={Boolean(today?.expertLevelCompleted)}
                  className="w-full h-10 rounded-xl bg-primary text-on-primary font-label-md text-[14px] flex items-center justify-center gap-1.5 hover:bg-primary-container transition-all cursor-pointer disabled:cursor-not-allowed disabled:opacity-60"
                >
                  <span className="material-symbols-outlined text-[18px]">play_arrow</span>
                  <span>{today?.expertLevelCompleted ? t.dailyGameComplete : t.play}</span>
                </button>
              )}
            </div>
          );
        })}
      </div>
    </section>
  );
}
