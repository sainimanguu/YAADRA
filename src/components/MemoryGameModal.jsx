import React, { useState } from 'react';
import confetti from 'canvas-confetti';

const MEMORY_CARDS = [
  {
    id: 1,
    titleAssamese: "ৰাতিপুৱাৰ গৰম অসমীয়া চাহ",
    titleEnglish: "Fresh Assam Morning Tea",
    image: "https://images.unsplash.com/photo-1576092768241-dec231879fc3?auto=format&fit=crop&w=600&q=80",
    audioText: "Assam Morning Tea: Warm spiced tea brewed in earthen clay cups."
  },
  {
    id: 2,
    titleAssamese: "চোতালৰ হালধীয়া গেন্দা ফুল",
    titleEnglish: "Courtyard Yellow Marigold Flowers",
    image: "https://images.unsplash.com/photo-1597848212624-a19eb35e2651?auto=format&fit=crop&w=600&q=80",
    audioText: "Courtyard Flowers: Bright yellow marigolds blooming in the courtyard garden."
  },
  {
    id: 3,
    titleAssamese: "পৰম্পৰাগত পাট-মুগাৰ মেখেলা চাদৰ",
    titleEnglish: "Traditional Mekhela Chador",
    image: "https://images.unsplash.com/photo-1610030469983-98e550d6193c?auto=format&fit=crop&w=600&q=80",
    audioText: "Mekhela Chador: Pure silk woven with red and golden motif embroidery."
  },
  {
    id: 4,
    titleAssamese: "আনন্দৰ বিহু ঢোল আৰু বাঁহী",
    titleEnglish: "Joyful Bihu Drum & Bamboo Flute",
    image: "https://images.unsplash.com/photo-1511671782779-c97d3d27a1d4?auto=format&fit=crop&w=600&q=80",
    audioText: "Bihu Music: The joyful rhythm of traditional drums and bamboo music."
  }
];

export default function MemoryGameModal({ isOpen, onClose, playAudioPrompt, t, language = 'English' }) {
  const [flippedCards, setFlippedCards] = useState([]);
  const [gameFinished, setGameFinished] = useState(false);

  if (!isOpen) return null;

  const handleCardClick = (card) => {
    if (flippedCards.includes(card.id)) return;
    
    const updated = [...flippedCards, card.id];
    setFlippedCards(updated);

    if (updated.length === MEMORY_CARDS.length) {
      setGameFinished(true);
      confetti({ particleCount: 80, spread: 80, origin: { y: 0.6 } });
    }
  };

  const handleRestart = () => {
    setFlippedCards([]);
    setGameFinished(false);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-on-surface/50 backdrop-blur-md animate-entrance">
      <div className="bg-surface-container-lowest max-w-2xl w-full rounded-3xl p- space-xl border border-primary/20 shadow-2xl overflow-hidden relative">
        {/* Header */}
        <div className="flex items-center justify-between pb-space-md border-b border-primary/10 mb-space-lg">
          <div className="flex items-center gap-space-sm">
            <div className="w-12 h-12 rounded-2xl bg-primary/10 text-primary flex items-center justify-center font-bold">
              <span className="material-symbols-outlined text-[28px]">extension</span>
            </div>
            <div>
              <h2 className="font-headline-md text-headline-md text-on-surface">
                {t.memoryTitle}
              </h2>
              <p className="font-body-md text-on-surface-variant text-[15px]">
                {t.memoryTag}
              </p>
            </div>
          </div>
          <button
            className="w-10 h-10 rounded-full bg-surface-container-high hover:bg-surface-container-highest text-on-surface flex items-center justify-center transition-all cursor-pointer"
            onClick={onClose}
            type="button"
          >
            <span className="material-symbols-outlined text-[24px]">close</span>
          </button>
        </div>

        {!gameFinished ? (
          <div>
            <div className="mb-space-lg flex flex-wrap items-center justify-center gap-3">
              <p className="font-body-lg text-on-surface text-center">{t.memoryDesc}</p>
              <button aria-label={t.listenInstructions} className="min-h-11 rounded-xl border border-outline-variant px-4 font-semibold" onClick={() => playAudioPrompt(t.memoryDesc)} type="button"><span className="material-symbols-outlined mr-2 align-middle">volume_up</span>{t.listenBtn}</button>
            </div>
            <div className="grid grid-cols-2 gap-space-md">
              {MEMORY_CARDS.map((card) => {
                const isFlipped = flippedCards.includes(card.id);
                return (
                  <div
                    key={card.id}
                    className={`h-44 rounded-2xl overflow-hidden border-2 cursor-pointer transition-all duration-500 transform hover:scale-[1.03] shadow-sm flex flex-col items-center justify-center p-2 relative ${
                      isFlipped
                        ? 'border-primary bg-primary/5'
                        : 'border-secondary/30 bg-surface-container-high hover:border-secondary'
                    }`}
                    onClick={() => handleCardClick(card)}
                  >
                    {isFlipped ? (
                      <div className="w-full h-full flex flex-col items-center">
                        <img
                          alt={card.titleEnglish}
                          className="w-full h-28 object-cover rounded-xl mb-1"
                          src={card.image}
                        />
                        <span className="font-label-md text-[14px] text-primary text-center font-bold line-clamp-1">
                          {language === 'Assamese' ? card.titleAssamese : card.titleEnglish}
                        </span>
                      </div>
                    ) : (
                      <div className="flex flex-col items-center justify-center text-secondary gap-1">
                        <span className="material-symbols-outlined text-[44px]">auto_awesome</span>
                        <span className="font-label-md text-[14px] font-bold">টিপক / Tap</span>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        ) : (
          <div className="flex flex-col items-center text-center py-space-xl gap-space-md">
            <div className="w-20 h-20 rounded-full bg-primary/10 text-primary flex items-center justify-center shadow-inner">
              <span className="material-symbols-outlined text-[48px]" style={{ fontVariationSettings: "'FILL' 1" }}>emoji_events</span>
            </div>
            <h3 className="font-headline-lg text-primary text-[28px]">
              চাবাশ্ব আইতা! (Wonderful Job!)
            </h3>
            <p className="font-body-xl text-on-surface-variant max-w-md">
              You completed today's peaceful photo memory game. Have a pleasant and relaxed day!
            </p>
            <div className="flex items-center gap-space-md mt-space-md">
              <button
                className="px-space-xl py-3 rounded-2xl bg-surface-container-high text-on-surface font-headline-sm hover:bg-surface-container-highest transition-all cursor-pointer"
                onClick={handleRestart}
                type="button"
              >
                Replay (পুনৰ খেলক)
              </button>
              <button
                className="px-space-xl py-3 rounded-2xl bg-primary text-on-primary font-headline-sm shadow-md hover:bg-primary-container transition-all cursor-pointer"
                onClick={onClose}
                type="button"
              >
                Close (বন্ধ কৰক)
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
