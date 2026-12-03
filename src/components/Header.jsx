import React from 'react';

export default function Header({
  language,
  setLanguage,
  playAudioPrompt,
  t,
  setActiveTab,
  patientProfile,
  onSwitchPatient,
  onLogout,
  hideProfile = false
}) {
  const patientName = patientProfile?.name || 'Patient';
  const greetingPrefix = (t.goodMorning || 'Good morning,').split(',')[0];
  const dynamicGreeting = `${greetingPrefix}, ${patientName}`;

  return (
    <header className="fixed top-0 inset-x-0 z-50 bg-surface-container-lowest/90 backdrop-blur-md border-b border-primary/10 shadow-sm transition-all duration-300">
      <div aria-hidden="true" className="w-full h-1.5 bg-gradient-to-r from-primary/20 via-tertiary-container/30 to-primary/20 flex overflow-hidden">
        <div className="w-full h-full flex items-center justify-around animate-calm-wave">
          <span className="w-4 h-1 bg-tertiary-container rotate-45 transform rounded-full transition-transform duration-700 hover:rotate-90"></span>
          <span className="w-4 h-1 bg-primary rotate-45 transform rounded-full"></span>
          <span className="w-4 h-1 bg-tertiary-container rotate-45 transform rounded-full"></span>
          <span className="w-4 h-1 bg-primary rotate-45 transform rounded-full"></span>
          <span className="w-4 h-1 bg-tertiary-container rotate-45 transform rounded-full"></span>
          <span className="w-4 h-1 bg-primary rotate-45 transform rounded-full"></span>
        </div>
      </div>

      <div className="h-20 max-w-7xl mx-auto px-gutter-desktop flex items-center justify-between gap-space-md">
        <div className="flex items-center gap-space-md group cursor-pointer" onClick={() => setActiveTab && setActiveTab('home')}>
          <div className="p-1.5 bg-surface-container-low rounded-2xl border border-primary/10 transition-transform duration-300 group-hover:scale-105 shadow-sm flex items-center justify-center min-w-[48px] h-12">
            <img
              alt="YAADRA Logo"
              className="h-10 w-auto object-contain"
              src="https://lh3.googleusercontent.com/aida/AEtjO1UGpo00n-2c9ZT_2EQREM-WgMOHqU4VVPKyCjJavt8_VQgz3tt3eCNCwJeTwKn7Rz5XBqptwpyJsODANf01dszZ8zbQwUySYe8AUCOeRCCVHPbs4TPbPFl4dKhg3u__jWE0sSTppGSxS0TOhAPvx9YoU3ZVo5bw3wK6jbH2ixk9mNSg-RMXg4jP_0NVKJYczX8L3cfMYmk3aTmeq1WfAaJSUos8UynWF6ucCwQfMV7kwMyCiZtHLX9JzAd3"
              onError={(e) => {
                e.target.style.display = 'none';
                e.target.parentNode.innerHTML = '<span class="text-primary font-bold font-headline-md text-[18px]">YAADRA</span>';
              }}
            />
          </div>
          <div className="flex flex-col">
            <span className="font-headline-md text-[22px] leading-tight text-primary font-bold tracking-tight">
              {dynamicGreeting}
            </span>
            <span className="font-body-md text-on-surface-variant text-[14px]">
              {t.dateText}
            </span>
          </div>
        </div>

        <div className="flex items-center gap-space-sm sm:gap-space-md">
          <div className="hidden md:flex items-center bg-surface-container-high/70 p-1 rounded-full border border-primary/10 shadow-inner">
            <button
              className={`px-space-md py-1.5 rounded-full font-label-md text-label-md transition-all duration-200 hover:-translate-y-0.5 active:scale-95 ${
                language === 'Assamese'
                  ? 'bg-surface-container-lowest text-primary font-bold shadow-sm'
                  : 'text-on-surface-variant hover:text-on-surface'
              }`}
              aria-pressed={language === 'Assamese'}
              onClick={() => setLanguage('Assamese')}
              type="button"
            >
              অসমীয়া
            </button>
            <button
              className={`px-space-md py-1.5 rounded-full font-label-md text-label-md transition-all duration-200 hover:-translate-y-0.5 active:scale-95 ${
                language === 'Hindi'
                  ? 'bg-surface-container-lowest text-primary font-bold shadow-sm'
                  : 'text-on-surface-variant hover:text-on-surface'
              }`}
              aria-pressed={language === 'Hindi'}
              onClick={() => setLanguage('Hindi')}
              type="button"
            >
              हिंदी
            </button>
            <button
              className={`px-space-md py-1.5 rounded-full font-label-md text-label-md transition-all duration-200 hover:-translate-y-0.5 active:scale-95 ${
                language === 'English'
                  ? 'bg-surface-container-lowest text-primary font-bold shadow-sm'
                  : 'text-on-surface-variant hover:text-on-surface'
              }`}
              aria-pressed={language === 'English'}
              onClick={() => setLanguage('English')}
              type="button"
            >
              English
            </button>
          </div>

          <label className="md:hidden">
            <span className="sr-only">{t.preferredLanguage}</span>
            <select aria-label={t.preferredLanguage} className="h-11 max-w-24 rounded-xl border border-outline-variant bg-surface px-2 text-sm" value={language} onChange={(event) => setLanguage(event.target.value)}>
              <option value="Assamese">অসমীয়া</option>
              <option value="Hindi">हिंदी</option>
              <option value="English">English</option>
            </select>
          </label>

          <button
            aria-label={t.noVoiceLabel}
            className="audio-pulse-btn hidden sm:flex items-center gap-space-xs h-11 px-space-md rounded-full bg-secondary-fixed text-on-secondary-fixed font-audio-callout text-[15px] shadow-sm hover:bg-secondary-fixed-dim hover:shadow-md hover:-translate-y-0.5 transition-all duration-200 border border-secondary/20 active:scale-95 cursor-pointer"
            onClick={() => playAudioPrompt(t.morningDesc)}
            type="button"
          >
            <span className="material-symbols-outlined text-secondary text-[22px]">volume_up</span>
            <span>{t.listenBtn}</span>
          </button>

          {onSwitchPatient && (
            <button
              type="button"
              onClick={onSwitchPatient}
              className="h-11 px-3.5 rounded-full bg-surface-container-high hover:bg-surface-container-highest text-on-surface font-label-md text-[13px] border border-outline-variant/40 flex items-center gap-1.5 transition-all cursor-pointer"
              title="Return to Patient Details opening screen"
            >
              <span className="material-symbols-outlined text-[18px] text-primary">logout</span>
              <span className="hidden lg:inline">Patients</span>
            </button>
          )}

          {onLogout && <button type="button" onClick={onLogout} aria-label={t.authLogout} title={t.authLogout} className="flex h-11 items-center gap-1.5 rounded-full border border-outline-variant/40 bg-surface-container-high px-3.5 text-on-surface hover:bg-surface-container-highest">
            <span className="material-symbols-outlined text-[18px] text-primary">logout</span><span className="hidden lg:inline">{t.authLogout}</span>
          </button>}

          {!hideProfile && <button
            type="button"
            aria-label={t.profileTitle}
            className="w-11 h-11 rounded-full bg-primary/10 text-primary border border-primary/20 flex items-center justify-center shrink-0 shadow-sm transition-transform duration-200 hover:scale-105 active:scale-95 cursor-pointer"
            onClick={() => setActiveTab?.('profile')}
            title={`${patientName}'s Profile & Care Settings`}
          >
            <span className="material-symbols-outlined text-primary text-[24px]">person</span>
          </button>}
        </div>
      </div>
    </header>
  );
}
