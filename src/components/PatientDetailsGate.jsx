import React, { useState, useEffect, useCallback, useRef } from 'react';
import { api } from '../api/client';
import { formatTranslation, getTranslations } from '../data/translations';
import SpeechReadButton from './SpeechReadButton';

const EMPTY_FORM = {
  name: '',
  age: '',
  gender: '',
  phone: '',
  address: '',
  medicalNotes: '',
  joinedDate: new Intl.DateTimeFormat('en-US', { month: 'long', year: 'numeric' }).format(new Date()),
  preferredLanguage: 'Assamese',
  caretakerName: '',
  caretakerPhone: '',
  caregiverName: '',
  caregiverPhone: '',
  relationship: 'Family Caregiver',
  locationStatus: 'At home'
};

function currentJoinedDate(language) {
  const locale = language === 'Assamese' ? 'as-IN' : language === 'Hindi' ? 'hi-IN' : 'en-IN';
  return new Intl.DateTimeFormat(locale, { month: 'long', year: 'numeric' }).format(new Date());
}

export default function PatientDetailsGate({
  language,
  setLanguage,
  playAudioPrompt,
  onSelectPatientDashboard,
  authSession,
  onLogout
}) {
  const t = getTranslations(language);
  const isCaregiverAccount = authSession?.user?.role === 'caregiver';
  const [onboardingCompleted, setOnboardingCompleted] = useState(() => Boolean((authSession?.user?.patientIds || []).length));
  const isNewRegistration = isCaregiverAccount && !onboardingCompleted;
  const [patients, setPatients] = useState([]);
  const [loadingList, setLoadingList] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [editingPatientId, setEditingPatientId] = useState(() =>
    sessionStorage.getItem('yaadra_editing_patient_id') || null
  );
  const [formData, setFormData] = useState(() => ({ ...EMPTY_FORM, joinedDate: currentJoinedDate(language), preferredLanguage: language }));
  const [errorMsg, setErrorMsg] = useState('');
  const [successMsg, setSuccessMsg] = useState('');
  const [duplicatePatient, setDuplicatePatient] = useState(null);
  const [savingDraft, setSavingDraft] = useState(false);
  const [onboardingLoading, setOnboardingLoading] = useState(isNewRegistration);
  const [onboardingProgress, setOnboardingProgress] = useState([]);
  const hasEditedForm = useRef(false);

  const populateFormFromPatient = useCallback((patient) => {
    setFormData({
      name: patient.name || '',
      age: patient.age !== null && patient.age !== undefined ? String(patient.age) : '',
      gender: patient.gender || '',
      phone: patient.phone || '',
      address: patient.address || '',
      medicalNotes: patient.medicalNotes || '',
      joinedDate: patient.joinedDate || '',
      preferredLanguage: patient.preferredLanguage || 'Assamese',
      caretakerName: patient.caretakerName || '',
      caretakerPhone: patient.caretakerPhone || '',
      caregiverName: patient.caregiverName || '',
      caregiverPhone: patient.caregiverPhone || '',
      relationship: patient.relationship || 'Family Caregiver',
      locationStatus: patient.locationStatus || 'At home'
    });
  }, []);

  const fetchPatients = useCallback(async () => {
    setLoadingList(true);
    try {
      const res = await api.getPatients();
      const list = res.patients || [];
      setPatients(list);

      const savedEditId = sessionStorage.getItem('yaadra_editing_patient_id');
      if (savedEditId) {
        const matched = list.find((p) => p.id === savedEditId);
        if (matched) {
          setEditingPatientId(matched.id);
          populateFormFromPatient(matched);
        } else {
          sessionStorage.removeItem('yaadra_editing_patient_id');
          setEditingPatientId(null);
        }
      }
    } catch {
      setErrorMsg('loadPatientError');
    } finally {
      setLoadingList(false);
    }
  }, [populateFormFromPatient]);

  useEffect(() => {
    fetchPatients();
  }, [fetchPatients]);

  useEffect(() => {
    if (!isCaregiverAccount || editingPatientId) return undefined;
    let cancelled = false;
    api.getOnboarding()
      .then((onboarding) => {
        if (cancelled) return;
        setOnboardingProgress(onboarding.onboardingProgress || []);
        setOnboardingCompleted(onboarding.onboardingStatus === 'dashboard-unlocked' || onboarding.hasPatientRecords === true);
        if (onboarding.draft && !hasEditedForm.current) {
          setFormData((current) => ({ ...current, ...onboarding.draft }));
        }
      })
      .catch(() => {
        if (!cancelled) setErrorMsg('loadPatientError');
      })
      .finally(() => {
        if (!cancelled) setOnboardingLoading(false);
      });
    return () => { cancelled = true; };
  }, [isCaregiverAccount, editingPatientId]);

  const handleChange = (e) => {
    const { name, value } = e.target;
    hasEditedForm.current = true;
    setFormData((prev) => ({ ...prev, [name]: value }));
    if (name === 'preferredLanguage') {
      setLanguage(value);
    }
    setErrorMsg('');
    setSuccessMsg('');
    setDuplicatePatient(null);
  };

  const handleLoadForEdit = async (patient) => {
    setErrorMsg('');
    setSuccessMsg('');
    setDuplicatePatient(null);
    try {
      // Fetch fresh full record from database so Caretaker & Caregiver names are guaranteed current
      const dashboard = await api.getPatientDashboard(patient.id);
      const freshPatient = dashboard.patient;
      setEditingPatientId(freshPatient.id);
      sessionStorage.setItem('yaadra_editing_patient_id', freshPatient.id);
      populateFormFromPatient(freshPatient);
      setSuccessMsg({ key: 'patientLoaded', values: { name: freshPatient.name } });
    } catch {
      setErrorMsg('loadPatientError');
    }
  };

  const handleResetToNew = () => {
    hasEditedForm.current = false;
    setEditingPatientId(null);
    sessionStorage.removeItem('yaadra_editing_patient_id');
    setFormData({ ...EMPTY_FORM, joinedDate: currentJoinedDate(language), preferredLanguage: language });
    setErrorMsg('');
    setSuccessMsg('');
    setDuplicatePatient(null);
  };

  const handleSubmit = async (e, openAfterSave = true) => {
    e.preventDefault();
    setErrorMsg('');
    setSuccessMsg('');
    setDuplicatePatient(null);

    if (!formData.name.trim()) {
      setErrorMsg('patientNameRequired');
      return;
    }
    if (!formData.caretakerName.trim()) {
      setErrorMsg('caretakerNameRequired');
      return;
    }
    if (!formData.caregiverName.trim()) {
      setErrorMsg('caregiverNameRequired');
      return;
    }

    setSubmitting(true);
    try {
      let dashboardPayload;
      if (editingPatientId) {
        dashboardPayload = await api.updatePatient(editingPatientId, formData);
        setSuccessMsg({ key: 'patientUpdated', values: { name: dashboardPayload.patient.name } });
      } else {
        dashboardPayload = await api.createPatient(formData);
        setSuccessMsg({ key: 'patientSaved', values: { name: dashboardPayload.patient.name } });
      }

      if (openAfterSave) {
        sessionStorage.removeItem('yaadra_editing_patient_id');
        onSelectPatientDashboard(dashboardPayload);
      } else {
        setEditingPatientId(dashboardPayload.patient.id);
        sessionStorage.setItem('yaadra_editing_patient_id', dashboardPayload.patient.id);
        populateFormFromPatient(dashboardPayload.patient);
        await fetchPatients();
      }
    } catch (err) {
      if (err.status === 409 && err.data?.existingPatient) {
        setDuplicatePatient(err.data.existingPatient);
      }
      setErrorMsg('savePatientError');
    } finally {
      setSubmitting(false);
    }
  };

  const handleSaveDraft = async () => {
    setErrorMsg('');
    setSuccessMsg('');
    setSavingDraft(true);
    try {
      const onboarding = await api.saveOnboardingDraft(formData);
      setOnboardingProgress(onboarding.onboardingProgress || []);
      setSuccessMsg({ key: 'authDraftSaved' });
    } catch (error) {
      setErrorMsg(error.status === 401 ? 'authExpired' : 'savePatientError');
    } finally {
      setSavingDraft(false);
    }
  };

  const handleOpenDashboard = async (patientId) => {
    setErrorMsg('');
    setSubmitting(true);
    try {
      const dashboardPayload = await api.getPatientDashboard(patientId);
      sessionStorage.removeItem('yaadra_editing_patient_id');
      onSelectPatientDashboard(dashboardPayload);
    } catch {
      setErrorMsg('loadPatientError');
    } finally {
      setSubmitting(false);
    }
  };

  const filteredPatients = patients.filter((p) => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return true;
    return (
      (p.name || '').toLowerCase().includes(q) ||
      (p.caretakerName || '').toLowerCase().includes(q) ||
      (p.caregiverName || '').toLowerCase().includes(q) ||
      (p.phone || '').toLowerCase().includes(q)
    );
  });

  return (
    <div className="dashboard-enter min-h-screen bg-surface text-on-surface font-body-md flex flex-col">
      {/* Top Bar */}
      <header className="sticky top-0 z-40 bg-surface-container-lowest/90 backdrop-blur-md border-b border-primary/10 shadow-sm">
        <div aria-hidden="true" className="w-full h-1.5 bg-gradient-to-r from-primary/20 via-tertiary-container/30 to-primary/20" />
        <div className="max-w-7xl mx-auto px-gutter-mobile sm:px-gutter-desktop min-h-20 py-2 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 rounded-2xl bg-primary/10 border border-primary/15 flex items-center justify-center shadow-sm">
              <span className="material-symbols-outlined text-primary text-[28px]">diversity_1</span>
            </div>
            <div>
              <h1 className="font-headline-md text-[18px] sm:text-[22px] text-primary font-bold tracking-tight">
                YAADRA • {isNewRegistration ? t.authPatientRegistration : t.patientDetailsTitle}
              </h1>
              <p className="hidden sm:block font-label-md text-[13px] text-on-surface-variant">
                {t.patientDetailsSubtitle}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-end gap-2">
          <span className="hidden text-sm text-on-surface-variant md:inline">{authSession?.user?.displayName}</span>
          {onLogout && <button type="button" onClick={onLogout} className="min-h-11 rounded-full border border-outline-variant bg-surface-container-high px-3 text-sm font-semibold text-primary hover:bg-surface-container-highest">{t.authLogout}</button>}
          <div className="flex items-center bg-surface-container-high/70 p-1 rounded-full border border-primary/10 shadow-inner">
            {['Assamese', 'Hindi', 'English'].map((lang) => (
              <button
                key={lang}
                type="button"
                aria-pressed={language === lang}
                onClick={() => setLanguage(lang)}
                className={`px-3 sm:px-4 py-1.5 rounded-full font-label-md text-[14px] transition-all cursor-pointer ${
                  language === lang
                    ? 'bg-surface-container-lowest text-primary font-bold shadow-sm'
                    : 'text-on-surface-variant hover:text-on-surface'
                }`}
              >
                {lang === 'Assamese' ? 'অসমীয়া' : lang === 'Hindi' ? 'हिंदी' : 'English'}
              </button>
            ))}
          </div>
          </div>
        </div>
      </header>

      <main className="flex-1 max-w-7xl w-full mx-auto px-gutter-mobile sm:px-gutter-desktop py-8">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* Left: Patient & Caretaker/Caregiver Form */}
          <section className="lg:col-span-7 bg-surface-container-lowest rounded-3xl p-6 sm:p-8 border border-primary/15 shadow-md animate-entrance">
            <div className="flex flex-wrap items-center justify-between gap-3 pb-4 mb-6 border-b border-primary/10">
              <div className="flex items-center gap-3">
                <div className="w-12 h-12 rounded-2xl bg-primary text-on-primary flex items-center justify-center shadow-sm">
                  <span className="material-symbols-outlined text-[26px]">
                    {editingPatientId ? 'edit_note' : 'person_add'}
                  </span>
                </div>
                <div>
                  <span className="font-label-md text-[12px] uppercase tracking-wider text-primary font-bold">
                    {editingPatientId ? t.existingRecord : t.openingStep}
                  </span>
                  <h2 className="font-headline-md text-[24px] text-on-surface">
                    {editingPatientId ? `${t.patientDetailsTitle}: ${formData.name}` : isNewRegistration ? t.authPatientRegistration : t.patientDetailsTitle}
                  </h2>
                </div>
              </div>

              <SpeechReadButton
                label={t.noVoiceLabel}
                playAudioPrompt={playAudioPrompt}
                text={`${editingPatientId ? t.existingRecord : t.openingStep}. ${t.patientDetailsTitle}. ${t.patientDetailsSubtitle}`}
              />

              {editingPatientId && (
                <button
                  type="button"
                  onClick={handleResetToNew}
                  className="px-4 py-2 rounded-xl bg-surface-container-high hover:bg-surface-container-highest text-on-surface font-label-md text-[14px] flex items-center gap-1.5 cursor-pointer transition-all"
                >
                  <span className="material-symbols-outlined text-[18px]">add</span>
                  {t.newPatient}
                </button>
              )}
            </div>

            {isNewRegistration && (
              <section className="mb-6 rounded-2xl border border-primary/15 bg-primary/5 p-4" aria-label={t.authOnboardingProgress}>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="font-semibold text-primary">{t.authOnboardingProgress}</h3>
                  <span className="text-sm text-on-surface-variant">{onboardingLoading ? t.commonLoading : t.authResumeRegistration}</span>
                </div>
                <ol className="mt-3 grid gap-2 text-sm sm:grid-cols-2">
                  {[
                    ['account-created', t.authAccountCreated],
                    ['patient-details-completed', t.patientSection],
                    ['caregiver-information-completed', t.authCaregiverInformation],
                    ['dashboard-unlocked', t.authDashboardReady]
                  ].map(([step, label]) => {
                    const complete = onboardingProgress.includes(step);
                    return <li key={step} className={`flex items-center gap-2 ${complete ? 'text-primary font-semibold' : 'text-on-surface-variant'}`}>
                      <span className="material-symbols-outlined text-[18px]" aria-hidden="true">{complete ? 'check_circle' : 'radio_button_unchecked'}</span>{label}
                    </li>;
                  })}
                </ol>
              </section>
            )}

            {errorMsg && (
              <div className="mb-5 p-4 rounded-2xl bg-error-container text-on-error-container border border-error/30 flex flex-col gap-2">
                <div className="flex items-start gap-2">
                  <span className="material-symbols-outlined text-[20px] mt-0.5">warning</span>
                  <p className="font-body-md text-[15px]">{t[errorMsg] || errorMsg}</p>
                  <SpeechReadButton label={t.noVoiceLabel} playAudioPrompt={playAudioPrompt} text={t[errorMsg] || errorMsg} />
                </div>
                {duplicatePatient && (
                  <div className="flex flex-wrap gap-2 mt-1">
                    <button
                      type="button"
                      onClick={() => handleOpenDashboard(duplicatePatient.id)}
                      className="px-4 py-2 rounded-xl bg-primary text-on-primary font-label-md text-[14px] cursor-pointer"
                    >
                      {t.openDashboard} ({duplicatePatient.name})
                    </button>
                    <button
                      type="button"
                      onClick={() => handleLoadForEdit(duplicatePatient)}
                      className="px-4 py-2 rounded-xl bg-surface-container-lowest text-on-surface border border-outline-variant font-label-md text-[14px] cursor-pointer"
                    >
                      {t.editExistingRecord}
                    </button>
                  </div>
                )}
              </div>
            )}

            {successMsg && (
              <div className="mb-5 p-4 rounded-2xl bg-primary/10 text-primary border border-primary/20 flex items-center gap-2">
                <span className="material-symbols-outlined text-[20px]">check_circle</span>
                <p className="font-body-md text-[15px] font-medium">{formatTranslation(t[successMsg.key], successMsg.values)}</p>
              </div>
            )}

            <form onSubmit={(e) => handleSubmit(e, true)} className="flex flex-col gap-5">
              {/* Essential Patient Fields */}
              <div>
                <h3 className="font-headline-sm text-[17px] text-primary mb-3 flex items-center gap-2">
                  <span className="material-symbols-outlined text-[20px]">badge</span>
                  {t.patientSection}
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="sm:col-span-2">
                    <label className="block font-label-md text-[14px] text-on-surface mb-1">
                      {t.patientName} <span className="text-error">*</span>
                    </label>
                    <input
                      type="text"
                      name="name"
                      required
                      placeholder={t.patientName}
                      value={formData.name}
                      onChange={handleChange}
                      className="w-full bg-surface-container-high rounded-xl px-4 py-3 border border-outline-variant/40 focus:border-primary focus:ring-1 focus:ring-primary outline-none transition-all"
                    />
                  </div>

                  <div>
                    <label className="block font-label-md text-[14px] text-on-surface mb-1">
                      {t.patientAge}
                    </label>
                    <input
                      type="number"
                      name="age"
                      min="1"
                      max="120"
                      placeholder="74"
                      value={formData.age}
                      onChange={handleChange}
                      className="w-full bg-surface-container-high rounded-xl px-4 py-3 border border-outline-variant/40 focus:border-primary focus:ring-1 focus:ring-primary outline-none transition-all"
                    />
                  </div>

                  <div>
                    <label className="block font-label-md text-[14px] text-on-surface mb-1">
                      {t.patientGender}
                    </label>
                    <select
                      name="gender"
                      value={formData.gender}
                      onChange={handleChange}
                      className="w-full bg-surface-container-high rounded-xl px-4 py-3 border border-outline-variant/40 focus:border-primary focus:ring-1 focus:ring-primary outline-none transition-all"
                    >
                      <option value="">{t.selectOption}</option>
                      <option value="Female">{t.female}</option>
                      <option value="Male">{t.male}</option>
                      <option value="Other">{t.other}</option>
                    </select>
                  </div>

                  <div>
                    <label className="block font-label-md text-[14px] text-on-surface mb-1">
                      {t.patientPhone}
                    </label>
                    <input
                      type="text"
                      name="phone"
                      placeholder="+91 98765 43210"
                      value={formData.phone}
                      onChange={handleChange}
                      className="w-full bg-surface-container-high rounded-xl px-4 py-3 border border-outline-variant/40 focus:border-primary focus:ring-1 focus:ring-primary outline-none transition-all"
                    />
                  </div>

                  <div>
                    <label className="block font-label-md text-[14px] text-on-surface mb-1">
                      {t.preferredLanguage}
                    </label>
                    <select
                      name="preferredLanguage"
                      value={formData.preferredLanguage}
                      onChange={handleChange}
                      className="w-full bg-surface-container-high rounded-xl px-4 py-3 border border-outline-variant/40 focus:border-primary focus:ring-1 focus:ring-primary outline-none transition-all"
                    >
                      <option value="Assamese">অসমীয়া</option>
                      <option value="Hindi">हिंदी</option>
                      <option value="English">English</option>
                    </select>
                  </div>

                  <div>
                    <label className="block font-label-md text-[14px] text-on-surface mb-1">
                      {t.profileJoined.split(':')[0]}
                    </label>
                    <input
                      type="text"
                      name="joinedDate"
                      placeholder={t.joinedDate}
                      value={formData.joinedDate}
                      onChange={handleChange}
                      className="w-full bg-surface-container-high rounded-xl px-4 py-3 border border-outline-variant/40 focus:border-primary focus:ring-1 focus:ring-primary outline-none transition-all"
                    />
                  </div>

                  <div>
                    <label className="block font-label-md text-[14px] text-on-surface mb-1">
                      {t.patientAddress}
                    </label>
                    <input
                      type="text"
                      name="address"
                      placeholder={t.patientAddress}
                      value={formData.address}
                      onChange={handleChange}
                      className="w-full bg-surface-container-high rounded-xl px-4 py-3 border border-outline-variant/40 focus:border-primary focus:ring-1 focus:ring-primary outline-none transition-all"
                    />
                  </div>

                  <div className="sm:col-span-2">
                    <label className="block font-label-md text-[14px] text-on-surface mb-1">
                      {t.medicalNotes}
                    </label>
                    <textarea
                      name="medicalNotes"
                      rows="2"
                      placeholder={t.medicalNotes}
                      value={formData.medicalNotes}
                      onChange={handleChange}
                      className="w-full bg-surface-container-high rounded-xl px-4 py-3 border border-outline-variant/40 focus:border-primary focus:ring-1 focus:ring-primary outline-none transition-all"
                    />
                  </div>
                </div>
              </div>

              {/* Persistent Caretaker & Caregiver Section */}
              <div className="p-5 rounded-2xl bg-secondary-fixed/25 border border-secondary/25">
                <h3 className="font-headline-sm text-[17px] text-secondary mb-1 flex items-center gap-2">
                  <span className="material-symbols-outlined text-[22px]">supervisor_account</span>
                  {t.caretakerName} & {t.caregiverName}
                </h3>
                <p className="font-body-md text-[13px] text-on-surface-variant mb-4">
                  {t.patientDetailsSubtitle}
                </p>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block font-label-md text-[14px] text-on-surface mb-1">
                      {t.caretakerName} <span className="text-error">*</span>
                    </label>
                    <input
                      type="text"
                      name="caretakerName"
                      required
                      placeholder={t.caretakerName}
                      value={formData.caretakerName}
                      onChange={handleChange}
                      className="w-full bg-surface-container-lowest rounded-xl px-4 py-3 border border-secondary/30 focus:border-secondary focus:ring-1 focus:ring-secondary outline-none transition-all"
                    />
                  </div>

                  <div>
                    <label className="block font-label-md text-[14px] text-on-surface mb-1">
                      {t.caretakerPhone}
                    </label>
                    <input
                      type="text"
                      name="caretakerPhone"
                      placeholder={t.caretakerPhone}
                      value={formData.caretakerPhone}
                      onChange={handleChange}
                      className="w-full bg-surface-container-lowest rounded-xl px-4 py-3 border border-secondary/30 focus:border-secondary focus:ring-1 focus:ring-secondary outline-none transition-all"
                    />
                  </div>

                  <div>
                    <label className="block font-label-md text-[14px] text-on-surface mb-1">
                      {t.caregiverName} <span className="text-error">*</span>
                    </label>
                    <input
                      type="text"
                      name="caregiverName"
                      required
                      placeholder={t.caregiverName}
                      value={formData.caregiverName}
                      onChange={handleChange}
                      className="w-full bg-surface-container-lowest rounded-xl px-4 py-3 border border-secondary/30 focus:border-secondary focus:ring-1 focus:ring-secondary outline-none transition-all"
                    />
                  </div>

                  <div>
                    <label className="block font-label-md text-[14px] text-on-surface mb-1">
                      {t.caregiverPhone}
                    </label>
                    <input
                      type="text"
                      name="caregiverPhone"
                      placeholder={t.caregiverPhone}
                      value={formData.caregiverPhone}
                      onChange={handleChange}
                      className="w-full bg-surface-container-lowest rounded-xl px-4 py-3 border border-secondary/30 focus:border-secondary focus:ring-1 focus:ring-secondary outline-none transition-all"
                    />
                  </div>

                  <div>
                    <label className="block font-label-md text-[14px] text-on-surface mb-1">
                      {t.relationship}
                    </label>
                    <input
                      type="text"
                      name="relationship"
                      placeholder={t.relationship}
                      value={formData.relationship}
                      onChange={handleChange}
                      className="w-full bg-surface-container-lowest rounded-xl px-4 py-3 border border-secondary/30 focus:border-secondary focus:ring-1 focus:ring-secondary outline-none transition-all"
                    />
                  </div>

                  <div>
                    <label className="block font-label-md text-[14px] text-on-surface mb-1">
                      {t.locationStatus}
                    </label>
                    <input
                      type="text"
                      name="locationStatus"
                      placeholder={t.locationStatus}
                      value={formData.locationStatus}
                      onChange={handleChange}
                      className="w-full bg-surface-container-lowest rounded-xl px-4 py-3 border border-secondary/30 focus:border-secondary focus:ring-1 focus:ring-secondary outline-none transition-all"
                    />
                  </div>
                </div>
              </div>

              <div className="flex flex-col sm:flex-row gap-3 pt-2">
                <button
                  type="submit"
                  disabled={submitting}
                  className="flex-1 h-14 px-6 rounded-2xl bg-primary text-on-primary font-headline-sm text-[17px] flex items-center justify-center gap-2 shadow-md hover:bg-primary-container transition-all cursor-pointer disabled:opacity-60"
                >
                  <span className="material-symbols-outlined text-[24px]">dashboard</span>
                  <span>
                    {submitting
                      ? t.commonLoading
                      : editingPatientId
                        ? t.updateAndOpen
                        : t.saveAndOpen}
                  </span>
                </button>

                {isNewRegistration && !editingPatientId && (
                  <button
                    type="button"
                    disabled={submitting || savingDraft}
                    onClick={handleSaveDraft}
                    className="min-h-14 rounded-2xl border-2 border-primary/30 bg-surface-container-lowest px-5 font-headline-sm text-[16px] font-semibold text-primary shadow-sm transition hover:border-primary hover:bg-primary/5 disabled:cursor-wait disabled:opacity-60"
                  >
                    {savingDraft ? t.commonLoading : t.authSaveAndContinueLater}
                  </button>
                )}

                {editingPatientId && (
                  <button
                    type="button"
                    disabled={submitting}
                    onClick={(e) => handleSubmit(e, false)}
                    className="h-14 px-5 rounded-2xl bg-secondary text-on-secondary font-headline-sm text-[16px] flex items-center justify-center gap-2 shadow-sm hover:bg-secondary/90 transition-all cursor-pointer disabled:opacity-60"
                  >
                    <span className="material-symbols-outlined text-[22px]">save</span>
                    <span>{t.saveChanges}</span>
                  </button>
                )}
              </div>
            </form>
          </section>

          {/* Right: Existing Patients Directory */}
          <section className="lg:col-span-5 bg-surface-container-lowest rounded-3xl p-6 sm:p-8 border border-primary/15 shadow-md animate-entrance delay-100">
            <div className="flex items-center justify-between gap-2 pb-4 mb-4 border-b border-primary/10">
              <div>
                <span className="font-label-md text-[12px] uppercase tracking-wider text-secondary font-bold">
                  {t.databaseDirectory}
                </span>
                <h2 className="font-headline-md text-[22px] text-on-surface">
                  {t.savedPatients} ({patients.length})
                </h2>
              </div>
              <button
                type="button"
                onClick={fetchPatients}
                className="w-10 h-10 rounded-full bg-surface-container-high hover:bg-surface-container-highest text-on-surface flex items-center justify-center cursor-pointer transition-all"
                title={t.commonTryAgain}
              >
                <span className="material-symbols-outlined text-[20px]">refresh</span>
              </button>
            </div>

            <div className="relative mb-4">
              <span className="material-symbols-outlined text-[20px] text-on-surface-variant absolute left-3.5 top-1/2 -translate-y-1/2">
                search
              </span>
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={t.searchPatientsPlaceholder}
                className="w-full bg-surface-container-high rounded-xl pl-11 pr-4 py-2.5 border border-outline-variant/30 focus:border-primary outline-none text-[15px]"
              />
            </div>

            {loadingList ? (
              <div className="py-12 text-center text-on-surface-variant">
                <span className="material-symbols-outlined text-[36px] animate-spin text-primary">
                  progress_activity
                </span>
                <p className="mt-2 font-body-md">{t.loadingPatients}</p>
              </div>
            ) : filteredPatients.length === 0 ? (
              <div className="py-10 px-4 text-center rounded-2xl bg-surface-container-low border border-outline-variant/30">
                <span className="material-symbols-outlined text-[40px] text-primary/60">person_search</span>
                <p className="font-headline-sm text-[17px] text-on-surface mt-2">
                  {patients.length === 0 ? t.noPatientRecords : t.noMatchingPatient}
                </p>
                <p className="font-body-md text-[14px] text-on-surface-variant mt-1">
                  {patients.length === 0
                    ? t.firstPatientHelp
                    : t.searchPatientHelp}
                </p>
              </div>
            ) : (
              <div className="flex flex-col gap-3 max-h-[620px] overflow-y-auto pr-1">
                {filteredPatients.map((patient) => {
                  const isEditing = editingPatientId === patient.id;
                  return (
                    <div
                      key={patient.id}
                      className={`p-4 rounded-2xl border transition-all ${
                        isEditing
                          ? 'bg-primary/5 border-primary shadow-sm'
                          : 'bg-surface-container-low/70 border-outline-variant/40 hover:border-primary/40'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div>
                          <div className="flex items-center gap-2 flex-wrap">
                            <h3 className="font-headline-sm text-[18px] text-on-surface">
                              {patient.name}
                            </h3>
                            {patient.age && (
                              <span className="px-2 py-0.5 rounded-full bg-surface-container-high text-on-surface-variant font-label-md text-[12px]">
                          {patient.age} {t.ageUnit} {patient.gender ? `• ${patient.gender}` : ''}
                              </span>
                            )}
                          </div>

                          <div className="mt-2 grid grid-cols-1 gap-1 text-[14px]">
                            <p className="text-on-surface-variant flex items-center gap-1.5">
                              <span className="material-symbols-outlined text-[16px] text-primary">person_check</span>
                              <span>{t.caretakerLabel}: <strong className="text-on-surface">{patient.caretakerName || '—'}</strong></span>
                            </p>
                            <p className="text-on-surface-variant flex items-center gap-1.5">
                              <span className="material-symbols-outlined text-[16px] text-secondary">favorite</span>
                              <span>{t.caregiverLabel}: <strong className="text-on-surface">{patient.caregiverName || '—'}</strong></span>
                            </p>
                          </div>
                        </div>

                        <div className="text-right shrink-0">
                          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#ffb300]/15 text-[#9a6700] font-label-md text-[12px]">
                            <span className="material-symbols-outlined text-[14px]" style={{ fontVariationSettings: "'FILL' 1" }}>star</span>
                            {patient.summary?.totalStars || 0}
                          </span>
                        </div>
                      </div>

                      <div className="mt-3 pt-3 border-t border-outline-variant/30 flex items-center justify-between gap-2 text-[12px] text-on-surface-variant">
                        <span>
                          {t.tasks}: {patient.summary?.completedTasks || 0}/{patient.summary?.totalTasks || 0} • {t.sessions}: {patient.summary?.totalSessions || 0}
                        </span>
                      </div>

                      <div className="mt-3 flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => handleOpenDashboard(patient.id)}
                          className="flex-1 h-10 px-3 rounded-xl bg-primary text-on-primary font-label-md text-[14px] flex items-center justify-center gap-1.5 hover:bg-primary-container transition-all cursor-pointer"
                        >
                          <span className="material-symbols-outlined text-[18px]">login</span>
                          <span>{t.openDashboard}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => handleLoadForEdit(patient)}
                          className="h-10 px-3 rounded-xl bg-surface-container-lowest border border-outline-variant/60 text-on-surface hover:border-primary font-label-md text-[14px] flex items-center justify-center gap-1 transition-all cursor-pointer"
                        >
                          <span className="material-symbols-outlined text-[18px]">edit</span>
                          <span>{t.commonEdit}</span>
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        </div>
      </main>
    </div>
  );
}
