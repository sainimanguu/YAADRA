import React, { useState, useEffect } from 'react';
import GameRewardScreen, { celebrateGameSuccess } from './GameRewardScreen';

const ICONS = ['📺', '📻', '☎️', '⌚', 'glasses', '🪑', '🚪', '🔑', '📘', '🌂', '🎒', '👞', '👒', '☕'];

export default function MissingGame({ isOpen, onClose, onComplete, level, t, playAudioPrompt }) {
  const [phase, setPhase] = useState('memorize'); // 'memorize', 'recall', 'reward'
  const [fullSet, setFullSet] = useState([]);
  const [missingItem, setMissingItem] = useState(null);
  const [options, setOptions] = useState([]);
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
      setPhase('recall');
    }
    return () => clearInterval(interval);
  }, [phase, timer]);

  if (!isOpen) return null;

  const startNewGame = () => {
    const numItems = [3, 4, 5, 7, 9][Math.max(0, Math.min(4, level - 1))];
    const viewTime = [10, 9, 8, 7, 6][Math.max(0, Math.min(4, level - 1))];
    
    // Choose items replacing 'glasses' string with emoji if needed
    const safeIcons = ICONS.map(i => i === 'glasses' ? '👓' : i);
    const shuffled = [...safeIcons].sort(() => 0.5 - Math.random());
    const items = shuffled.slice(0, numItems);
    
    // Pick one to hide
    const missing = items[Math.floor(Math.random() * items.length)];
    
    // Options: missing + 3 random distractors
    let opts = [missing];
    const distractorCount = [2, 3, 3, 4, 5][Math.max(0, Math.min(4, level - 1))];
    const distractors = shuffled.slice(numItems, numItems + distractorCount);
    for (let i = 0; opts.length < 4; i++) {
      if (!opts.includes(distractors[i])) opts.push(distractors[i]);
    }
    opts = opts.sort(() => 0.5 - Math.random());

    setFullSet(items);
    setMissingItem(missing);
    setOptions(opts);
    setTimer(viewTime);
    setStartTime(Date.now());
    setPhase('memorize');
    
  };

  const handleSelect = (selected) => {
    const responseTime = (Date.now() - startTime) / 1000;
    const accuracy = selected === missingItem ? 100 : 0;
    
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
             <div className="w-12 h-12 rounded-2xl bg-tertiary-container/10 text-tertiary-container flex items-center justify-center font-bold">
              <span className="material-symbols-outlined text-[28px]">visibility_off</span>
            </div>
            <div>
              <h2 className="font-headline-md text-headline-md text-on-surface">
                {t.gameMissing}
              </h2>
              <span className="font-label-md text-[13px] text-tertiary-container bg-tertiary-container/10 px-2 py-0.5 rounded-md">
                Level {level}
              </span>
            </div>
          </div>
          <button aria-label={t.listenInstructions} title={t.listenInstructions} className="mr-2 min-h-11 min-w-11 rounded-full bg-secondary-fixed text-on-secondary-fixed" onClick={() => playAudioPrompt(phase === 'memorize' ? t.missingRememberPrompt : t.missingRecallPrompt)} type="button"><span className="material-symbols-outlined">volume_up</span></button>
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
              {t.missingRememberPrompt}<br/>
              <span className="text-error font-bold text-[24px]">{timer}</span> seconds remaining
            </p>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-space-md bg-surface-container-high p-space-lg rounded-3xl w-full max-w-md place-items-center">
              {fullSet.map((item, idx) => (
                <div key={idx} className="text-[48px] animate-entrance">
                  {item}
                </div>
              ))}
            </div>
          </div>
        )}

        {phase === 'recall' && (
          <div className="flex flex-col items-center py-space-md animate-entrance">
            <p className="font-headline-sm text-on-surface mb-space-md text-center">
              {t.missingRecallPrompt}
            </p>
            
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-space-md bg-surface-container-high p-space-lg rounded-3xl w-full max-w-md place-items-center mb-space-xl opacity-75">
              {fullSet.map((item, idx) => (
                <div key={idx} className={`text-[48px] ${item === missingItem ? 'opacity-0' : ''}`}>
                  {item}
                </div>
              ))}
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-space-md w-full">
              {options.map((item, idx) => (
                <button
                  key={idx}
                  onClick={() => handleSelect(item)}
                  className="flex flex-col items-center justify-center py-space-lg rounded-2xl border-2 border-surface-container-high bg-surface-container-lowest hover:border-tertiary hover:bg-tertiary-container/10 transition-all cursor-pointer shadow-sm group"
                >
                  <span className="text-[48px] group-hover:scale-110 transition-transform">{item}</span>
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
