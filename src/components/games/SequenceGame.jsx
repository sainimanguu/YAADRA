import React, { useState, useEffect } from 'react';
import GameRewardScreen, { celebrateGameSuccess } from './GameRewardScreen';

const ICONS = ['🍎', '🍌', '🍇', '🍉', '🚗', '🚌', '🚲', '🐶', '🐱', '🐰', '⭐', '🌙', '☀️'];

export default function SequenceGame({ isOpen, onClose, onComplete, level, t, playAudioPrompt }) {
  const [phase, setPhase] = useState('play'); 
  const [sequence, setSequence] = useState([]);
  const [options, setOptions] = useState([]);
  const [correctAnswer, setCorrectAnswer] = useState(null);
  const [startTime, setStartTime] = useState(null);

  useEffect(() => {
    if (isOpen) {
      startNewGame();
    }
  }, [isOpen]);

  if (!isOpen) return null;

  const startNewGame = () => {
    const shuffledIcons = [...ICONS].sort(() => 0.5 - Math.random());
    const A = shuffledIcons[0];
    const B = shuffledIcons[1];
    const C = shuffledIcons[2];
    
    const D = shuffledIcons[3];
    const patterns = [
      [A, B],
      [A, B, C],
      [A, B, B],
      [A, B, C, D],
      [A, B, C, D, C, B]
    ];
    const repeats = [2, 2, 3, 2, 2][Math.max(0, Math.min(4, level - 1))];
    const pattern = patterns[Math.max(0, Math.min(4, level - 1))];
    const seq = Array.from({ length: pattern.length * repeats }, (_, index) => pattern[index % pattern.length]);
    const ans = pattern[0];

    // Options: ans + 2 random from the used ones + 1 completely random
    let opts = [ans];
    const used = [A, B, C].filter(Boolean);
    const unused = used.filter(x => x !== ans);
    opts.push(unused[0]);
    if (unused.length > 1) opts.push(unused[1]);
    else opts.push(shuffledIcons[3]);
    
    while(opts.length < 4) {
      const rand = shuffledIcons[Math.floor(Math.random() * shuffledIcons.length)];
      if (!opts.includes(rand)) opts.push(rand);
    }
    
    opts = opts.sort(() => 0.5 - Math.random());

    setSequence(seq);
    setCorrectAnswer(ans);
    setOptions(opts);
    setStartTime(Date.now());
    setPhase('play');
    
  };

  const handleSelect = (selected) => {
    const responseTime = (Date.now() - startTime) / 1000;
    const accuracy = selected === correctAnswer ? 100 : 0;
    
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
             <div className="w-12 h-12 rounded-2xl bg-secondary/10 text-secondary flex items-center justify-center font-bold">
              <span className="material-symbols-outlined text-[28px]">pattern</span>
            </div>
            <div>
              <h2 className="font-headline-md text-headline-md text-on-surface">
                {t.gameSequence}
              </h2>
              <span className="font-label-md text-[13px] text-secondary bg-secondary/10 px-2 py-0.5 rounded-md">
                Level {level}
              </span>
            </div>
          </div>
          <button aria-label={t.listenInstructions} title={t.listenInstructions} className="mr-2 min-h-11 min-w-11 rounded-full bg-secondary-fixed text-on-secondary-fixed" onClick={() => playAudioPrompt(t.sequencePrompt)} type="button"><span className="material-symbols-outlined">volume_up</span></button>
          <button
            className="w-10 h-10 rounded-full bg-surface-container-high hover:bg-surface-container-highest text-on-surface flex items-center justify-center transition-all cursor-pointer"
            onClick={onClose}
          >
            <span className="material-symbols-outlined text-[24px]">close</span>
          </button>
        </div>

        {phase === 'play' && (
          <div className="flex flex-col items-center py-space-xl animate-entrance">
            <p className="font-headline-sm text-on-surface mb-space-2xl text-center">
              {t.sequencePrompt}
            </p>
            
            <div className="flex flex-wrap justify-center gap-space-sm sm:gap-space-md mb-space-2xl">
              {sequence.map((item, idx) => (
                <div key={idx} className="w-14 h-14 sm:w-20 sm:h-20 bg-surface-container-high rounded-2xl flex items-center justify-center text-[32px] sm:text-[48px] shadow-sm">
                  {item}
                </div>
              ))}
              <div className="w-14 h-14 sm:w-20 sm:h-20 bg-surface-container rounded-2xl border-2 border-dashed border-primary flex items-center justify-center text-[32px] sm:text-[48px] animate-pulse">
                ?
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-space-md w-full">
              {options.map((item, idx) => (
                <button
                  key={idx}
                  onClick={() => handleSelect(item)}
                  className="flex flex-col items-center justify-center py-space-lg rounded-2xl border-2 border-surface-container-high bg-surface-container-lowest hover:border-secondary hover:bg-secondary/5 transition-all cursor-pointer shadow-sm group"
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
