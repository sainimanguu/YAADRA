import React from 'react';

export default function BottomNavigation({ activeTab, setActiveTab, t, userRole }) {
  const handleNavClick = (tabKey) => setActiveTab(tabKey);

  return (
    <footer className="fixed bottom-5 inset-x-0 z-40 pointer-events-none flex justify-center px-gutter-mobile">
      <nav className="pointer-events-auto bg-surface-container-lowest/95 backdrop-blur-lg border border-primary/15 rounded-full p-2 shadow-[0_12px_36px_rgba(18,82,56,0.15)] flex items-center gap-1 sm:gap-2 transition-transform duration-300 hover:scale-[1.01]">
        <button
          aria-label={t.navHome}
          aria-current={activeTab === 'home' ? 'page' : undefined}
          className={`flex items-center gap-2 px-3 py-2.5 font-label-lg rounded-full transition-all duration-200 hover:-translate-y-0.5 active:scale-95 cursor-pointer sm:px-4 md:px-space-xl ${
            activeTab === 'home'
              ? 'bg-primary text-on-primary shadow-sm'
              : 'text-on-surface-variant hover:text-primary hover:bg-surface-container-low'
          }`}
          onClick={() => handleNavClick('home', t.navHome)}
          type="button"
        >
          <span className="material-symbols-outlined text-[24px]">home</span>
          <span className="hidden md:inline">{t.navHome}</span>
        </button>

        <button
          aria-label={t.navMyDay}
          aria-current={activeTab === 'my-day' ? 'page' : undefined}
          className={`flex items-center gap-2 px-3 py-2.5 font-label-lg rounded-full transition-all duration-200 hover:-translate-y-0.5 active:scale-95 cursor-pointer sm:px-4 md:px-space-xl ${
            activeTab === 'my-day'
              ? 'bg-primary text-on-primary shadow-sm'
              : 'text-on-surface-variant hover:text-primary hover:bg-surface-container-low'
          }`}
          onClick={() => handleNavClick('my-day', t.navMyDay)}
          type="button"
        >
          <span className="material-symbols-outlined text-[24px]">calendar_today</span>
          <span className="hidden md:inline">{t.navMyDay}</span>
        </button>

        {userRole !== 'patient' && <button
          aria-current={activeTab === 'memory-vault' ? 'page' : undefined}
          aria-label={t.navMemory}
          className={`flex items-center gap-2 px-3 py-2.5 font-label-lg rounded-full transition-all duration-200 hover:-translate-y-0.5 active:scale-95 cursor-pointer sm:px-space-xl ${
            activeTab === 'memory-vault'
              ? 'bg-primary text-on-primary shadow-sm'
              : 'text-on-surface-variant hover:text-primary hover:bg-surface-container-low'
          }`}
          onClick={() => handleNavClick('memory-vault', t.navMemory)}
          type="button"
        >
          <span className="material-symbols-outlined text-[24px]">photo_library</span>
          <span className="hidden md:inline">{t.navMemory}</span>
        </button>}

        {userRole !== 'patient' && <button
          aria-label={t.navJourney}
          aria-current={activeTab === 'journey' ? 'page' : undefined}
          className={`flex items-center gap-2 px-3 py-2.5 font-label-lg rounded-full transition-all duration-200 hover:-translate-y-0.5 active:scale-95 cursor-pointer sm:px-space-xl ${
            activeTab === 'journey'
              ? 'bg-primary text-on-primary shadow-sm'
              : 'text-on-surface-variant hover:text-primary hover:bg-surface-container-low'
          }`}
          onClick={() => handleNavClick('journey', t.navJourney)}
          type="button"
        >
          <span className="material-symbols-outlined text-[24px]">route</span>
          <span className="hidden md:inline">{t.navJourney}</span>
        </button>}

        {userRole !== 'patient' && <button
          aria-current={activeTab === 'ai-insights' ? 'page' : undefined}
          aria-label={t.aiInsightsTitle}
          className={`flex items-center gap-2 px-3 py-2.5 font-label-lg rounded-full transition-all duration-200 hover:-translate-y-0.5 active:scale-95 cursor-pointer sm:px-space-xl ${
            activeTab === 'ai-insights'
              ? 'bg-primary text-on-primary shadow-sm'
              : 'text-on-surface-variant hover:text-primary hover:bg-surface-container-low'
          }`}
          onClick={() => handleNavClick('ai-insights', t.aiInsightsTitle)}
          type="button"
        >
          <span className="material-symbols-outlined text-[24px]">auto_awesome</span>
          <span className="hidden md:inline">{t.aiInsightsTitle}</span>
        </button>}

        <button
          aria-current={activeTab === 'help' ? 'page' : undefined}
          aria-label={t.navHelp}
          className={`flex items-center gap-2 px-3 py-2.5 font-label-lg rounded-full transition-all duration-200 hover:-translate-y-0.5 active:scale-95 cursor-pointer sm:px-space-xl ${
            activeTab === 'help'
              ? 'bg-primary text-on-primary shadow-sm'
              : 'text-on-surface-variant hover:text-primary hover:bg-surface-container-low'
          }`}
          onClick={() => handleNavClick('help', t.navHelp)}
          type="button"
        >
          <span className="material-symbols-outlined text-[24px]">handshake</span>
          <span className="hidden md:inline">{t.navHelp}</span>
        </button>
      </nav>
    </footer>
  );
}
