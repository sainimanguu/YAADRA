import { useCallback, useEffect, useRef, useState } from 'react';

export default function WelcomeScreen({ t, onComplete }) {
  const [leaving, setLeaving] = useState(false);
  const finished = useRef(false);
  const finish = useCallback(() => {
    if (finished.current) return;
    finished.current = true;
    setLeaving(true);
    const reducedMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    window.setTimeout(onComplete, reducedMotion ? 0 : 280);
  }, [onComplete]);

  useEffect(() => {
    const reducedMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    const timer = window.setTimeout(finish, reducedMotion ? 100 : 2350);
    return () => window.clearTimeout(timer);
  }, [finish]);

  return (
    <main className={`welcome-screen relative flex min-h-screen items-center justify-center overflow-hidden bg-surface px-5 py-10 text-on-surface ${leaving ? 'welcome-screen-leaving' : ''}`}>
      <div aria-hidden="true" className="welcome-orb welcome-orb-one" />
      <div aria-hidden="true" className="welcome-orb welcome-orb-two" />
      <div aria-hidden="true" className="welcome-orbit"><span /><span /><span /></div>
      <section className="relative z-10 mx-auto flex w-full max-w-3xl flex-col items-center rounded-[2rem] border border-primary/10 bg-surface-container-lowest/90 px-6 py-12 text-center shadow-[0_30px_90px_rgba(30,76,96,0.12)] backdrop-blur-sm sm:px-14 sm:py-16">
        <div className="welcome-logo relative flex h-24 w-24 items-center justify-center rounded-[2rem] bg-primary text-on-primary shadow-lg shadow-primary/20 sm:h-28 sm:w-28">
          <img alt="YAADRA logo" className="absolute inset-0 m-auto h-20 w-20 object-contain opacity-0" src="https://lh3.googleusercontent.com/aida/AEtjO1UGpo00n-2c9ZT_2EQREM-WgMOHqU4VVPKyCjJavt8_VQgz3tt3eCNCwJeTwKn7Rz5XBqptwpyJsODANf01dszZ8zbQwUySYe8AUCOeRCCVHPbs4TPbPFl4dKhg3u__jWE0sSTppGSxS0TOhAPvx9YoU3ZVo5bw3wK6jbH2ixk9mNSg-RMXg4jP_0NVKJYczX8L3cfMYmk3aTmeq1WfAaJSUos8UynWF6ucCwQfMV7kwMyCiZtHLX9JzAd3" onLoad={(event) => { event.currentTarget.style.opacity = '1'; }} onError={(event) => { event.currentTarget.style.display = 'none'; }} />
          <span className="material-symbols-outlined text-[54px] sm:text-[62px]" aria-hidden="true">psychology</span>
          <span className="sr-only">YAADRA</span>
        </div>
        <div className="welcome-title mt-6 font-headline-md text-4xl font-bold tracking-[0.16em] text-primary sm:text-5xl">YAADRA</div>
        <p className="welcome-message mt-6 max-w-xl font-headline-sm text-3xl font-semibold leading-tight text-on-surface sm:text-4xl">{t.welcomeTagline}</p>
        <p className="welcome-subtitle mt-4 max-w-2xl text-base leading-7 text-on-surface-variant sm:text-lg">{t.welcomeSubtitle}</p>
        <p className="mt-6 text-sm text-on-surface-variant">{t.welcomeIntro}</p>
        <button type="button" onClick={finish} className="mt-9 min-h-12 rounded-full bg-primary px-8 py-3 font-semibold text-on-primary shadow-md transition hover:-translate-y-0.5 hover:shadow-lg focus-visible:outline focus-visible:outline-4 focus-visible:outline-offset-2 focus-visible:outline-primary">
          {t.welcomeContinue}
        </button>
      </section>
    </main>
  );
}
