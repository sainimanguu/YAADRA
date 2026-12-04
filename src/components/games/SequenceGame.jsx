import React, { useCallback, useEffect, useRef, useState } from 'react';
import GameRewardScreen, { celebrateGameSuccess } from './GameRewardScreen';
import { createSequenceRound, isCorrectSequenceAnswer } from './sequenceGameLogic';

export default function SequenceGame({ isOpen, onClose, onComplete, level, t, playAudioPrompt }) {
  const [phase, setPhase] = useState('play');
  const [round, setRound] = useState(null);
  const [startTime, setStartTime] = useState(null);
  const [hasAnswered, setHasAnswered] = useState(false);
  const previousRound = useRef(null);
  const answered = useRef(false);

  const startNewGame = useCallback(() => {
    try {
      const nextRound = createSequenceRound(level, Math.random, previousRound.current);
      previousRound.current = nextRound;
      answered.current = false;
      setHasAnswered(false);
      setRound(nextRound);
      setStartTime(Date.now());
      setPhase('play');
    } catch (error) {
      console.error('Could not prepare a valid pattern round:', error);
      setRound(null);
      setPhase('prepare-error');
    }
  }, [level]);

  useEffect(() => {
    if (isOpen) startNewGame();
    else {
      answered.current = false;
      setHasAnswered(false);
      setRound(null);
      setStartTime(null);
      setPhase('play');
    }
  }, [isOpen, startNewGame]);

  const handleSelect = (optionId) => {
    if (!round || phase !== 'play' || answered.current) return;
    answered.current = true;
    setHasAnswered(true);
    const responseTime = Math.max(0, (Date.now() - startTime) / 1000);
    const accuracy = isCorrectSequenceAnswer(round, optionId) ? 100 : 0;
    onComplete?.(accuracy, responseTime, {
      correctAnswers: accuracy === 100 ? 1 : 0,
      incorrectAnswers: accuracy === 100 ? 0 : 1,
      attempts: 1,
      durationSeconds: responseTime
    });
    if (accuracy === 100) {
      celebrateGameSuccess();
      setPhase('reward');
    } else {
      setPhase('wrong');
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-on-surface/50 backdrop-blur-md animate-entrance">
      <div className="bg-surface-container-lowest max-w-2xl w-full rounded-3xl p-space-xl border border-primary/20 shadow-2xl overflow-hidden relative">
        <div className="flex items-center justify-between pb-space-md border-b border-primary/10 mb-space-lg">
          <div className="flex items-center gap-space-sm">
            <div className="w-12 h-12 rounded-2xl bg-secondary/10 text-secondary flex items-center justify-center font-bold">
              <span className="material-symbols-outlined text-[28px]">pattern</span>
            </div>
            <div>
              <h2 className="font-headline-md text-headline-md text-on-surface">{t.gameSequence}</h2>
              <span className="font-label-md text-[13px] text-secondary bg-secondary/10 px-2 py-0.5 rounded-md">{t.level} {level}</span>
            </div>
          </div>
          <button aria-label={t.listenInstructions} title={t.listenInstructions} className="mr-2 min-h-11 min-w-11 rounded-full bg-secondary-fixed text-on-secondary-fixed" onClick={() => playAudioPrompt(t.sequencePrompt)} type="button"><span className="material-symbols-outlined">volume_up</span></button>
          <button aria-label={t.commonClose} className="w-10 h-10 rounded-full bg-surface-container-high hover:bg-surface-container-highest text-on-surface flex items-center justify-center transition-all cursor-pointer" onClick={onClose} type="button">
            <span className="material-symbols-outlined text-[24px]">close</span>
          </button>
        </div>

        {phase === 'play' && round && <div className="flex flex-col items-center py-space-xl animate-entrance">
          <p className="font-headline-sm text-on-surface mb-space-2xl text-center">{t.sequencePrompt}</p>
          <div className="flex flex-wrap justify-center gap-space-sm sm:gap-space-md mb-space-2xl" aria-label={t.sequencePrompt}>
            {round.sequence.map((item, index) => <div key={`${round.patternId}:${index}:${item.objectId}`} className="w-14 h-14 sm:w-20 sm:h-20 bg-surface-container-high rounded-2xl flex items-center justify-center text-[32px] sm:text-[48px] shadow-sm" aria-label={item.objectId}>{item.visual}</div>)}
            <div className="w-14 h-14 sm:w-20 sm:h-20 bg-surface-container rounded-2xl border-2 border-dashed border-primary flex items-center justify-center text-[32px] sm:text-[48px] animate-pulse" aria-hidden="true">?</div>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-space-md w-full">
            {round.options.map((item) => <button
              key={item.objectId}
              onClick={() => handleSelect(item.objectId)}
              disabled={hasAnswered}
              aria-label={item.objectId}
              className="flex flex-col items-center justify-center py-space-lg rounded-2xl border-2 border-surface-container-high bg-surface-container-lowest hover:border-secondary hover:bg-secondary/5 transition-all cursor-pointer shadow-sm group disabled:cursor-not-allowed"
              type="button"
            ><span className="text-[48px] group-hover:scale-110 transition-transform">{item.visual}</span></button>)}
          </div>
        </div>}

        {phase === 'prepare-error' && <div role="alert" className="py-space-xl text-center"><p className="mb-5 text-on-surface-variant">{t.sequencePrepareError}</p><button onClick={startNewGame} className="min-h-11 rounded-xl bg-primary px-5 font-semibold text-on-primary" type="button">{t.commonTryAgain}</button></div>}
        {phase === 'reward' && <GameRewardScreen onPlayAgain={startNewGame} onClose={onClose} t={t} playAudioPrompt={playAudioPrompt} />}
        {phase === 'wrong' && <div className="flex flex-col items-center py-space-xl animate-entrance">
          <span className="material-symbols-outlined text-[80px] text-error mb-4">sentiment_satisfied</span>
          <h2 className="font-headline-lg text-on-surface mb-2">{t.sequenceWrongTitle}</h2>
          <p className="font-body-lg text-on-surface-variant text-center mb-6">{t.sequenceWrongDescription}</p>
          <div className="flex w-full gap-4">
            <button onClick={onClose} className="flex-1 h-12 rounded-xl bg-surface-container-high text-on-surface font-headline-sm" type="button">{t.commonClose}</button>
            <button onClick={startNewGame} className="flex-1 h-12 rounded-xl bg-primary text-on-primary font-headline-sm" type="button">{t.commonTryAgain}</button>
          </div>
        </div>}
      </div>
    </div>
  );
}
