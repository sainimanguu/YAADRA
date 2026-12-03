import React, { useEffect, useMemo, useState } from 'react';
import { formatTranslation } from '../../data/translations';

const translatedActivity = (id, t, field = 'title') => ({
  'who-is-this': field === 'title' ? t.memoryGameWho : t.memoryGameWhoDesc,
  'where-taken': field === 'title' ? t.memoryGameWhere : t.memoryGameWhereDesc,
  'remember-object': field === 'title' ? t.memoryGameObject : t.memoryGameObjectDesc,
  'memory-questions': field === 'title' ? t.memoryGameQuestions : t.memoryGameQuestionsDesc,
  'photo-matching': field === 'title' ? t.memoryGameMatching : t.memoryGameMatchingDesc
})[id];

export const PERSONAL_MEMORY_GAMES = [
  { id: 'who-is-this', title: 'Who Is This?', description: 'Enjoy familiar faces together.', icon: 'face', categories: ['Family', 'Friends'] },
  { id: 'where-taken', title: 'Where Was This Taken?', description: 'Visit a familiar place in a photo.', icon: 'photo_camera', categories: ['Places'] },
  { id: 'remember-object', title: 'Remember the Object', description: 'Look, then recall a familiar item.', icon: 'visibility', categories: ['Household objects', 'Personal items'] },
  { id: 'memory-questions', title: 'Memory Questions', description: 'Use a little clue to find a photo.', icon: 'chat', category: null },
  { id: 'photo-matching', title: 'Photo Matching', description: 'Find a familiar photo in the group.', icon: 'grid_view', category: null }
];

const chooseQuestionMemories = (memories, activity) => {
  let pool = memories.filter((memory) => memory.useInActivities);
  if (activity.categories) {
    const matching = pool.filter((memory) => activity.categories.includes(memory.category));
    if (matching.length) pool = matching;
  }
  return [...pool].sort(() => Math.random() - 0.5).slice(0, Math.min(5, pool.length));
};

function choicesFor(answer, allMemories) {
  const others = allMemories.filter((memory) => memory.id !== answer.id).sort(() => Math.random() - 0.5).slice(0, 3);
  return [...others, answer].sort(() => Math.random() - 0.5);
}

