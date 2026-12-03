import React, { useState, useEffect } from 'react';
import GameRewardScreen, { celebrateGameSuccess } from './GameRewardScreen';

const ITEMS = [
  { id: 'tea', icon: '☕', name: 'Assam Tea', type: 'food' },
  { id: 'rice', icon: '🍚', name: 'Rice', type: 'food' },
  { id: 'flower', icon: '🌸', name: 'Courtyard Flower', type: 'nature' },
  { id: 'mango', icon: '🥭', name: 'Mango', type: 'food' },
  { id: 'keys', icon: '🔑', name: 'House Keys', type: 'object' },
  { id: 'book', icon: '📘', name: 'Prayer Book', type: 'object' },
  { id: 'umbrella', icon: '🌂', name: 'Umbrella', type: 'object' },
  { id: 'radio', icon: '📻', name: 'Radio', type: 'object' },
  { id: 'mug', icon: '🍵', name: 'Tea Mug', type: 'food' },
  { id: 'bowl', icon: '🥣', name: 'Soup Bowl', type: 'food' },
  { id: 'spoon', icon: '🥄', name: 'Spoon', type: 'object' },
  { id: 'fork', icon: '🍴', name: 'Fork', type: 'object' },
  { id: 'hat', icon: '👒', name: 'Sun Hat', type: 'object' },
  { id: 'shoe', icon: '👞', name: 'Shoe', type: 'object' },
  { id: 'sunflower', icon: '🌻', name: 'Sunflower', type: 'nature' },
  { id: 'leaf', icon: '🍃', name: 'Leaf', type: 'nature' },
];

export default function RecognitionGame({ isOpen, onClose, onComplete, level, t, playAudioPrompt }) {
  const [phase, setPhase] = useState('play');
  const [target, setTarget] = useState(null);
  const [options, setOptions] = useState([]);
  const [startTime, setStartTime] = useState(null);

  useEffect(() => {
    if (isOpen) {
      startNewGame();
    }
  }, [isOpen]);

  if (!isOpen) return null;

  const startNewGame = () => {
    const shuffled = [...ITEMS].sort(() => 0.5 - Math.random());
    const ans = shuffled[0];
    const optionCount = [2, 3, 4, 5, 6][Math.max(0, Math.min(4, level - 1))];

    // Select options based on level
    let distractorPool = [];
    if (level <= 2) {

      distractorPool = shuffled.filter(i => i.type !== ans.type);
    } else {

      distractorPool = shuffled.filter(i => i.type === ans.type && i.id !== ans.id);
    }

    if (distractorPool.length < 2) {
      distractorPool = shuffled.filter(i => i.id !== ans.id);
    }

    let opts = [ans];
    const candidates = [...distractorPool, ...shuffled.filter((item) => item.id !== ans.id && !distractorPool.some((candidate) => candidate.id === item.id))];
    opts.push(...candidates.slice(0, optionCount - 1));

    opts = opts.sort(() => 0.5 - Math.random());

    setTarget(ans);
    setOptions(opts);
    setStartTime(Date.now());
    setPhase('play');

  };

  const handleSelect = (selected) => {
    const responseTime = (Date.now() - startTime) / 1000;
    const accuracy = selected.id === target.id ? 100 : 0;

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
            <div className="w-12 h-12 rounded-2xl bg-primary-container text-on-primary-container flex items-center justify-center font-bold">
              <span className="material-symbols-outlined text-[28px]">psychology</span>
            </div>
            <div>
              <h2 className="font-headline-md text-headline-md text-on-surface">
                {t.gameRecognition}
              </h2>
              <span className="font-label-md text-[13px] text-primary-container bg-primary-container/20 px-2 py-0.5 rounded-md">
                Level {level}
              </span>
            </div>
          </div>
          <button aria-label={t.listenInstructions} title={t.listenInstructions} className="mr-2 min-h-11 min-w-11 rounded-full bg-secondary-fixed text-on-secondary-fixed" onClick={() => playAudioPrompt(t.recognitionPrompt)} type="button"><span className="material-symbols-outlined">volume_up</span></button>
          <button
            className="w-10 h-10 rounded-full bg-surface-container-high hover:bg-surface-container-highest text-on-surface flex items-center justify-center transition-all cursor-pointer"
            onClick={onClose}
          >
            <span className="material-symbols-outlined text-[24px]">close</span>
          </button>
        </div>

        {phase === 'play' && target && (
          <div className="flex flex-col items-center py-space-xl animate-entrance">
            <p className="font-headline-sm text-on-surface mb-space-lg text-center">
              {t.recognitionPrompt}
            </p>

            <div className="w-32 h-32 sm:w-48 sm:h-48 bg-surface-container-high rounded-3xl flex items-center justify-center text-[80px] sm:text-[120px] mb-space-2xl shadow-inner border border-primary/10">
              {target.icon}
            </div>

            <div className="flex flex-col sm:flex-row w-full gap-space-md">
              {options.map((item, idx) => (
                <button
                  key={idx}
                  onClick={() => handleSelect(item)}
                  className="flex-1 py-space-xl px-space-md rounded-2xl border-2 border-surface-container-high bg-surface-container-lowest hover:border-primary-container hover:bg-primary-container/10 transition-all cursor-pointer shadow-sm group text-center"
                >
                  <span className="font-headline-sm text-[20px] text-on-surface group-hover:text-primary-container transition-colors">
                    {item.name}
                  </span>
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
