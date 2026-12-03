import React, { useMemo, useRef, useState } from 'react';
import { api } from '../api/client';
import { formatTranslation } from '../data/translations';
import SpeechReadButton from './SpeechReadButton';

const CATEGORIES = ['Family', 'Friends', 'Places', 'Household objects', 'Personal items'];
const CATEGORY_ICONS = {
  Family: 'family_restroom',
  Friends: 'groups',
  Places: 'landscape',
  'Household objects': 'chair',
  'Personal items': 'favorite'
};

const emptyForm = () => ({ title: '', description: '', category: 'Family', tags: '', imageFile: null, imageData: '' });
const categoryLabel = (category, t) => ({ Family: t.memoryFamily, Friends: t.memoryFriends, Places: t.memoryPlaces, 'Household objects': t.memoryObjects, 'Personal items': t.memoryPersonalItems })[category] || category;
const localeFor = (language) => language === 'Assamese' ? 'as-IN' : language === 'Hindi' ? 'hi-IN' : 'en-IN';

function readImage(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = () => reject(new Error('We could not read that photo. Please try another one.'));
    reader.readAsDataURL(file);
  });
}

function MemoryForm({ memory, caregiverId, onCancel, onSave, busy, playAudioPrompt, t }) {
  const [form, setForm] = useState(() => memory
    ? { ...emptyForm(), title: memory.title, description: memory.description || '', category: memory.category, tags: (memory.tags || []).join(', ') }
    : emptyForm());
  const [error, setError] = useState('');
  const fileInput = useRef(null);
  const preview = form.imageData || memory?.imageUrl;

  const setField = (name, value) => setForm((current) => ({ ...current, [name]: value }));

  const handleFile = async (file) => {
    if (!file) return;
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
      setError('photoTypeError');
      return;
    }
    if (file.size > 8 * 1024 * 1024) {
      setError('photoSizeError');
      return;
    }
    try {
      setError('');
      setField('imageFile', file);
      setField('imageData', await readImage(file));
    } catch {
      setError('photoReadError');
    }
  };

  const submit = async (event) => {
    event.preventDefault();
    setError('');
    if (!form.title.trim()) return setError('memoryTitleRequired');
    if (!memory && !form.imageData) return setError('photoRequired');
    try {
      await onSave({
        title: form.title.trim(),
        description: form.description.trim(),
        category: form.category,
        tags: form.tags.split(',').map((tag) => tag.trim()).filter(Boolean),
        ...(form.imageData ? { imageData: form.imageData } : {}),
        ...(memory ? {} : { caregiverId, useInActivities: true })
      });
    } catch {
      setError('memoryUploadError');
    }
  };

  return (
    <div className="fixed inset-0 z-[70] flex items-center justify-center bg-on-surface/55 p-3 sm:p-6" role="presentation">
      <section aria-labelledby="memory-form-title" aria-modal="true" className="max-h-[94vh] w-full max-w-2xl overflow-y-auto rounded-[28px] bg-surface-container-lowest p-5 shadow-2xl sm:p-8" role="dialog">
        <div className="mb-6 flex items-start justify-between gap-4">
          <div>
            <p className="font-label-md text-primary">{t.memoryVault}</p>
            <h2 className="mt-1 font-headline-lg text-[26px] text-on-surface" id="memory-form-title">{memory ? t.memoryEdit : t.memoryAdd}</h2>
            <p className="mt-1 text-[15px] text-on-surface-variant">{t.memoryIntro}</p>
          </div>
          <button aria-label={t.commonClose} className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-surface-container-high text-on-surface hover:bg-surface-container-highest" onClick={onCancel} type="button"><span className="material-symbols-outlined">close</span></button>
        </div>

        <form className="space-y-5" onSubmit={submit}>
          <div>
            <label className="mb-2 block font-label-md text-on-surface" htmlFor="memory-photo">{t.photo}</label>
            {preview ? (
              <div className="relative overflow-hidden rounded-2xl bg-surface-container-high">
                <img alt={t.memoryVault} className="h-56 w-full object-cover sm:h-64" src={preview} />
                <button className="absolute bottom-3 right-3 min-h-11 rounded-xl bg-surface-container-lowest px-4 font-label-md text-primary shadow" onClick={() => fileInput.current?.click()} type="button">{t.changePhoto}</button>
              </div>
            ) : (
              <button className="flex min-h-44 w-full flex-col items-center justify-center gap-2 rounded-2xl border-2 border-dashed border-primary/30 bg-primary/[0.03] text-primary hover:bg-primary/[0.06]" onClick={() => fileInput.current?.click()} type="button">
                <span className="material-symbols-outlined text-[36px]">add_photo_alternate</span>
                <span className="font-label-md">{t.choosePhoto}</span>
                <span className="text-[13px] text-on-surface-variant">{t.photoTypes}</span>
              </button>
            )}
            <input accept="image/jpeg,image/png,image/webp" className="sr-only" id="memory-photo" onChange={(event) => handleFile(event.target.files?.[0])} ref={fileInput} type="file" />
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <label className="mb-2 block font-label-md text-on-surface" htmlFor="memory-title">{t.memoryTitle}</label>
              <input autoFocus className="min-h-12 w-full rounded-xl border border-outline-variant bg-surface px-4 text-[16px] text-on-surface outline-none focus:border-primary focus:ring-2 focus:ring-primary/15" id="memory-title" maxLength={100} onChange={(event) => setField('title', event.target.value)} placeholder={t.memoryTitlePlaceholder} value={form.title} />
            </div>
            <div>
              <label className="mb-2 block font-label-md text-on-surface" htmlFor="memory-category">{t.category}</label>
              <select className="min-h-12 w-full rounded-xl border border-outline-variant bg-surface px-3 text-[15px] text-on-surface outline-none focus:border-primary" id="memory-category" onChange={(event) => setField('category', event.target.value)} value={form.category}>{CATEGORIES.map((category) => <option key={category} value={category}>{categoryLabel(category, t)}</option>)}</select>
            </div>
            <div>
              <label className="mb-2 block font-label-md text-on-surface" htmlFor="memory-tags">{t.tags} <span className="font-normal text-on-surface-variant">({t.optional})</span></label>
              <input className="min-h-12 w-full rounded-xl border border-outline-variant bg-surface px-4 text-[15px] text-on-surface outline-none focus:border-primary" id="memory-tags" onChange={(event) => setField('tags', event.target.value)} placeholder={t.tagsPlaceholder} value={form.tags} />
            </div>
            <div className="sm:col-span-2">
              <label className="mb-2 block font-label-md text-on-surface" htmlFor="memory-description">{t.photoDetails} <span className="font-normal text-on-surface-variant">({t.optional})</span></label>
              <textarea className="min-h-24 w-full resize-y rounded-xl border border-outline-variant bg-surface px-4 py-3 text-[15px] text-on-surface outline-none focus:border-primary" id="memory-description" maxLength={500} onChange={(event) => setField('description', event.target.value)} placeholder={t.photoDetailsPlaceholder} value={form.description} />
            </div>
          </div>

          {error && <div aria-live="polite" className="flex items-start justify-between gap-3 rounded-xl bg-error-container px-4 py-3 text-[14px] text-on-error-container"><p>{t[error] || error}</p><SpeechReadButton label={t.noVoiceLabel} playAudioPrompt={playAudioPrompt} text={t[error] || error} /></div>}
          <div className="flex flex-col-reverse gap-3 border-t border-primary/10 pt-5 sm:flex-row sm:justify-end">
            <button className="min-h-12 rounded-xl border border-outline-variant px-5 font-label-md text-on-surface hover:bg-surface-container-low" onClick={onCancel} type="button">{t.cancel}</button>
            <button className="min-h-12 rounded-xl bg-primary px-6 font-label-md text-on-primary shadow-sm hover:bg-primary-container disabled:opacity-60" disabled={busy} type="submit">{busy ? t.savingMemory : memory ? t.saveMemory : t.addMemory}</button>
          </div>
        </form>
      </section>
    </div>
  );
}

