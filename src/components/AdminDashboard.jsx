import { useCallback, useEffect, useState } from 'react';
import { api } from '../api/client';

const roles = ['patient', 'caregiver', 'admin'];

function roleLabel(role, t) {
  return ({ patient: t.authRolePatient, caregiver: t.authRoleCaregiver, admin: t.authRoleAdmin })[role] || role;
}

export default function AdminDashboard({ authSession, t, onLogout }) {
  const [users, setUsers] = useState([]);
  const [patients, setPatients] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [form, setForm] = useState({ displayName: '', username: '', email: '', password: '', role: 'caregiver', patientIds: [] });
  const getAccounts = useCallback(() => Promise.all([api.getAuthUsers(), api.getPatients()]), []);

  useEffect(() => {
    let active = true;
    getAccounts().then(([accountResult, patientResult]) => {
      if (!active) return;
      setUsers(accountResult.users || []);
      setPatients(patientResult.patients || []);
    }).catch((err) => {
      if (active) setError(err.message || t.authMissingRole);
    }).finally(() => {
      if (active) setLoading(false);
    });
    return () => { active = false; };
  }, [getAccounts, t.authMissingRole]);

  const load = async () => {
    setLoading(true);
    setError('');
    try {
      const [accountResult, patientResult] = await getAccounts();
      setUsers(accountResult.users || []);
      setPatients(patientResult.patients || []);
    } catch (err) {
      setError(err.message || t.authMissingRole);
    } finally {
      setLoading(false);
    }
  };

  const updateForm = (field) => (event) => setForm((current) => ({ ...current, [field]: event.target.value }));
  const toggleFormPatient = (patientId) => setForm((current) => ({
    ...current,
    patientIds: current.patientIds.includes(patientId)
      ? current.patientIds.filter((id) => id !== patientId)
      : [...current.patientIds, patientId]
  }));

  const createUser = async (event) => {
    event.preventDefault();
    setSaving(true);
    setError('');
    setNotice('');
    try {
      await api.createAuthUser(form);
      setForm({ displayName: '', username: '', email: '', password: '', role: 'caregiver', patientIds: [] });
      setNotice(t.authAccountCreated);
      await load();
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  };

  const saveUser = async (userId, patch) => {
    setError('');
    try {
      const { user } = await api.updateAuthUser(userId, patch);
      setUsers((current) => current.map((item) => item.id === userId ? user : item));
    } catch (err) { setError(err.message); }
  };

  const updateUserDraft = (userId, patch) => setUsers((current) => current.map((item) => item.id === userId ? { ...item, ...patch } : item));

  return (
    <main className="dashboard-enter min-h-screen bg-surface px-4 py-6 text-on-surface sm:px-8 sm:py-10">
      <div className="mx-auto max-w-6xl">
        <header className="mb-8 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-primary text-on-primary"><span className="material-symbols-outlined text-[34px]">admin_panel_settings</span></div>
            <div><p className="text-sm font-semibold uppercase tracking-[0.12em] text-primary">YAADRA</p><h1 className="text-2xl font-bold sm:text-3xl">{t.authAdminTitle}</h1><p className="mt-1 text-sm text-on-surface-variant">{t.authAdminSubtitle}</p></div>
          </div>
          <div className="flex items-center gap-3"><span className="hidden text-sm text-on-surface-variant sm:block">{authSession.user.displayName}</span><button type="button" onClick={onLogout} className="min-h-11 rounded-xl border border-outline-variant bg-surface-container-lowest px-4 font-semibold text-primary hover:bg-surface-container-low">{t.authLogout}</button></div>
        </header>

        {error && <div role="alert" className="mb-6 rounded-xl bg-error-container px-4 py-3 text-sm text-on-error-container">{error}</div>}
        {notice && <div role="status" className="mb-6 rounded-xl bg-secondary-fixed px-4 py-3 text-sm text-on-secondary-fixed">{notice}</div>}

        <section className="mb-8 rounded-3xl border border-primary/10 bg-surface-container-lowest p-5 shadow-sm sm:p-7">
          <div className="mb-5"><h2 className="text-xl font-semibold">{t.authCreateUser}</h2><p className="mt-1 text-sm text-on-surface-variant">{t.authUserAccounts}</p></div>
          <form onSubmit={createUser} className="grid gap-4 md:grid-cols-2">
            <label className="text-sm font-medium">{t.authDisplayName}<input required value={form.displayName} onChange={updateForm('displayName')} className="mt-1.5 min-h-12 w-full rounded-xl border border-outline-variant bg-surface px-3.5 text-base" /></label>
            <label className="text-sm font-medium">{t.authUsername}<input required minLength={3} maxLength={40} value={form.username} onChange={updateForm('username')} className="mt-1.5 min-h-12 w-full rounded-xl border border-outline-variant bg-surface px-3.5 text-base" /></label>
            <label className="text-sm font-medium">{t.authEmail}<input type="email" value={form.email} onChange={updateForm('email')} className="mt-1.5 min-h-12 w-full rounded-xl border border-outline-variant bg-surface px-3.5 text-base" /></label>
            <label className="text-sm font-medium">{t.authCreatePassword}<input required minLength={12} maxLength={256} type="password" autoComplete="new-password" value={form.password} onChange={updateForm('password')} className="mt-1.5 min-h-12 w-full rounded-xl border border-outline-variant bg-surface px-3.5 text-base" /></label>
            <label className="text-sm font-medium">{t.authRole}<select value={form.role} onChange={updateForm('role')} className="mt-1.5 min-h-12 w-full rounded-xl border border-outline-variant bg-surface px-3.5 text-base">{roles.map((role) => <option key={role} value={role}>{roleLabel(role, t)}</option>)}</select></label>
            <fieldset className="rounded-xl border border-outline-variant px-4 py-3 md:col-span-2">
              <legend className="px-1 text-sm font-medium">{t.authAssignPatients}</legend>
              {patients.length ? <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">{patients.map((patient) => <label key={patient.id} className="flex min-h-11 items-center gap-3 rounded-lg px-2 text-sm hover:bg-surface-container-low"><input type={form.role === 'patient' ? 'radio' : 'checkbox'} name={form.role === 'patient' ? 'patient-assignment' : undefined} checked={form.patientIds.includes(patient.id)} onChange={() => form.role === 'patient' ? setForm((current) => ({ ...current, patientIds: [patient.id] })) : toggleFormPatient(patient.id)} />{patient.name}</label>)}</div> : <p className="text-sm text-on-surface-variant">{t.authNoPatients}</p>}
            </fieldset>
            <button disabled={saving} type="submit" className="min-h-12 rounded-xl bg-primary px-5 font-semibold text-on-primary hover:shadow-md disabled:opacity-60 md:col-span-2">{saving ? t.authCreating : t.authSaveAccount}</button>
          </form>
        </section>

        <section className="rounded-3xl border border-primary/10 bg-surface-container-lowest p-5 shadow-sm sm:p-7">
          <div className="mb-5 flex items-center justify-between gap-4"><h2 className="text-xl font-semibold">{t.authUserAccounts}</h2><button type="button" onClick={load} className="min-h-10 rounded-lg px-3 text-sm font-semibold text-primary hover:bg-primary/5">{t.authTryAgain}</button></div>
          {loading ? <p className="py-8 text-center text-on-surface-variant">{t.commonLoading}</p> : <div className="space-y-4">{users.map((user) => <AccountCard key={user.id} user={user} patients={patients} t={t} onSave={saveUser} onDraftChange={updateUserDraft} roleLabel={roleLabel} />)}</div>}
        </section>
      </div>
    </main>
  );

}

function AccountCard({ user, patients, t, onSave, onDraftChange, roleLabel }) {
  const role = user.role;
  const patientIds = user.patientIds || [];
  const togglePatient = (id) => onDraftChange(user.id, { patientIds: patientIds.includes(id) ? patientIds.filter((value) => value !== id) : [...patientIds, id] });
  const save = () => onSave(user.id, { role, patientIds });
  const activeText = user.active ? t.authActive : t.authDisabled;

  return <article className="rounded-2xl border border-outline-variant/60 p-4 sm:p-5">
    <div className="flex flex-wrap items-start justify-between gap-3"><div><h3 className="font-semibold">{user.displayName}</h3><p className="mt-0.5 text-sm text-on-surface-variant">{user.username}{user.email ? ` · ${user.email}` : ''}</p></div><span className={`rounded-full px-3 py-1 text-xs font-semibold ${user.active ? 'bg-secondary-fixed text-on-secondary-fixed' : 'bg-surface-container-high text-on-surface-variant'}`}>{activeText}</span></div>
    <div className="mt-4 grid gap-4 md:grid-cols-[180px_1fr]">
      <label className="text-xs font-medium text-on-surface-variant">{t.authRole}<select value={role} onChange={(event) => onDraftChange(user.id, { role: event.target.value, patientIds: event.target.value === 'patient' ? patientIds.slice(0, 1) : patientIds })} className="mt-1 block min-h-11 w-full rounded-lg border border-outline-variant bg-surface px-2 text-sm text-on-surface">{roles.map((item) => <option key={item} value={item}>{roleLabel(item, t)}</option>)}</select></label>
      <fieldset className="rounded-lg border border-outline-variant px-3 py-2"><legend className="px-1 text-xs font-medium text-on-surface-variant">{t.authAssignPatients}</legend><div className="grid gap-1 sm:grid-cols-2 lg:grid-cols-3">{patients.map((patient) => <label key={patient.id} className="flex min-h-9 items-center gap-2 text-sm"><input type={role === 'patient' ? 'radio' : 'checkbox'} name={`assigned-${user.id}`} checked={patientIds.includes(patient.id)} onChange={() => role === 'patient' ? onDraftChange(user.id, { patientIds: [patient.id] }) : togglePatient(patient.id)} />{patient.name}</label>)}</div>{patientIds.length === 0 && <p className="mt-1 text-xs text-on-surface-variant">{t.authNoPatients}</p>}</fieldset>
    </div>
    <div className="mt-4 flex flex-wrap justify-end gap-2"><button type="button" onClick={() => onSave(user.id, { active: !user.active })} className="min-h-10 rounded-lg border border-outline-variant px-3 text-sm font-semibold text-on-surface-variant hover:bg-surface-container-low">{user.active ? t.authDisable : t.authEnable}</button><button type="button" onClick={save} className="min-h-10 rounded-lg bg-primary px-4 text-sm font-semibold text-on-primary">{t.authSaveAccount}</button></div>
  </article>;
}
