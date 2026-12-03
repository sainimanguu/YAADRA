import { useState } from 'react';
import { SUPPORTED_LANGUAGES } from '../data/translations';

const languageNames = { Assamese: 'অসমীয়া', Hindi: 'हिंदी', English: 'English' };

export default function AuthenticationScreen({ t, language, setLanguage, loading, error, expired, onSignIn, onRegister }) {
  const [mode, setMode] = useState('choice');
  const [showPassword, setShowPassword] = useState(false);
  const [showPasswordHelp, setShowPasswordHelp] = useState(false);
  const [validationError, setValidationError] = useState('');
  const [form, setForm] = useState({ identifier: '', password: '', displayName: '', email: '', username: '', newPassword: '', confirmPassword: '' });
  const registering = mode === 'signup';
  const setField = (field) => (event) => setForm((current) => ({ ...current, [field]: event.target.value }));

  const submit = (event) => {
    event.preventDefault();
    setValidationError('');
    if (registering) {
      if (form.newPassword.length < 12) {
        setValidationError(t.authPasswordTooShort);
        return;
      }
      if (form.newPassword !== form.confirmPassword) {
        setValidationError(t.authConfirmMismatch);
        return;
      }
      onRegister({ displayName: form.displayName, email: form.email, username: form.username, password: form.newPassword, confirmPassword: form.confirmPassword });
      return;
    }
    onSignIn(form.identifier, form.password);
  };

  return (
    <main className="auth-screen flex min-h-screen items-center justify-center bg-surface px-4 py-8 text-on-surface sm:px-8">
      <div className="auth-card grid w-full max-w-5xl overflow-hidden rounded-[2rem] border border-primary/10 bg-surface-container-lowest shadow-[0_28px_90px_rgba(30,76,96,0.13)] md:grid-cols-[0.9fr_1.1fr]">
        <aside className="relative hidden min-h-[620px] flex-col justify-between overflow-hidden bg-primary p-10 text-on-primary md:flex">
          <div aria-hidden="true" className="auth-decoration auth-decoration-one" />
          <div aria-hidden="true" className="auth-decoration auth-decoration-two" />
          <div className="relative z-10 flex items-center gap-3">
            <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-white/15"><span className="material-symbols-outlined text-[34px]">psychology</span></span>
            <span className="text-xl font-bold tracking-[0.18em]">YAADRA</span>
          </div>
          <div className="relative z-10 pb-5">
            <p className="max-w-sm text-3xl font-semibold leading-tight">{t.welcomeTagline}</p>
            <p className="mt-5 max-w-sm leading-7 text-white/80">{t.welcomeSubtitle}</p>
          </div>
          <p className="relative z-10 text-sm text-white/65">{t.welcomeIntro}</p>
        </aside>

        <section className="px-6 py-7 sm:px-10 sm:py-10 md:px-12">
          <div className="mb-8 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2 md:hidden"><span className="material-symbols-outlined text-[30px] text-primary">psychology</span><span className="font-bold tracking-[0.16em] text-primary">YAADRA</span></div>
            <div className="ml-auto flex rounded-full border border-outline-variant/60 bg-surface-container-low p-1" aria-label={t.preferredLanguage}>
              {SUPPORTED_LANGUAGES.map((item) => <button key={item} type="button" onClick={() => setLanguage(item)} aria-pressed={language === item} className={`min-h-10 rounded-full px-3 text-xs font-semibold transition sm:px-3.5 ${language === item ? 'bg-surface-container-lowest text-primary shadow-sm' : 'text-on-surface-variant hover:text-primary'}`}>{languageNames[item]}</button>)}
            </div>
          </div>

          {mode === 'choice' ? <div className="mb-7">
            <p className="text-sm font-semibold uppercase tracking-[0.12em] text-primary">YAADRA</p>
            <h1 className="mt-2 text-3xl font-semibold tracking-tight">{t.authChoosePath}</h1>
            <div className="mt-7 grid gap-4 sm:grid-cols-2">
              <button type="button" onClick={() => setMode('signin')} className="group min-h-44 rounded-2xl border-2 border-primary/25 bg-surface-container-lowest p-5 text-left shadow-sm transition hover:-translate-y-1 hover:border-primary hover:shadow-md focus-visible:outline focus-visible:outline-4 focus-visible:outline-offset-2 focus-visible:outline-primary">
                <span className="flex h-12 w-12 items-center justify-center rounded-xl bg-primary text-on-primary"><span className="material-symbols-outlined text-2xl" aria-hidden="true">login</span></span>
                <span className="mt-4 block text-xl font-semibold text-primary">{t.authSignInOption}</span>
                <span className="mt-1 block text-sm text-on-surface-variant">{t.authReturningDescription}</span>
              </button>
              <button type="button" onClick={() => setMode('signup')} className="group min-h-44 rounded-2xl border-2 border-secondary/35 bg-secondary-fixed/35 p-5 text-left shadow-sm transition hover:-translate-y-1 hover:border-secondary hover:shadow-md focus-visible:outline focus-visible:outline-4 focus-visible:outline-offset-2 focus-visible:outline-secondary">
                <span className="flex h-12 w-12 items-center justify-center rounded-xl bg-secondary text-on-secondary"><span className="material-symbols-outlined text-2xl" aria-hidden="true">person_add</span></span>
                <span className="mt-4 block text-xl font-semibold text-on-surface">{t.authSignUpOption}</span>
                <span className="mt-1 block text-sm text-on-surface-variant">{t.authNewDescription}</span>
              </button>
            </div>
            {expired && <p className="mt-5 rounded-xl bg-secondary-fixed px-4 py-3 text-sm text-on-secondary-fixed" role="status">{t.authExpired}</p>}
          </div> : <div className="mb-7">
            <p className="text-sm font-semibold uppercase tracking-[0.12em] text-primary">{registering ? t.authSignUpOption : t.authTitle}</p>
            <h1 className="mt-2 text-3xl font-semibold tracking-tight">{registering ? t.authRegisterIntro : t.authDescription}</h1>
            {expired && <p className="mt-3 rounded-xl bg-secondary-fixed px-4 py-3 text-sm text-on-secondary-fixed" role="status">{t.authExpired}</p>}
          </div>}

          {error && <div role="alert" className="mb-5 rounded-xl border border-error/20 bg-error-container px-4 py-3 text-sm text-on-error-container">{error}</div>}
          {validationError && <div role="alert" className="mb-5 rounded-xl border border-error/20 bg-error-container px-4 py-3 text-sm text-on-error-container">{validationError}</div>}

          {mode !== 'choice' && <form key={mode} className="auth-form-stage space-y-4" onSubmit={submit}>
            {registering ? <>
              <label className="block text-sm font-medium">{t.authDisplayName}<input required autoComplete="name" value={form.displayName} onChange={setField('displayName')} className="mt-1.5 min-h-12 w-full rounded-xl border border-outline-variant bg-surface px-4 text-base outline-none transition focus:border-primary focus:ring-4 focus:ring-primary/10" /></label>
              <label className="block text-sm font-medium">{t.authEmail}<input required type="email" autoComplete="email" value={form.email} onChange={setField('email')} className="mt-1.5 min-h-12 w-full rounded-xl border border-outline-variant bg-surface px-4 text-base outline-none transition focus:border-primary focus:ring-4 focus:ring-primary/10" /></label>
              <label className="block text-sm font-medium">{t.authUsername}<input required minLength={3} maxLength={40} autoComplete="username" value={form.username} onChange={setField('username')} className="mt-1.5 min-h-12 w-full rounded-xl border border-outline-variant bg-surface px-4 text-base outline-none transition focus:border-primary focus:ring-4 focus:ring-primary/10" /></label>
              <label className="block text-sm font-medium">{t.authCreatePassword}<input required minLength={12} maxLength={256} type="password" autoComplete="new-password" value={form.newPassword} onChange={setField('newPassword')} className="mt-1.5 min-h-12 w-full rounded-xl border border-outline-variant bg-surface px-4 text-base outline-none transition focus:border-primary focus:ring-4 focus:ring-primary/10" /></label>
              <label className="block text-sm font-medium">{t.authConfirmPassword}<input required maxLength={256} type="password" autoComplete="new-password" value={form.confirmPassword} onChange={setField('confirmPassword')} className="mt-1.5 min-h-12 w-full rounded-xl border border-outline-variant bg-surface px-4 text-base outline-none transition focus:border-primary focus:ring-4 focus:ring-primary/10" /></label>
            </> : <>
              <label className="block text-sm font-medium">{t.authIdentifier}<input required autoComplete="username" value={form.identifier} onChange={setField('identifier')} placeholder={t.authIdentifierPlaceholder} className="mt-1.5 min-h-12 w-full rounded-xl border border-outline-variant bg-surface px-4 text-base outline-none transition placeholder:text-on-surface-variant/60 focus:border-primary focus:ring-4 focus:ring-primary/10" /></label>
              <label className="block text-sm font-medium">{t.authPassword}<span className="relative mt-1.5 block"><input required maxLength={256} type={showPassword ? 'text' : 'password'} autoComplete="current-password" value={form.password} onChange={setField('password')} className="min-h-12 w-full rounded-xl border border-outline-variant bg-surface px-4 pr-16 text-base outline-none transition focus:border-primary focus:ring-4 focus:ring-primary/10" /><button type="button" onClick={() => setShowPassword((value) => !value)} className="absolute inset-y-0 right-2 my-1 min-w-14 rounded-lg px-2 text-xs font-semibold text-primary hover:bg-primary/5" aria-label={showPassword ? t.authHidePassword : t.authShowPassword}>{showPassword ? t.authHidePassword : t.authShowPassword}</button></span></label>
            </>}

          <button disabled={loading} type="submit" className="mt-2 flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-primary px-5 py-3 font-semibold text-on-primary shadow-sm transition hover:-translate-y-0.5 hover:shadow-md disabled:cursor-wait disabled:opacity-65 focus-visible:outline focus-visible:outline-4 focus-visible:outline-offset-2 focus-visible:outline-primary">
              {loading && <span className="material-symbols-outlined animate-spin text-[20px]" aria-hidden="true">progress_activity</span>}
              {loading ? registering ? t.authCreating : t.authSigningIn : registering ? t.authCreate : t.authSignIn}
            </button>
          </form>}

          {mode === 'signin' && <div className="mt-5 text-center">
            <button type="button" onClick={() => setShowPasswordHelp((value) => !value)} className="min-h-10 px-2 text-sm font-medium text-primary underline-offset-4 hover:underline">{t.authForgotPassword}</button>
            {showPasswordHelp && <p className="mt-1 rounded-xl bg-surface-container-low px-4 py-3 text-left text-sm text-on-surface-variant">{t.authPasswordHelp}</p>}
          </div>}

          {mode !== 'choice' && <div className="mt-6 border-t border-outline-variant/40 pt-5 text-center">
            <button disabled={loading} type="button" onClick={() => setMode('choice')} className="min-h-11 px-3 text-sm font-semibold text-primary hover:underline disabled:opacity-50">{t.authBackToOptions}</button>
          </div>}
        </section>
      </div>
    </main>
  );
}