export default function PersonalMemoryGame({ isOpen, onClose, activityId, memories, patientName, t, playAudioPrompt }) {
  const activity = PERSONAL_MEMORY_GAMES.find((game) => game.id === activityId);
  const availableMemories = useMemo(() => activity ? chooseQuestionMemories(memories, activity) : [], [memories, activity]);
  const [round, setRound] = useState(0);
  const [choice, setChoice] = useState('');
  const [showAnswer, setShowAnswer] = useState(false);
  const [studying, setStudying] = useState(activityId === 'remember-object');

  useEffect(() => {
    setRound(0);
    setChoice('');
    setShowAnswer(false);
    setStudying(activityId === 'remember-object');
  }, [activityId, isOpen]);

  if (!isOpen || !activity) return null;
  const selectedMemory = availableMemories[round];
  const selectedMemories = memories.filter((memory) => memory.useInActivities);
  const choices = selectedMemory ? choicesFor(selectedMemory, selectedMemories) : [];
  const isQuestionActivity = activityId === 'memory-questions';
  const isMatchingActivity = activityId === 'photo-matching';
  const isRecallActivity = activityId === 'remember-object';
  const isCorrect = choice === selectedMemory?.id;
  const prompt = activityId === 'who-is-this'
    ? t.whoPrompt
    : activityId === 'where-taken'
      ? t.wherePrompt
      : activityId === 'remember-object'
        ? t.objectPrompt
        : isQuestionActivity
          ? t.questionsPrompt
          : t.matchingPrompt;

  const next = () => {
    if (round + 1 >= availableMemories.length) {
      setRound(availableMemories.length);
    } else {
      setRound((value) => value + 1);
      setChoice('');
      setShowAnswer(false);
      setStudying(isRecallActivity);
    }
  };

  const finishStudy = () => {
    setStudying(false);
  };

  const imageChoices = isMatchingActivity;

  return (
    <div className="fixed inset-0 z-[65] flex items-center justify-center bg-on-surface/60 p-3 sm:p-6" role="presentation">
      <section aria-labelledby="personal-memory-game-title" aria-modal="true" className="max-h-[94vh] w-full max-w-3xl overflow-y-auto rounded-[28px] bg-surface-container-lowest p-5 shadow-2xl sm:p-8" role="dialog">
        <div className="mb-5 flex items-start justify-between gap-4">
          <div><span className="inline-flex items-center gap-2 rounded-full bg-primary/10 px-3 py-1.5 text-[13px] font-semibold text-primary"><span className="material-symbols-outlined text-[17px]">{activity.icon}</span> {t.memoryGameLabel}</span><h2 className="mt-2 font-headline-lg text-[26px] text-on-surface" id="personal-memory-game-title">{translatedActivity(activityId, t)}</h2></div>
          <button aria-label={t.commonClose} className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-surface-container-high text-on-surface hover:bg-surface-container-highest" onClick={onClose} type="button"><span className="material-symbols-outlined">close</span></button>
        </div>

        {availableMemories.length === 0 ? (
          <div className="rounded-2xl bg-surface-container-low p-7 text-center"><span className="material-symbols-outlined text-[42px] text-primary">photo_library</span><h3 className="mt-2 font-headline-sm text-[20px] text-on-surface">{t.memoryChooseFirst}</h3><p className="mx-auto mt-1 max-w-md text-[14px] leading-6 text-on-surface-variant">{formatTranslation(t.memoryAskCaregiver, { name: patientName || t.patientName })}</p><button className="mt-4 min-h-12 rounded-xl bg-primary px-5 font-label-md text-on-primary" onClick={onClose} type="button">{t.commonClose}</button></div>
        ) : round >= availableMemories.length ? (
          <div className="rounded-2xl bg-primary/[0.04] px-6 py-12 text-center"><span className="material-symbols-outlined text-[48px] text-primary">favorite</span><h3 className="mt-3 font-headline-sm text-[23px] text-on-surface">{t.lovelyMoment}</h3><p className="mt-2 text-[15px] text-on-surface-variant">{t.memoryNoScore}</p><button className="mt-6 min-h-12 rounded-xl bg-primary px-6 font-label-md text-on-primary" onClick={onClose} type="button">{t.commonDone}</button></div>
        ) : selectedMemory && (
          <div>
            <div className="mb-4 flex items-center justify-between text-[13px] text-on-surface-variant"><span>{studying ? t.takeMoment : formatTranslation(t.photoCount, { current: round + 1, total: availableMemories.length })}</span><span className="rounded-full bg-surface-container-low px-3 py-1">{t.takeYourTime}</span></div>
            <div className="rounded-[22px] bg-surface-container-low p-4 sm:p-5">
              {studying ? (
                <>
                  <div className="mb-4 flex items-center justify-center gap-2"><p className="text-center text-[17px] font-semibold text-on-surface">{t.lookFamiliar}</p><button aria-label={t.listenInstructions} className="min-h-11 min-w-11 rounded-full bg-secondary-fixed text-on-secondary-fixed" onClick={() => playAudioPrompt(t.lookFamiliar)} type="button"><span className="material-symbols-outlined">volume_up</span></button></div>
                  <img alt={t.familiarObjectAlt} className="mx-auto max-h-[45vh] w-full rounded-2xl object-contain" src={selectedMemory.imageUrl} />
                  <button className="mt-4 min-h-12 w-full rounded-xl bg-primary px-5 font-label-md text-on-primary" onClick={finishStudy} type="button">{t.hadLook}</button>
                </>
              ) : (
                <>
                  {isQuestionActivity && <p className="mb-4 rounded-2xl bg-secondary-fixed px-4 py-3 text-[15px] leading-6 text-on-secondary-fixed">{selectedMemory.description || formatTranslation(t.memoryClue, { name: selectedMemory.title })}</p>}
                  <img alt={t.familiarPhotoAlt} className="mx-auto max-h-[42vh] w-full rounded-2xl object-contain" src={selectedMemory.imageUrl} />
                  <div className="mt-4 flex items-center justify-center gap-2"><p className="text-center font-headline-sm text-[20px] text-on-surface">{prompt}</p><button aria-label={t.listenInstructions} className="min-h-11 min-w-11 rounded-full bg-secondary-fixed text-on-secondary-fixed" onClick={() => playAudioPrompt(isQuestionActivity && selectedMemory.description ? `${prompt} ${selectedMemory.description}` : prompt)} type="button"><span className="material-symbols-outlined">volume_up</span></button></div>
                  {isRecallActivity && <p className="mt-1 text-center text-[14px] text-on-surface-variant">{t.thinkBack}</p>}
                  <div className={`mt-4 grid gap-3 ${imageChoices ? 'grid-cols-2' : 'sm:grid-cols-2'}`}>
                    {choices.map((item) => (
                      <button aria-pressed={choice === item.id} className={`flex min-h-14 items-center gap-3 rounded-2xl border-2 p-2 text-left transition ${choice === item.id ? 'border-primary bg-primary/10' : 'border-outline-variant/70 bg-surface-container-lowest hover:border-primary/50'}`} key={item.id} onClick={() => { setChoice(item.id); setShowAnswer(false); }} type="button">
                        {imageChoices && <img alt="" className="h-16 w-16 shrink-0 rounded-xl object-cover" src={item.imageUrl} />}
                        <span className="px-2 font-label-md text-[15px] text-on-surface">{item.title}</span>
                      </button>
                    ))}
                  </div>
                  {showAnswer && <p aria-live="polite" className={`mt-4 rounded-xl px-4 py-3 text-center text-[14px] ${isCorrect ? 'bg-primary-fixed text-on-primary-fixed-variant' : 'bg-tertiary-fixed text-on-surface'}`}>{isCorrect ? t.memorySuccess : formatTranslation(t.memoryReveal, { name: selectedMemory.title })}</p>}
                </>
              )}
            </div>
            {!studying && <div className="mt-4 flex flex-col-reverse gap-3 sm:flex-row sm:justify-between"><button className="min-h-12 rounded-xl border border-outline-variant px-5 font-label-md text-on-surface hover:bg-surface-container-low" onClick={onClose} type="button">{t.pauseActivity}</button>{showAnswer ? <button className="min-h-12 rounded-xl bg-primary px-6 font-label-md text-on-primary" onClick={next} type="button">{round + 1 >= availableMemories.length ? t.finish : t.nextMemory}</button> : <button className="min-h-12 rounded-xl bg-primary px-6 font-label-md text-on-primary disabled:opacity-50" disabled={!choice} onClick={() => setShowAnswer(true)} type="button">{t.showAnswer}</button>}</div>}
          </div>
        )}
        <p className="mt-5 text-center text-[12px] text-on-surface-variant">{t.sharedActivity}</p>
      </section>
    </div>
  );
}