export default function MemoryVault({ patientId, patientName, caregiverId, caregiverName, memories, setMemories, onPlayActivity, playAudioPrompt, t, language }) {
  const [query, setQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('All memories');
  const [editingMemory, setEditingMemory] = useState(null);
  const [showForm, setShowForm] = useState(false);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');

  const filteredMemories = useMemo(() => memories.filter((memory) => {
    const matchesCategory = categoryFilter === 'All memories' || memory.category === categoryFilter;
    const needle = query.trim().toLowerCase();
    const searchable = [memory.title, memory.description, memory.category, ...(memory.tags || [])].join(' ').toLowerCase();
    return matchesCategory && (!needle || searchable.includes(needle));
  }), [memories, categoryFilter, query]);
  const activityCount = memories.filter((memory) => memory.useInActivities).length;

  const saveMemory = async (payload) => {
    setBusy(true);
    try {
      if (editingMemory) {
        const { memory } = await api.updatePatientMemory(patientId, editingMemory.id, payload);
        setMemories((current) => current.map((item) => item.id === memory.id ? memory : item));
        setNotice('memoryUpdated');
      } else {
        const { memory } = await api.createPatientMemory(patientId, payload);
        setMemories((current) => [memory, ...current]);
        setNotice('photoAdded');
      }
      setShowForm(false);
      setEditingMemory(null);
      setError('');
    } finally {
      setBusy(false);
    }
  };

  const removeMemory = async (memory) => {
    if (!window.confirm(formatTranslation(t.memoryDeletePrompt, { name: memory.title }))) return;
    setError('');
    try {
      await api.deletePatientMemory(patientId, memory.id);
      setMemories((current) => current.filter((item) => item.id !== memory.id));
      setNotice('memoryRemoved');
    } catch {
      setError('memoryRemoveError');
    }
  };

  const toggleActivity = async (memory) => {
    try {
      const { memory: updated } = await api.updatePatientMemory(patientId, memory.id, { useInActivities: !memory.useInActivities });
      setMemories((current) => current.map((item) => item.id === updated.id ? updated : item));
    } catch {
      setError('activitySelectionError');
    }
  };

  return (
    <section className="animate-entrance pb-20 pt-3">
      <div className="mb-7 flex flex-col justify-between gap-5 rounded-[28px] bg-gradient-to-br from-primary to-primary-container p-6 text-on-primary shadow-lg sm:flex-row sm:items-center sm:p-8">
        <div className="max-w-2xl">
          <div className="mb-3 inline-flex items-center gap-2 rounded-full bg-white/15 px-3 py-1.5 text-[13px] font-semibold"><span className="material-symbols-outlined text-[18px]">photo_library</span> {formatTranslation(t.collectionFor, { name: patientName })}</div>
          <h1 className="font-headline-lg text-[32px] leading-tight sm:text-[38px]">{t.memoryVault}</h1>
          <p className="mt-2 max-w-xl text-[16px] leading-7 text-white/85">{t.memoryIntroLong}</p>
          <p className="mt-4 inline-flex items-center gap-2 text-[14px] text-white/85"><span className="material-symbols-outlined text-[19px]">lock</span> {t.privateCollection}</p>
        </div>
        <button className="flex min-h-14 shrink-0 items-center justify-center gap-2 rounded-2xl bg-surface-container-lowest px-6 font-label-lg text-primary shadow-md transition hover:-translate-y-0.5 hover:shadow-lg" onClick={() => { setEditingMemory(null); setShowForm(true); }} type="button"><span className="material-symbols-outlined">add_a_photo</span> {t.memoryUpload}</button>
      </div>

      <div className="mb-6 grid gap-4 sm:grid-cols-2">
        <div className="flex items-center gap-4 rounded-2xl border border-primary/10 bg-surface-container-lowest p-4 shadow-sm">
          <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-secondary-fixed text-secondary"><span className="material-symbols-outlined text-[26px]">photo_library</span></span>
          <div><p className="text-[13px] text-on-surface-variant">{t.memoriesSaved}</p><p className="font-headline-sm text-[22px] text-on-surface">{memories.length}</p></div>
        </div>
        <button className="flex items-center gap-4 rounded-2xl border border-primary/10 bg-surface-container-lowest p-4 text-left shadow-sm transition hover:border-primary/30" onClick={() => onPlayActivity()} type="button">
          <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-tertiary-fixed text-tertiary"><span className="material-symbols-outlined text-[26px]">extension</span></span>
          <span className="flex-1"><span className="block text-[13px] text-on-surface-variant">{t.readyActivity}</span><span className="font-headline-sm text-[20px] text-on-surface">{formatTranslation(t.memoriesSelected, { count: activityCount })}</span></span>
          <span className="material-symbols-outlined text-primary">arrow_forward</span>
        </button>
      </div>

      <div className="mb-5 flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
        <div>
          <h2 className="font-headline-md text-[24px] text-on-surface">{t.savedMemories}</h2>
          <p className="mt-1 text-[14px] text-on-surface-variant">{t.choosePhotos}</p>
        </div>
        <div className="flex w-full flex-col gap-3 sm:flex-row lg:w-auto">
          <label className="relative flex min-h-12 flex-1 items-center sm:w-72"><span className="material-symbols-outlined absolute left-3 text-on-surface-variant">search</span><input aria-label={t.memorySearch} className="h-12 w-full rounded-xl border border-outline-variant bg-surface-container-lowest pl-11 pr-4 text-[15px] outline-none focus:border-primary" onChange={(event) => setQuery(event.target.value)} placeholder={t.searchMemories} value={query} /></label>
          <select aria-label={t.commonFilter} className="min-h-12 rounded-xl border border-outline-variant bg-surface-container-lowest px-4 text-[15px] text-on-surface" onChange={(event) => setCategoryFilter(event.target.value)} value={categoryFilter}><option value="All memories">{t.allMemories}</option>{CATEGORIES.map((category) => <option key={category} value={category}>{categoryLabel(category, t)}</option>)}</select>
        </div>
      </div>

      {notice && <p aria-live="polite" className="mb-4 rounded-xl bg-primary-fixed px-4 py-3 text-[14px] text-on-primary-fixed-variant">{t[notice] || notice}</p>}
      {error && <div aria-live="polite" className="mb-4 flex items-start justify-between gap-3 rounded-xl bg-error-container px-4 py-3 text-[14px] text-on-error-container"><p>{t[error] || error}</p><SpeechReadButton label={t.noVoiceLabel} playAudioPrompt={playAudioPrompt} text={t[error] || error} /></div>}

      {filteredMemories.length ? (
        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 xl:grid-cols-3">
          {filteredMemories.map((memory) => (
            <article className="group overflow-hidden rounded-[22px] border border-primary/10 bg-surface-container-lowest shadow-sm transition hover:-translate-y-1 hover:shadow-md" key={memory.id}>
              <div className="relative aspect-[4/3] overflow-hidden bg-surface-container-high">
                <img alt={memory.title} className="h-full w-full object-cover transition duration-500 group-hover:scale-[1.03]" loading="lazy" src={memory.imageUrl} />
                <span className="absolute left-3 top-3 inline-flex items-center gap-1.5 rounded-full bg-surface-container-lowest/95 px-3 py-1.5 text-[12px] font-semibold text-primary shadow-sm"><span className="material-symbols-outlined text-[17px]">{CATEGORY_ICONS[memory.category] || 'photo'}</span>{categoryLabel(memory.category, t)}</span>
                <div className="absolute right-3 top-3 flex gap-2">
                  <button aria-label={formatTranslation(t.editMemory, { name: memory.title })} className="flex h-10 w-10 items-center justify-center rounded-full bg-surface-container-lowest/95 text-on-surface shadow-sm hover:text-primary" onClick={() => { setEditingMemory(memory); setShowForm(true); }} type="button"><span className="material-symbols-outlined text-[20px]">edit</span></button>
                  <button aria-label={formatTranslation(t.deleteMemory, { name: memory.title })} className="flex h-10 w-10 items-center justify-center rounded-full bg-surface-container-lowest/95 text-on-surface shadow-sm hover:text-error" onClick={() => removeMemory(memory)} type="button"><span className="material-symbols-outlined text-[20px]">delete</span></button>
                </div>
              </div>
              <div className="p-4 sm:p-5">
                <div className="flex items-start justify-between gap-2"><div><h3 className="font-headline-sm text-[20px] text-on-surface">{memory.title}</h3><p className="mt-1 line-clamp-2 min-h-[42px] text-[14px] leading-[21px] text-on-surface-variant">{memory.description || t.memoryIntro}</p></div><SpeechReadButton label={t.noVoiceLabel} playAudioPrompt={playAudioPrompt} text={`${memory.title}. ${memory.description || t.memoryIntro}`} /></div>
                {memory.tags?.length > 0 && <div className="mt-3 flex flex-wrap gap-1.5">{memory.tags.map((tag) => <span className="rounded-full bg-surface-container-low px-2.5 py-1 text-[12px] text-on-surface-variant" key={tag}>#{tag}</span>)}</div>}
                <div className="mt-4 flex items-center justify-between gap-3 border-t border-primary/10 pt-3 text-[12px] text-on-surface-variant">
                  <span className="min-w-0">{formatTranslation(t.uploadedOn, { date: memory.createdAt ? new Intl.DateTimeFormat(localeFor(language), { day: 'numeric', month: 'short', year: 'numeric' }).format(new Date(memory.createdAt)) : t.recently })}<br /><span className="font-semibold text-on-surface-variant">{t.uploadedBy} {memory.uploadedByName || caregiverName}</span></span>
                  <label className="flex shrink-0 cursor-pointer items-center gap-2 rounded-xl bg-surface-container-low px-3 py-2 text-[12px] font-semibold text-primary">
                    <input checked={Boolean(memory.useInActivities)} className="h-4 w-4 accent-primary" onChange={() => toggleActivity(memory)} type="checkbox" /> {t.useInActivities}
                  </label>
                </div>
              </div>
            </article>
          ))}
        </div>
      ) : memories.length ? (
        <div className="rounded-[24px] border border-dashed border-outline-variant bg-surface-container-lowest px-6 py-14 text-center"><span className="material-symbols-outlined text-[42px] text-primary/60">manage_search</span><h3 className="mt-3 font-headline-sm text-[20px] text-on-surface">{t.noMemoriesFound}</h3><p className="mt-1 text-[14px] text-on-surface-variant">{t.trySearchCategory}</p></div>
      ) : (
        <div className="rounded-[24px] border border-dashed border-outline-variant bg-surface-container-lowest px-6 py-14 text-center"><span className="material-symbols-outlined text-[46px] text-primary/60">photo_camera_back</span><h3 className="mt-3 font-headline-sm text-[22px] text-on-surface">{t.startMemoryVault}</h3><p className="mx-auto mt-2 max-w-lg text-[15px] leading-6 text-on-surface-variant">{t.memoryEmptyDescription}</p><button className="mt-5 min-h-12 rounded-xl bg-primary px-5 font-label-md text-on-primary" onClick={() => setShowForm(true)} type="button">{t.uploadFirstMemory}</button></div>
      )}

      {showForm && <MemoryForm busy={busy} caregiverId={caregiverId} memory={editingMemory} onCancel={() => { setShowForm(false); setEditingMemory(null); }} onSave={saveMemory} playAudioPrompt={playAudioPrompt} t={t} />}
    </section>
  );
}
