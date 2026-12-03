import React, { useState, useEffect } from 'react';
import GameRewardScreen, { celebrateGameSuccess } from './GameRewardScreen';

const ALL_ITEMS = [
  { id: 'mango', name: 'Mango', icon: '🥭' },
  { id: 'tea', name: 'Tea Cup', icon: '☕' },
  { id: 'keys', name: 'Keys', icon: '🔑' },
  { id: 'flower', name: 'Flower', icon: '🌸' },
  { id: 'umbrella', name: 'Umbrella', icon: '☂️' },
  { id: 'torch', name: 'Torch', icon: '🔦' },
  { id: 'rice', name: 'Rice Bowl', icon: '🍚' },
  { id: 'banana', name: 'Banana', icon: '🍌' },
  { id: 'book', name: 'Book', icon: '📘' },
  { id: 'radio', name: 'Radio', icon: '📻' },
  { id: 'hat', name: 'Hat', icon: '👒' },
  { id: 'ball', name: 'Ball', icon: '⚽' },
  { id: 'shoe', name: 'Shoe', icon: '👞' }
];

export default function BasketGame({ isOpen, onClose, onComplete, level, t, playAudioPrompt }) {
  const [phase, setPhase] = useState('memorize'); // 'memorize', 'recall', 'reward'
  const [targetItems, setTargetItems] = useState([]);
  const [options, setOptions] = useState([]);
  const [selectedItems, setSelectedItems] = useState([]);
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
    const numItems = [3, 4, 5, 6, 7][Math.max(0, Math.min(4, level - 1))];
    const viewTime = [10, 9, 8, 7, 6][Math.max(0, Math.min(4, level - 1))];
    
    // Shuffle and pick target items
    const shuffled = [...ALL_ITEMS].sort(() => 0.5 - Math.random());
    const targets = shuffled.slice(0, numItems);
    
    // Create options (targets + some distractors)
    const distractorCount = [2, 3, 3, 4, 5][Math.max(0, Math.min(4, level - 1))];
    const distractors = shuffled.slice(numItems, numItems + distractorCount);
    const allOptions = [...targets, ...distractors].sort(() => 0.5 - Math.random());

    setTargetItems(targets);
    setOptions(allOptions);
    setSelectedItems([]);
    setTimer(viewTime);
    setStartTime(Date.now());
    setPhase('memorize');
    
  };

  const handleToggleItem = (item) => {
    if (selectedItems.find(i => i.id === item.id)) {
      setSelectedItems(selectedItems.filter(i => i.id !== item.id));
    } else {
      setSelectedItems([...selectedItems, item]);
    }
  };

  const handleSubmit = () => {
    const responseTime = (Date.now() - startTime) / 1000;
    
    // Calculate accuracy
    let correctPicks = 0;
    selectedItems.forEach(item => {
      if (targetItems.find(t => t.id === item.id)) correctPicks++;
    });
    
    const missedTargets = targetItems.length - correctPicks;
    const wrongPicks = selectedItems.length - correctPicks;
    
    const totalMistakes = missedTargets + wrongPicks;
    const attempts = Math.max(1, correctPicks + totalMistakes);
    const accuracy = Math.round((correctPicks / attempts) * 100);

    onComplete(accuracy, responseTime, { correctAnswers: correctPicks, incorrectAnswers: totalMistakes, attempts, durationSeconds: responseTime });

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
             <div className="w-12 h-12 rounded-2xl bg-primary/10 text-primary flex items-center justify-center font-bold">
              <span className="material-symbols-outlined text-[28px]">shopping_basket</span>
            </div>
            <div>
              <h2 className="font-headline-md text-headline-md text-on-surface">
                {t.gameBasket}
              </h2>
              <span className="font-label-md text-[13px] text-primary bg-primary/10 px-2 py-0.5 rounded-md">
                Level {level}
              </span>
            </div>
          </div>
          <button aria-label={t.listenInstructions} title={t.listenInstructions} className="mr-2 min-h-11 min-w-11 rounded-full bg-secondary-fixed text-on-secondary-fixed" onClick={() => playAudioPrompt(phase === 'memorize' ? t.basketRememberPrompt : t.basketRecallPrompt)} type="button"><span className="material-symbols-outlined">volume_up</span></button>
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
              {t.basketRememberPrompt}<br/>
              <span className="text-error font-bold text-[24px]">{timer}</span> seconds remaining
            </p>
            <div className="flex flex-wrap justify-center gap-space-md p-space-xl bg-surface-container-high rounded-3xl border-2 border-primary/20 min-h-[200px] w-full max-w-md items-center">
              {targetItems.map(item => (
                <div key={item.id} className="text-[64px] animate-entrance">
                  {item.icon}
                </div>
              ))}
            </div>
          </div>
        )}

        {phase === 'recall' && (
          <div className="flex flex-col items-center py-space-md animate-entrance">
            <p className="font-headline-sm text-on-surface mb-space-lg text-center">
              {t.basketRecallPrompt}
            </p>
            <div className="grid grid-cols-3 sm:grid-cols-4 gap-space-md mb-space-xl w-full">
              {options.map(item => {
                const isSelected = selectedItems.find(i => i.id === item.id);
                return (
                  <button
                    key={item.id}
                    onClick={() => handleToggleItem(item)}
                    className={`flex flex-col items-center justify-center p-space-md rounded-2xl border-4 transition-all cursor-pointer shadow-sm ${
                      isSelected ? 'border-primary bg-primary/10 scale-105' : 'border-transparent bg-surface-container-high hover:bg-surface-container-highest'
                    }`}
                  >
                    <span className="text-[48px]">{item.icon}</span>
                  </button>
                );
              })}
            </div>
            <button
              onClick={handleSubmit}
              disabled={selectedItems.length === 0}
              className="w-full sm:w-auto px-space-2xl py-3 rounded-2xl bg-primary text-on-primary font-headline-sm shadow-md hover:bg-primary-container transition-all cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {t.checkAnswer}
            </button>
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
