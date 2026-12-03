import React, { useState, useEffect } from 'react';
import { formatTranslation, SUPPORTED_LANGUAGES } from '../data/translations';
import SpeechReadButton from './SpeechReadButton';

export default function ProfileView({
  assessment,
  patientProfile,
  onUpdatePatient,
  dailyTasks,
  onAddTask,
  onDeleteTask,
  onSwitchPatient,
  playAudioPrompt,
  t,
  language,
  setLanguage
}) {
  const [formState, setFormState] = useState({
    name: patientProfile.name || '',
    age: patientProfile.age ?? '',
    gender: patientProfile.gender || '',
    phone: patientProfile.phone || '',
    address: patientProfile.address || '',
    medicalNotes: patientProfile.medicalNotes || '',
    joinedDate: patientProfile.joinedDate || '',
    preferredLanguage: patientProfile.preferredLanguage || 'Assamese',
    caretakerName: patientProfile.caretakerName || '',
    caretakerPhone: patientProfile.caretakerPhone || '',
    caregiverName: patientProfile.caregiverName || '',
    caregiverPhone: patientProfile.caregiverPhone || '',
    relationship: patientProfile.relationship || 'Family Caregiver',
    locationStatus: patientProfile.locationStatus || 'At home'
  });

  const [newTask, setNewTask] = useState({
    title: '',
    time: '',
    desc: '',
    tag: 'Daily Care',
    icon: 'medication'
  });

  const [savingProfile, setSavingProfile] = useState(false);
  const [profileMessage, setProfileMessage] = useState(null);
  const [taskSaving, setTaskSaving] = useState(false);

  useEffect(() => {
    setFormState({
      name: patientProfile.name || '',
      age: patientProfile.age ?? '',
      gender: patientProfile.gender || '',
      phone: patientProfile.phone || '',
      address: patientProfile.address || '',
      medicalNotes: patientProfile.medicalNotes || '',
      joinedDate: patientProfile.joinedDate || '',
      preferredLanguage: patientProfile.preferredLanguage || 'Assamese',
      caretakerName: patientProfile.caretakerName || '',
      caretakerPhone: patientProfile.caretakerPhone || '',
      caregiverName: patientProfile.caregiverName || '',
      caregiverPhone: patientProfile.caregiverPhone || '',
      relationship: patientProfile.relationship || 'Family Caregiver',
      locationStatus: patientProfile.locationStatus || 'At home'
    });
  }, [patientProfile]);

  const handleProfileChange = (e) => {
    setFormState((prev) => ({ ...prev, [e.target.name]: e.target.value }));
    if (e.target.name === 'preferredLanguage') setLanguage?.(e.target.value);
    setProfileMessage(null);
  };

  const handleSaveProfile = async (e) => {
    e.preventDefault();
    setProfileMessage(null);

    if (!formState.name.trim() || !formState.caretakerName.trim() || !formState.caregiverName.trim()) {
      setProfileMessage({
        type: 'error',
        key: 'requiredNames'
      });
      return;
    }

    setSavingProfile(true);
    try {
      await onUpdatePatient(formState);
      setProfileMessage({
        type: 'success',
        key: 'profileSaved'
      });
    } catch {
      setProfileMessage({
        type: 'error',
        key: 'profileError'
      });
    } finally {
      setSavingProfile(false);
    }
  };

  const handleTaskChange = (e) => {
    setNewTask((prev) => ({ ...prev, [e.target.name]: e.target.value }));
  };

  const addTask = async (e) => {
    e.preventDefault();
    if (!newTask.title.trim()) return;
    setTaskSaving(true);
    try {
      await onAddTask(newTask);
      setNewTask({ title: '', time: '', desc: '', tag: 'Daily Care', icon: 'medication' });
    } finally {
      setTaskSaving(false);
    }
  };

  const totalStars = assessment?.totalStars || 0;

  return (
    <div className="animate-entrance flex flex-col gap-space-xl pb-28 pt-2">
      <div className="bg-surface-container-lowest rounded-3xl p-space-xl border border-primary/15 shadow-md flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-space-lg">
          <div className="w-20 h-20 rounded-full bg-primary/10 border-4 border-primary/20 flex items-center justify-center shadow-inner overflow-hidden relative">
            <span className="material-symbols-outlined text-[48px] text-primary">manage_accounts</span>
          </div>
          <div>
            <h2 className="font-headline-lg text-[30px] text-on-surface mt-1">
              {t.profileSettings}
            </h2>
            <p className="font-label-md text-on-surface-variant uppercase tracking-wider text-[13px] mt-1">
              {formatTranslation(t.manageRecordTasks, { name: patientProfile.name })}
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={onSwitchPatient}
          className="px-5 py-3 rounded-2xl bg-secondary-fixed text-on-secondary-fixed hover:bg-secondary-fixed-dim font-headline-sm text-[15px] flex items-center gap-2 cursor-pointer shadow-sm transition-all"
        >
          <span className="material-symbols-outlined text-[20px]">logout</span>
          <span>{t.switchPatient}</span>
        </button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-space-xl">
        {/* Patient & Caretaker/Caregiver Profile Form */}
        <form
          onSubmit={handleSaveProfile}
          className="bg-surface-container-lowest rounded-3xl p-space-xl border border-primary/10 shadow-sm flex flex-col"
        >
          <div className="mb-space-lg flex items-center justify-between gap-3">
            <h3 className="font-headline-md text-[22px] text-on-surface flex items-center gap-2">
              <span className="material-symbols-outlined text-primary">person</span>
              {t.profileDetails}
            </h3>
            <SpeechReadButton
              label={t.noVoiceLabel}
              playAudioPrompt={playAudioPrompt}
              text={`${t.patientName}: ${formState.name || t.notSpecified}. ${t.age}: ${formState.age ? `${formState.age} ${t.years}` : t.notSpecified}. ${t.gender}: ${formState.gender === 'Female' ? t.female : formState.gender === 'Male' ? t.male : formState.gender === 'Other' ? t.other : t.notSpecified}. ${t.caretakerName}: ${formState.caretakerName || t.notAssigned}. ${t.caregiverName}: ${formState.caregiverName || t.notAssigned}.`}
            />
          </div>

          {profileMessage && (
            <div
              className={`mb-4 p-3.5 rounded-2xl text-[14px] flex items-center gap-2 ${
                profileMessage.type === 'success'
                  ? 'bg-primary/10 text-primary border border-primary/25'
                  : 'bg-error-container text-on-error-container border border-error/30'
              }`}
            >
              <span className="material-symbols-outlined text-[20px]">
                {profileMessage.type === 'success' ? 'check_circle' : 'error'}
              </span>
              <span>{t[profileMessage.key]}</span>
            </div>
          )}

          <div className="flex-1 flex flex-col gap-space-md">
            <div>
              <label className="block font-label-md text-on-surface mb-1">{t.patientNameRequired}</label>
              <input
                type="text"
                name="name"
                value={formState.name}
                onChange={handleProfileChange}
                required
                className="w-full bg-surface-container-high rounded-xl p-3 border border-outline-variant/30 focus:border-primary focus:ring-1 focus:ring-primary outline-none transition-all"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block font-label-md text-on-surface mb-1">{t.age}</label>
                <input
                  type="number"
                  name="age"
                  value={formState.age}
                  onChange={handleProfileChange}
                  className="w-full bg-surface-container-high rounded-xl p-3 border border-outline-variant/30 focus:border-primary outline-none transition-all"
                />
              </div>
              <div>
                <label className="block font-label-md text-on-surface mb-1">{t.gender}</label>
                <select
                  name="gender"
                  value={formState.gender}
                  onChange={handleProfileChange}
                  className="w-full bg-surface-container-high rounded-xl p-3 border border-outline-variant/30 focus:border-primary outline-none transition-all"
                >
                  <option value="">{t.selectOption}</option>
                  <option value="Female">{t.female}</option>
                  <option value="Male">{t.male}</option>
                  <option value="Other">{t.other}</option>
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 p-3.5 rounded-2xl bg-secondary-fixed/20 border border-secondary/20">
              <div>
                <label className="block font-label-md text-secondary mb-1">{t.caretakerNameRequiredLabel}</label>
                <input
                  type="text"
                  name="caretakerName"
                  value={formState.caretakerName}
                  onChange={handleProfileChange}
                  required
                  className="w-full bg-surface-container-lowest rounded-xl p-3 border border-secondary/30 focus:border-secondary outline-none transition-all"
                />
              </div>
              <div>
                <label className="block font-label-md text-secondary mb-1">{t.caregiverNameRequiredLabel}</label>
                <input
                  type="text"
                  name="caregiverName"
                  value={formState.caregiverName}
                  onChange={handleProfileChange}
                  required
                  className="w-full bg-surface-container-lowest rounded-xl p-3 border border-secondary/30 focus:border-secondary outline-none transition-all"
                />
              </div>
              <div>
                <label className="block font-label-md text-on-surface-variant text-[13px] mb-1">{t.caretakerPhoneLabel}</label>
                <input
                  type="text"
                  name="caretakerPhone"
                  value={formState.caretakerPhone}
                  onChange={handleProfileChange}
                  className="w-full bg-surface-container-lowest rounded-xl p-2.5 border border-secondary/20 outline-none text-[14px]"
                />
              </div>
              <div>
                <label className="block font-label-md text-on-surface-variant text-[13px] mb-1">{t.caregiverPhoneLabel}</label>
                <input
                  type="text"
                  name="caregiverPhone"
                  value={formState.caregiverPhone}
                  onChange={handleProfileChange}
                  className="w-full bg-surface-container-lowest rounded-xl p-2.5 border border-secondary/20 outline-none text-[14px]"
                />
              </div>
              <div>
                <label className="block font-label-md text-on-surface-variant text-[13px] mb-1">{t.relationshipLabel}</label>
                <input
                  type="text"
                  name="relationship"
                  value={formState.relationship}
                  onChange={handleProfileChange}
                  className="w-full bg-surface-container-lowest rounded-xl p-2.5 border border-secondary/20 outline-none text-[14px]"
                />
              </div>
              <div>
                <label className="block font-label-md text-on-surface-variant text-[13px] mb-1">{t.availability}</label>
                <input
                  type="text"
                  name="locationStatus"
                  value={formState.locationStatus}
                  onChange={handleProfileChange}
                  className="w-full bg-surface-container-lowest rounded-xl p-2.5 border border-secondary/20 outline-none text-[14px]"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block font-label-md text-on-surface mb-1">{t.joinedDate}</label>
                <input
                  type="text"
                  name="joinedDate"
                  value={formState.joinedDate}
                  onChange={handleProfileChange}
                  className="w-full bg-surface-container-high rounded-xl p-3 border border-outline-variant/30 focus:border-primary outline-none transition-all"
                />
              </div>
              <div>
                <label className="block font-label-md text-on-surface mb-1">{t.patientPhone}</label>
                <input
                  type="text"
                  name="phone"
                  value={formState.phone}
                  onChange={handleProfileChange}
                  className="w-full bg-surface-container-high rounded-xl p-3 border border-outline-variant/30 focus:border-primary outline-none transition-all"
                />
              </div>
            </div>

            <div>
              <label className="block font-label-md text-on-surface mb-1">{t.medicalCareNotes}</label>
              <textarea
                name="medicalNotes"
                rows="2"
                value={formState.medicalNotes}
                onChange={handleProfileChange}
                className="w-full bg-surface-container-high rounded-xl p-3 border border-outline-variant/30 focus:border-primary outline-none transition-all"
              />
            </div>

            <div>
              <label className="block font-label-md text-on-surface mb-1" htmlFor="preferredLanguage">{t.preferredLanguage}</label>
              <select id="preferredLanguage" name="preferredLanguage" value={language} onChange={handleProfileChange} className="w-full bg-surface-container-high rounded-xl p-3 border border-outline-variant/30 focus:border-primary outline-none transition-all">
                {SUPPORTED_LANGUAGES.map((item) => <option key={item} value={item}>{item}</option>)}
              </select>
            </div>

            <button
              type="submit"
              disabled={savingProfile}
              className="mt-1 w-full h-12 rounded-xl bg-primary text-on-primary font-headline-sm flex items-center justify-center gap-2 shadow-sm hover:bg-primary-container transition-all cursor-pointer disabled:opacity-60"
            >
              <span className="material-symbols-outlined text-[20px]">save</span>
              <span>{savingProfile ? t.saveDatabase : t.saveDetails}</span>
            </button>

            <div className="mt-2 p-space-md bg-primary/10 rounded-2xl border border-primary/20 text-center">
              <p className="font-body-lg text-primary">
                {t.totalCognitiveStars} <strong>{totalStars}</strong>
              </p>
            </div>
          </div>
        </form>

        {/* Task Management Form */}
        <div className="bg-surface-container-lowest rounded-3xl p-space-xl border border-secondary/20 shadow-sm flex flex-col">
          <h3 className="font-headline-md text-[22px] text-on-surface flex items-center gap-2 mb-space-lg">
            <span className="material-symbols-outlined text-secondary">add_task</span>
            {t.addDailyTask}
          </h3>
          <form onSubmit={addTask} className="flex flex-col gap-space-md">
            <div className="grid grid-cols-2 gap-space-md">
              <div>
                <label className="block font-label-md text-on-surface mb-1">{t.taskTitle}</label>
                <input
                  type="text"
                  name="title"
                  placeholder={t.taskTitlePlaceholder}
                  value={newTask.title}
                  onChange={handleTaskChange}
                  className="w-full bg-surface-container-high rounded-xl p-3 border border-outline-variant/30 focus:border-secondary focus:ring-1 focus:ring-secondary outline-none transition-all"
                  required
                />
              </div>
              <div>
                <label className="block font-label-md text-on-surface mb-1">{t.time} / {t.myDaySchedule}</label>
                <input
                  type="text"
                  name="time"
                  placeholder="10:00"
                  value={newTask.time}
                  onChange={handleTaskChange}
                  className="w-full bg-surface-container-high rounded-xl p-3 border border-outline-variant/30 focus:border-secondary focus:ring-1 focus:ring-secondary outline-none transition-all"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-space-md">
              <div>
                <label className="block font-label-md text-on-surface mb-1">{t.taskTag}</label>
                <select
                  name="tag"
                  value={newTask.tag}
                  onChange={handleTaskChange}
                  className="w-full bg-surface-container-high rounded-xl p-3 border border-outline-variant/30 focus:border-secondary focus:ring-1 focus:ring-secondary outline-none transition-all"
                >
                  <option value="Daily Care">{t.categoryDailyCare}</option>
                  <option value="Hydration">{t.categoryHydration}</option>
                  <option value="Nutrition">{t.categoryNutrition}</option>
                  <option value="Exercise">{t.categoryExercise}</option>
                </select>
              </div>
              <div>
                <label className="block font-label-md text-on-surface mb-1">{t.iconMaterial}</label>
                <input
                  type="text"
                  name="icon"
                  placeholder={t.iconPlaceholder}
                  value={newTask.icon}
                  onChange={handleTaskChange}
                  className="w-full bg-surface-container-high rounded-xl p-3 border border-outline-variant/30 focus:border-secondary focus:ring-1 focus:ring-secondary outline-none transition-all"
                />
              </div>
            </div>

            <div>
              <label className="block font-label-md text-on-surface mb-1">{t.taskDescription}</label>
              <textarea
                name="desc"
                placeholder={t.taskDescriptionPlaceholder}
                value={newTask.desc}
                onChange={handleTaskChange}
                className="w-full bg-surface-container-high rounded-xl p-3 border border-outline-variant/30 focus:border-secondary focus:ring-1 focus:ring-secondary outline-none transition-all"
                rows="2"
              ></textarea>
            </div>

            <button
              type="submit"
              disabled={taskSaving}
              className="mt-2 w-full h-12 rounded-xl bg-secondary text-on-secondary font-headline-sm flex items-center justify-center gap-2 shadow-sm hover:bg-secondary/90 transition-all cursor-pointer disabled:opacity-60"
            >
              <span className="material-symbols-outlined">add</span>
              <span>{taskSaving ? t.adding : t.addTaskButton}</span>
            </button>
          </form>
        </div>
      </div>

      {/* Existing Tasks List */}
      <div className="bg-surface-container-lowest rounded-3xl p-space-xl border border-tertiary-container/20 shadow-sm mt-4">
        <h3 className="font-headline-md text-[22px] text-on-surface flex items-center gap-2 mb-space-lg">
          <span className="material-symbols-outlined text-tertiary">list_alt</span>
          {t.currentTasks} ({dailyTasks.length})
        </h3>
        {dailyTasks.length === 0 ? (
          <p className="text-on-surface-variant italic">{t.noTasks}</p>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-space-md">
            {dailyTasks.map((task) => (
              <div
                key={task.id || task._id}
                className="flex items-center justify-between bg-surface-container-high p-space-md rounded-2xl border border-outline-variant/30"
              >
                <div className="flex items-center gap-space-sm">
                  <div className="w-12 h-12 rounded-xl bg-tertiary/10 text-tertiary flex items-center justify-center shadow-sm">
                    <span className="material-symbols-outlined text-[24px]">{task.icon}</span>
                  </div>
                  <div>
                    <h4 className="font-headline-sm text-on-surface">{task.title}</h4>
                    <p className="font-label-md text-[12px] text-on-surface-variant">
                      {task.time} • {{ 'Daily Care': t.categoryDailyCare, Hydration: t.categoryHydration, Nutrition: t.categoryNutrition, Exercise: t.categoryExercise }[task.tag] || task.tag} • {task.completed ? t.completed : t.pending}
                    </p>
                  </div>
                </div>
                <button
                  onClick={() => onDeleteTask(task.id || task._id)}
                  className="w-10 h-10 rounded-full bg-error/10 text-error flex items-center justify-center hover:bg-error hover:text-on-error transition-all cursor-pointer"
                  title={t.removeTask}
                  type="button"
                >
                  <span className="material-symbols-outlined text-[20px]">delete</span>
                </button>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
