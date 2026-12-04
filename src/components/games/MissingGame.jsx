import React, { useCallback, useEffect, useRef, useState } from 'react';
import GameRewardScreen, { celebrateGameSuccess } from './GameRewardScreen';
import {
  canTransitionMissingGame,
  createMissingGameRound,
  isCorrectMissingAnswer,
  isValidMissingGameRound
} from './missingGameLogic';

const SHOW_MISSING_MS = 650;

function nowMs() {
  return Date.now();
}

export default function MissingGame({ isOpen, onClose, onComplete, level, t, playAudioPrompt }) {
  const [round, setRound] = useState(() => {
    try {
      return { ...createMissingGameRound(level), roundId: 1 };
    } catch {
      return null;
    }
  });
  const [phase, setPhase] = useState(round ? 'preparing' : 'error');
  const [timer, setTimer] = useState(round?.observationSeconds ?? 0);
  const [answerCorrect, setAnswerCorrect] = useState(false);
  const phaseRef = useRef(round ? 'preparing' : 'error');
  const roundIdRef = useRef(round?.roundId ?? 0);
  const submittedRoundRef = useRef(null);
  const observationStartedAtRef = useRef(null);
  const observationDeadlineRef = useRef(null);

  const transitionTo = useCallback((nextPhase, expectedRoundId = roundIdRef.current) => {
    if (expectedRoundId !== roundIdRef.current || !canTransitionMissingGame(phaseRef.current, nextPhase)) return false;
    phaseRef.current = nextPhase;
    setPhase(nextPhase);
    return true;
  }, []);

  const startNewGame = useCallback(() => {
    const roundId = roundIdRef.current + 1;
    roundIdRef.current = roundId;
    submittedRoundRef.current = null;
    observationStartedAtRef.current = null;
    observationDeadlineRef.current = null;
    let preparedRound;
    try {
      preparedRound = createMissingGameRound(level);
    } catch {
      setRound(null);
      setTimer(0);
      setAnswerCorrect(false);
      phaseRef.current = 'error';
      setPhase('error');
      return;
    }
    setRound({ ...preparedRound, roundId });
    setTimer(preparedRound.observationSeconds);
    setAnswerCorrect(false);
    phaseRef.current = 'preparing';
    setPhase('preparing');
  }, [level]);

  // This game uses local Unicode emoji, not remote image URLs. Validate the complete
  // object set, then let React/browser paint it before the observation countdown starts.
  useEffect(() => {
    if (!isOpen || phase !== 'preparing' || !round) return undefined;
    const roundId = round.roundId;
    if (!isValidMissingGameRound(round)) {
      transitionTo('error', roundId);
      return undefined;
    }

    let firstPaintDelay;
    let secondPaintDelay;
    let cancelled = false;
    firstPaintDelay = window.setTimeout(() => {
      secondPaintDelay = window.setTimeout(() => {
        if (cancelled || roundId !== roundIdRef.current || phaseRef.current !== 'preparing') return;
        setTimer(round.observationSeconds);
        transitionTo('observing', roundId);
      }, 16);
    }, 16);

    return () => {
      cancelled = true;
      window.clearTimeout(firstPaintDelay);
      window.clearTimeout(secondPaintDelay);
    };
  }, [isOpen, phase, round, transitionTo]);

  useEffect(() => {
    if (!isOpen || phase !== 'observing' || !round) return undefined;
    const roundId = round.roundId;
    let countdownDelay;
    let interval = 0;

    const beginCountdown = () => {
      if (!isOpen || roundId !== roundIdRef.current || phaseRef.current !== 'observing') return;
      const startedAt = nowMs();
      observationStartedAtRef.current = startedAt;
      observationDeadlineRef.current = startedAt + round.observationSeconds * 1000;
      setTimer(round.observationSeconds);

      interval = window.setInterval(() => {
        if (roundId !== roundIdRef.current || phaseRef.current !== 'observing' || !observationDeadlineRef.current) {
          window.clearInterval(interval);
          return;
        }
        const remaining = Math.max(0, Math.ceil((observationDeadlineRef.current - nowMs()) / 1000));
        setTimer((current) => current === remaining ? current : remaining);
        if (remaining === 0) {
          window.clearInterval(interval);
          transitionTo('showMissing', roundId);
        }
      }, 100);
    };

    countdownDelay = window.setTimeout(beginCountdown, 16);
    return () => {
      window.clearTimeout(countdownDelay);
      window.clearInterval(interval);
    };
  }, [isOpen, phase, round, transitionTo]);

  useEffect(() => {
    if (!isOpen || phase !== 'showMissing' || !round) return undefined;
    const roundId = round.roundId;
    const timeout = window.setTimeout(() => transitionTo('answering', roundId), SHOW_MISSING_MS);
    return () => window.clearTimeout(timeout);
  }, [isOpen, phase, round, transitionTo]);

  const handleSelect = (selectedObjectId) => {
    const activeRound = round;
    if (
      !isOpen
      || !activeRound
      || phaseRef.current !== 'answering'
      || submittedRoundRef.current === activeRound.roundId
    ) return;

    submittedRoundRef.current = activeRound.roundId;
    const correct = isCorrectMissingAnswer(activeRound, selectedObjectId);
    const elapsedSeconds = observationStartedAtRef.current
      ? Math.max(0, (nowMs() - observationStartedAtRef.current) / 1000)
      : activeRound.observationSeconds;
    if (!transitionTo('result', activeRound.roundId)) return;

    setAnswerCorrect(correct);
    const accuracy = correct ? 100 : 0;
    if (correct) celebrateGameSuccess();
    onComplete?.(accuracy, elapsedSeconds, {
      correctAnswers: correct ? 1 : 0,
      incorrectAnswers: correct ? 0 : 1,
      attempts: 1,
      durationSeconds: elapsedSeconds
    });
  };

  if (!isOpen) return null;

  const promptToRead = phase === 'preparing' || phase === 'observing'
    ? t.missingRememberPrompt
    : t.missingRecallPrompt;
  const displayedObjects = phase === 'observing' ? round?.objects : round?.visibleObjects;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-on-surface/50 backdrop-blur-md animate-entrance">
      <div className="bg-surface-container-lowest max-w-2xl w-full rounded-3xl p-space-xl border border-primary/20 shadow-2xl overflow-hidden relative">
        <div className="flex items-center justify-between pb-space-md border-b border-primary/10 mb-space-lg">
          <div className="flex items-center gap-space-sm">
            <div className="w-12 h-12 rounded-2xl bg-tertiary-container/10 text-tertiary-container flex items-center justify-center font-bold">
              <span className="material-symbols-outlined text-[28px]" aria-hidden="true">visibility_off</span>
            </div>
            <div>
              <h2 className="font-headline-md text-headline-md text-on-surface">{t.gameMissing}</h2>
              <span className="font-label-md text-[13px] text-tertiary-container bg-tertiary-container/10 px-2 py-0.5 rounded-md">
                {t.level} {round?.level ?? level}
              </span>
            </div>
          </div>
          <button
            aria-label={t.listenInstructions}
            title={t.listenInstructions}
            className="mr-2 min-h-11 min-w-11 rounded-full bg-secondary-fixed text-on-secondary-fixed"
            onClick={() => playAudioPrompt(promptToRead)}
            type="button"
          >
            <span className="material-symbols-outlined" aria-hidden="true">volume_up</span>
          </button>
          <button
            aria-label={t.commonClose}
            type="button"
            className="w-10 h-10 rounded-full bg-surface-container-high hover:bg-surface-container-highest text-on-surface flex items-center justify-center transition-all cursor-pointer"
            onClick={onClose}
          >
            <span className="material-symbols-outlined text-[24px]" aria-hidden="true">close</span>
          </button>
        </div>

        {phase === 'preparing' && (
          <div className="flex min-h-72 flex-col items-center justify-center gap-3 py-space-xl text-primary" role="status">
            <span className="material-symbols-outlined animate-spin text-[42px]" aria-hidden="true">progress_activity</span>
            <p className="font-body-lg">{t.commonLoading}</p>
          </div>
        )}

        {phase === 'error' && (
          <div className="flex min-h-72 flex-col items-center justify-center gap-4 py-space-xl text-center" role="alert">
            <span className="material-symbols-outlined text-[48px] text-tertiary-container" aria-hidden="true">image_not_supported</span>
            <p className="font-body-lg text-on-surface-variant">{t.missingLoadError}</p>
            <div className="flex w-full max-w-md gap-3">
              <button type="button" onClick={onClose} className="min-h-12 flex-1 rounded-xl bg-surface-container-high text-on-surface font-headline-sm">
                {t.commonClose}
              </button>
              <button type="button" onClick={startNewGame} className="min-h-12 flex-1 rounded-xl bg-primary text-on-primary font-headline-sm">
                {t.commonTryAgain}
              </button>
            </div>
          </div>
        )}

        {phase === 'observing' && round && (
          <div className="flex flex-col items-center py-space-xl">
            <p className="font-headline-sm text-on-surface-variant mb-space-lg text-center">
              {t.missingRememberPrompt}<br />
              <span className="text-error font-bold text-[24px]" aria-live="off">{timer}</span>{' '}
              {t.missingSecondsRemaining}
            </p>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-space-md bg-surface-container-high p-space-lg rounded-3xl w-full max-w-md place-items-center">
              {round.objects.map((object) => (
                <div
                  key={object.objectId}
                  role="img"
                  aria-label={object.label}
                  className="flex h-16 w-16 items-center justify-center text-[48px] leading-none"
                >
                  {object.emoji}
                </div>
              ))}
            </div>
          </div>
        )}

        {(phase === 'showMissing' || phase === 'answering') && round && (
          <div className="flex flex-col items-center py-space-md animate-entrance">
            <p className="font-headline-sm text-on-surface mb-space-md text-center" aria-live="polite">
              {t.missingRecallPrompt}
            </p>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-space-md bg-surface-container-high p-space-lg rounded-3xl w-full max-w-md place-items-center mb-space-xl">
              {displayedObjects.map((object) => (
                <div
                  key={object.objectId}
                  role="img"
                  aria-label={object.label}
                  className="flex h-16 w-16 items-center justify-center text-[48px] leading-none"
                >
                  {object.emoji}
                </div>
              ))}
            </div>

            {phase === 'answering' && (
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-space-md w-full" role="group" aria-label={t.missingRecallPrompt}>
                {round.options.map((object) => (
                  <button
                    key={object.objectId}
                    type="button"
                    aria-label={object.label}
                    onClick={() => handleSelect(object.objectId)}
                    className="flex min-h-24 flex-col items-center justify-center rounded-2xl border-2 border-surface-container-high bg-surface-container-lowest py-space-md shadow-sm transition-all hover:border-tertiary hover:bg-tertiary-container/10 cursor-pointer group"
                  >
                    <span className="text-[48px] leading-none group-hover:scale-110 transition-transform" aria-hidden="true">{object.emoji}</span>
                  </button>
                ))}
              </div>
            )}
          </div>
        )}

        {phase === 'result' && answerCorrect && (
          <GameRewardScreen
            onPlayAgain={startNewGame}
            onClose={onClose}
            t={t}
            playAudioPrompt={playAudioPrompt}
          />
        )}

        {phase === 'result' && !answerCorrect && (
          <div className="flex flex-col items-center py-space-xl animate-entrance" role="status">
            <span className="material-symbols-outlined text-[80px] text-error mb-4" aria-hidden="true">sentiment_satisfied</span>
            <h2 className="font-headline-lg text-on-surface mb-2">{t.missingWrongTitle}</h2>
            <p className="font-body-lg text-on-surface-variant text-center mb-6">{t.missingWrongDescription}</p>
            <div className="flex w-full gap-4">
              <button
                type="button"
                onClick={onClose}
                className="flex-1 h-12 rounded-xl bg-surface-container-high text-on-surface font-headline-sm hover:bg-surface-container-highest transition-all"
              >
                {t.commonClose}
              </button>
              <button
                type="button"
                onClick={startNewGame}
                className="flex-1 h-12 rounded-xl bg-primary text-on-primary font-headline-sm hover:bg-primary/90 transition-all"
              >
                {t.commonTryAgain}
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
