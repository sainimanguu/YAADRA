import React, { lazy, Suspense, useCallback, useEffect, useState } from 'react';
import WelcomeScreen from './components/WelcomeScreen';
import AuthenticationScreen from './components/AuthenticationScreen';
import { getTranslations, SUPPORTED_LANGUAGES } from './data/translations';
import { api } from './api/client';

const AuthenticatedApp = lazy(() => import('./AuthenticatedApp.jsx'));
const AdminDashboard = lazy(() => import('./components/AdminDashboard.jsx'));
const ACTIVE_PATIENT_KEY = 'yaadra_active_patient_id';
const ACTIVE_TAB_KEY = 'yaadra_active_tab';
const ACTIVE_LANGUAGE_KEY = 'yaadra_language';

function DashboardLoading({ t }) {
  return <main className="flex min-h-screen flex-col items-center justify-center bg-surface p-6 text-center text-on-surface"><span className="material-symbols-outlined animate-spin text-[44px] text-primary" aria-hidden="true">progress_activity</span><p className="mt-4 text-lg font-medium">{t.authOpeningDashboard}</p></main>;
}

export default function App() {
  const [language, setLanguage] = useState(() => {
    const saved = localStorage.getItem(ACTIVE_LANGUAGE_KEY);
    return SUPPORTED_LANGUAGES.includes(saved) ? saved : 'Assamese';
  });
  const [phase, setPhase] = useState('welcome');
  const [authSession, setAuthSession] = useState(null);
  const [registrationEnabled, setRegistrationEnabled] = useState(false);
  const [authLoading, setAuthLoading] = useState(false);
  const [authError, setAuthError] = useState('');
  const [expired, setExpired] = useState(false);
  const t = getTranslations(language);

  useEffect(() => {
    document.documentElement.lang = language === 'Assamese' ? 'as-IN' : language === 'Hindi' ? 'hi-IN' : 'en-IN';
    document.documentElement.dir = 'ltr';
  }, [language]);

  const updateLanguage = useCallback((nextLanguage) => {
    if (!SUPPORTED_LANGUAGES.includes(nextLanguage)) return;
    localStorage.setItem(ACTIVE_LANGUAGE_KEY, nextLanguage);
    setLanguage(nextLanguage);
  }, []);

  const resolveSession = useCallback((result) => {
    if (result.registrationEnabled !== undefined) setRegistrationEnabled(Boolean(result.registrationEnabled));
    if (!result.authenticated || !result.user) {
      setAuthSession(null);
      setPhase('login');
      return;
    }
    const user = result.user;
    const validRole = ['patient', 'caregiver', 'admin'].includes(user.role);
    const validAssignment = user.role !== 'patient' || user.patientIds?.length === 1;
    if (!validRole || !validAssignment) {
      setAuthSession(null);
      setPhase('denied');
      return;
    }
    setAuthSession(result);
    setAuthError('');
    setPhase('dashboard');
  }, []);

  const verifySession = useCallback(async () => {
    setPhase('checking');
    setAuthError('');
    try {
      if (localStorage.getItem('yaadra_pending_logout') === 'true') {
        await api.signOut();
        localStorage.removeItem('yaadra_pending_logout');
      }
      resolveSession(await api.getAuthSession());
    } catch (error) {
      setRegistrationEnabled(Boolean(error.data?.registrationEnabled));
      if (error.status === 401) {
        setPhase('login');
        setAuthSession(null);
      } else {
        setPhase('offline');
        setAuthError(t.authConnectionRequired);
      }
    }
  }, [resolveSession, t.authConnectionRequired]);

  const beginAuthentication = useCallback(() => { void verifySession(); }, [verifySession]);

  useEffect(() => {
    const onExpired = () => {
      localStorage.setItem('yaadra_pending_logout', 'true');
      sessionStorage.removeItem(ACTIVE_PATIENT_KEY);
      sessionStorage.removeItem(ACTIVE_TAB_KEY);
      sessionStorage.removeItem('yaadra_editing_patient_id');
      setAuthSession(null);
      setExpired(true);
      setPhase('login');
    };
    window.addEventListener('yaadra:session-expired', onExpired);
    return () => window.removeEventListener('yaadra:session-expired', onExpired);
  }, []);

  useEffect(() => {
    if (phase !== 'dashboard' || !authSession?.expiresAt) return undefined;
    const remaining = Date.parse(authSession.expiresAt) - Date.now();
    const expireSession = () => {
      localStorage.setItem('yaadra_pending_logout', 'true');
      sessionStorage.removeItem(ACTIVE_PATIENT_KEY);
      sessionStorage.removeItem(ACTIVE_TAB_KEY);
      sessionStorage.removeItem('yaadra_editing_patient_id');
      setAuthSession(null);
      setExpired(true);
      setPhase('login');
    };
    if (remaining <= 0) {
      expireSession();
      return undefined;
    }
    const timer = window.setTimeout(expireSession, remaining);
    return () => window.clearTimeout(timer);
  }, [authSession, phase]);

  const signIn = async (identifier, password) => {
    setAuthLoading(true);
    setAuthError('');
    try {
      if (localStorage.getItem('yaadra_pending_logout') === 'true') {
        await api.signOut();
        localStorage.removeItem('yaadra_pending_logout');
      }
      await api.signIn(identifier, password);
      resolveSession(await api.getAuthSession());
      setExpired(false);
    } catch (error) {
      const key = error.data?.code === 'INVALID_CREDENTIALS' ? 'authInvalidCredentials'
        : error.data?.code === 'LOGIN_RATE_LIMIT' ? 'authRateLimited'
          : !error.status || error.status >= 500 ? 'authConnectionRequired' : '';
      setAuthError(key ? t[key] : error.message);
      setPhase('login');
    } finally { setAuthLoading(false); }
  };

  const register = async (payload) => {
    setAuthLoading(true);
    setAuthError('');
    try {
      if (localStorage.getItem('yaadra_pending_logout') === 'true') {
        await api.signOut();
        localStorage.removeItem('yaadra_pending_logout');
      }
      await api.registerCaregiver(payload);
      resolveSession(await api.getAuthSession());
      setExpired(false);
    } catch (error) {
      const message = error.status === 409 ? t.authDuplicateAccount
        : error.status === 400 && /email/i.test(error.message) ? t.authEmailRequired
          : error.status === 400 && /passwords do not match/i.test(error.message) ? t.authConfirmMismatch
            : error.message || t.authRegistrationUnavailable;
      setAuthError(message);
      setPhase('login');
    } finally { setAuthLoading(false); }
  };

  const signOut = async () => {
    setAuthLoading(true);
    localStorage.setItem('yaadra_pending_logout', 'true');
    sessionStorage.removeItem(ACTIVE_PATIENT_KEY);
    sessionStorage.removeItem(ACTIVE_TAB_KEY);
    sessionStorage.removeItem('yaadra_editing_patient_id');
    setAuthSession(null);
    setPhase('checking');
    try {
      await api.signOut();
      localStorage.removeItem('yaadra_pending_logout');
      setExpired(false);
      setAuthError('');
      setPhase('login');
    } catch {
      setAuthError(t.authConnectionRequired);
      setPhase('offline');
    } finally { setAuthLoading(false); }
  };

  if (phase === 'welcome') return <WelcomeScreen t={t} onComplete={beginAuthentication} />;
  if (phase === 'checking') return <div className="flex min-h-screen flex-col items-center justify-center bg-surface p-6 text-center text-on-surface"><span className="material-symbols-outlined animate-spin text-[44px] text-primary" aria-hidden="true">progress_activity</span><p className="mt-4 text-lg font-medium">{t.authCheckingSession}</p></div>;
  if (phase === 'offline') return <main className="flex min-h-screen items-center justify-center bg-surface px-5 py-10"><section className="max-w-lg rounded-3xl border border-primary/10 bg-surface-container-lowest p-8 text-center shadow-xl"><span className="material-symbols-outlined text-5xl text-primary" aria-hidden="true">cloud_off</span><h1 className="mt-4 text-2xl font-semibold">{t.authTitle}</h1><p role="alert" className="mt-3 text-on-surface-variant">{authError}</p><button onClick={verifySession} type="button" className="mt-6 min-h-12 rounded-xl bg-primary px-6 font-semibold text-on-primary">{t.authTryAgain}</button></section></main>;
  if (phase === 'login') return <AuthenticationScreen t={t} language={language} setLanguage={updateLanguage} registrationEnabled={registrationEnabled} loading={authLoading} error={authError} expired={expired} onSignIn={signIn} onRegister={register} />;
  if (phase === 'denied') return <main className="flex min-h-screen items-center justify-center bg-surface px-5"><section className="max-w-lg rounded-3xl border border-error/20 bg-surface-container-lowest p-8 text-center shadow-xl"><span className="material-symbols-outlined text-5xl text-error" aria-hidden="true">lock</span><h1 className="mt-4 text-2xl font-semibold">{t.authAccessDenied}</h1><p className="mt-3 text-on-surface-variant">{t.authMissingRole}</p><button onClick={signOut} type="button" className="mt-6 min-h-12 rounded-xl bg-primary px-6 font-semibold text-on-primary">{t.authLogout}</button></section></main>;
  if (authSession?.user.role === 'admin') return <Suspense fallback={<DashboardLoading t={t} />}><AdminDashboard authSession={authSession} t={t} onLogout={signOut} /></Suspense>;
  if (authSession && ['patient', 'caregiver'].includes(authSession.user.role)) return <Suspense fallback={<DashboardLoading t={t} />}><AuthenticatedApp authSession={authSession} onLogout={signOut} /></Suspense>;
  return <AuthenticationScreen t={t} language={language} setLanguage={updateLanguage} registrationEnabled={registrationEnabled} loading={authLoading} error={t.authMissingRole} expired={expired} onSignIn={signIn} onRegister={register} />;
}
