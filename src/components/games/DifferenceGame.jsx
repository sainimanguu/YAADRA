import React, { useState, useEffect } from 'react';
import GameRewardScreen, { celebrateGameSuccess } from './GameRewardScreen';

const ICONS = ['🍎', '🍌', '🍇', '🍉', '🚗', '🚌', '🚲', '🐶', '🐱', '🐰', '⭐', '🌙', '☀️', '⚽', '🏀', '🎾'];

export default function DifferenceGame({ isOpen, onClose, onComplete, level, t, playAudioPrompt }) {
  const [phase, setPhase] = useState('memorize'); // 'memorize', 'blank', 'recall', 'reward'
  const [scene1, setScene1] = useState([]);
  const [scene2, setScene2] = useState([]);
  const [changedIndex, setChangedIndex] = useState(-1);
  const [timer, setTimer] = useState(5);
  const [startTime, setStartTime] = useState(null);

  useEffect(() => {
    if (isOpen) {
      startNewGame();
    }
  }, [isOpen]);

  useEffect(() => {
    let interval;
    if (phase === 'memorize' && timer > 0) {
      interval = setInterval(() => setTimer(prev => prev - 1), 1000);
    } else if (phase === 'memorize' && timer === 0) {
      setPhase('blank');
      setTimeout(() => {
        setPhase('recall');
      }, 1000); // 1 second blank screen
    }
    return () => clearInterval(interval);
  }, [phase, timer]);

  if (!isOpen) return null;

  const startNewGame = () => {
    const numItems = [4, 5, 6, 8, 10][Math.max(0, Math.min(4, level - 1))];
    const viewTime = [10, 9, 8, 7, 6][Math.max(0, Math.min(4, level - 1))];
    
    const shuffled = [...ICONS].sort(() => 0.5 - Math.random());
    const s1 = shuffled.slice(0, numItems);
    
    // Pick an index to change
    const changeIdx = Math.floor(Math.random() * numItems);
    
    // Pick a new item not in s1
    const unused = shuffled.slice(numItems);
    const newItem = unused[0];
    
    const s2 = [...s1];
    s2[changeIdx] = newItem;

    setScene1(s1);
    setScene2(s2);
    setChangedIndex(changeIdx);
    setTimer(viewTime);
    setStartTime(Date.now());
    setPhase('memorize');
    
  };

  const handleSelect = (idx) => {
    const responseTime = (Date.now() - startTime) / 1000;
    const accuracy = idx === changedIndex ? 100 : 0;
    
    onComplete(accuracy, responseTime, { correctAnswers: accuracy === 100 ? 1 : 0, incorrectAnswers: accuracy === 100 ? 0 : 1, attempts: 1, durationSeconds: responseTime });

    if (accuracy === 100) {
      celebrateGameSuccess();
      setPhase('reward');
    } else {
      setPhase('wrong');
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-on-surface/50 backdrop-blur-md animate-entrance">
      <div className="bg-surface-container-lowest max-w-2xl w-full rounded-3xl p-space-xl border border-primary/20 shadow-2xl overflow-hidden relative">
        <div className="flex items-center justify-between pb-space-md border-b border-primary/10 mb-space-lg">
          <div className="flex items-center gap-space-sm">
             <div className="w-12 h-12 rounded-2xl bg-error/10 text-error flex items-center justify-center font-bold">
              <span className="material-symbols-outlined text-[28px]">difference</span>
            </div>
            <div>
              <h2 className="font-headline-md text-headline-md text-on-surface">
                {t.gameDifference}
              </h2>
              <span className="font-label-md text-[13px] text-error bg-error/10 px-2 py-0.5 rounded-md">
                Level {level}
              </span>
            </div>
          </div>
          <button aria-label={t.listenInstructions} title={t.listenInstructions} className="mr-2 min-h-11 min-w-11 rounded-full bg-secondary-fixed text-on-secondary-fixed" onClick={() => playAudioPrompt(phase === 'memorize' ? t.differenceMemorizePrompt : t.differencePrompt)} type="button"><span className="material-symbols-outlined">volume_up</span></button>
          <button
            className="w-10 h-10 rounded-full bg-surface-container-high hover:bg-surface-container-highest text-on-surface flex items-center justify-center transition-all cursor-pointer"
            onClick={onClose}
          >
            <span className="material-symbols-outlined text-[24px]">close</span>
          </button>
        </div>

        {phase === 'memorize' && (
          <div className="flex flex-col items-center py-space-xl">
            <p className="font-headline-sm text-on-surface-variant mb-space-lg text-center">
              {t.differenceMemorizePrompt}<br/>
              <span className="text-error font-bold text-[24px]">{timer}</span> seconds remaining
            </p>
            <div className={`grid gap-space-md bg-surface-container-high p-space-lg rounded-3xl ${level >= 4 ? 'grid-cols-4' : level >= 3 ? 'grid-cols-3' : 'grid-cols-2'}`}>
              {scene1.map((item, idx) => (
                <div key={idx} className="w-20 h-20 sm:w-24 sm:h-24 bg-surface-container-lowest rounded-2xl flex items-center justify-center text-[48px] shadow-sm animate-entrance">
                  {item}
                </div>
              ))}
            </div>
          </div>
        )}

        {phase === 'blank' && (
          <div className="flex flex-col items-center py-space-xl animate-entrance">
             <div className="w-full max-w-md h-[300px] bg-surface-container rounded-3xl border border-dashed border-primary/20 flex items-center justify-center">
               <span className="material-symbols-outlined text-[48px] text-on-surface-variant animate-pulse">
                 hourglass_empty
               </span>
             </div>
          </div>
        )}

        {phase === 'recall' && (
          <div className="flex flex-col items-center py-space-md animate-entrance">
            <p className="font-headline-sm text-on-surface mb-space-lg text-center">
              {t.differencePrompt}
            </p>
            <div className={`grid gap-space-md bg-surface-container-high p-space-lg rounded-3xl ${level >= 4 ? 'grid-cols-4' : level >= 3 ? 'grid-cols-3' : 'grid-cols-2'}`}>
              {scene2.map((item, idx) => (
                <button
                  key={idx}
                  onClick={() => handleSelect(idx)}
                  className="w-20 h-20 sm:w-24 sm:h-24 bg-surface-container-lowest rounded-2xl flex items-center justify-center text-[48px] shadow-sm hover:border-2 hover:border-error hover:bg-error/10 transition-all cursor-pointer group"
                >
                  <span className="group-hover:scale-110 transition-transform">{item}</span>
                </button>
              ))}
            </div>
          </div>
        )}

        {phase === 'reward' && (
          <GameRewardScreen 
            onPlayAgain={startNewGame} 
            onClose={onClose} 
            t={t} 
            playAudioPrompt={playAudioPrompt} 
          />
        )}
        {phase === 'wrong' && (
          <div className="flex flex-col items-center py-space-xl animate-entrance">
            <span className="material-symbols-outlined text-[80px] text-error mb-4">cancel</span>
            <h2 className="font-headline-lg text-on-surface mb-2">Let’s try together</h2>
            <p className="font-body-lg text-on-surface-variant text-center mb-6">There is no rush. You can try another round or pause.</p>
            <div className="flex w-full gap-4">
              <button
                onClick={onClose}
                className="flex-1 h-12 rounded-xl bg-surface-container-high text-on-surface font-headline-sm hover:bg-surface-container-highest transition-all"
              >
                Close
              </button>
              <button
                onClick={startNewGame}
                className="flex-1 h-12 rounded-xl bg-primary text-on-primary font-headline-sm hover:bg-primary/90 transition-all"
              >
                Try Again
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
