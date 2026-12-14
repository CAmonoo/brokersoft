import React, { useEffect, useMemo, useState } from 'react';
import type { User } from 'firebase/auth';
import { Activity, Building2, CheckCircle2, CircleUserRound, Clock3, FolderLock, KeyRound, Pencil, ShieldCheck, UserRound, X } from 'lucide-react';
import type { Client, DocumentItem, UserAccount, UserRole } from '../types';
import { DocumentsView } from './DocumentsView';
import { getOwnProfileActivity, updateOwnProfile } from '../database';
import type { ProfileActivityEntry } from '../database';
import { sendPasswordResetEmail } from 'firebase/auth';
import { auth } from '../firebase';

type ProfileSection = 'overview' | 'personal' | 'professional' | 'security' | 'activity' | 'documents';

interface UserProfileViewProps {
  authUser: User;
  account?: UserAccount;
  roles: UserRole[];
  documents: DocumentItem[];
  clients: Client[];
  canViewDocuments: boolean;
  canManageDocuments: boolean;
  onAddDocument: (document: DocumentItem) => void;
  initialSection?: ProfileSection;
  onNameSaved: (name: string) => void;
}

const sections: { id: ProfileSection; label: string; icon: React.ComponentType<{ size?: number }> }[] = [
  { id: 'overview', label: 'Overview', icon: CircleUserRound },
  { id: 'personal', label: 'Personal Information', icon: UserRound },
  { id: 'professional', label: 'Professional Information', icon: Building2 },
  { id: 'security', label: 'Security', icon: ShieldCheck },
  { id: 'activity', label: 'Activity History', icon: Activity },
  { id: 'documents', label: 'Documents', icon: FolderLock },
];

const dateLabel = (value?: string | null) => value ? new Date(value).toLocaleString() : 'Not available';
const cardClass = 'rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6';
const labelClass = 'text-xs font-semibold uppercase tracking-wide text-slate-500';

export const UserProfileView: React.FC<UserProfileViewProps> = ({ authUser, account, roles, documents, clients, canViewDocuments, canManageDocuments, onAddDocument, initialSection = 'overview', onNameSaved }) => {
  const [section, setSection] = useState<ProfileSection>(initialSection);
  const [editing, setEditing] = useState(false);
  const [name, setName] = useState(account?.name || authUser.displayName || '');
  const [saving, setSaving] = useState(false);
  const [resettingPassword, setResettingPassword] = useState(false);
  const [notice, setNotice] = useState<{ kind: 'success' | 'error'; message: string } | null>(null);
  const [activity, setActivity] = useState<ProfileActivityEntry[]>([]);
  const [activityLoading, setActivityLoading] = useState(false);
  const [activityError, setActivityError] = useState('');

  useEffect(() => setSection(initialSection), [initialSection]);
  useEffect(() => {
    if (!canViewDocuments && section === 'documents') setSection('overview');
  }, [canViewDocuments, section]);
  useEffect(() => setName(account?.name || authUser.displayName || ''), [account?.name, authUser.displayName]);

  useEffect(() => {
    if (section !== 'activity') return;
    let active = true;
    setActivityLoading(true);
    setActivityError('');
    void getOwnProfileActivity().then((entries) => {
      if (active) setActivity(entries);
    }).catch((error: unknown) => {
      if (active) setActivityError(error instanceof Error ? error.message : 'Could not load activity.');
    }).finally(() => {
      if (active) setActivityLoading(false);
    });
    return () => { active = false; };
  }, [section]);

  const assignedRoles = useMemo(() => {
    const roleIds = account?.roleIds?.length ? account.roleIds : account?.roleId ? [account.roleId] : [];
    return roles.filter((role) => roleIds.includes(role.id));
  }, [account?.roleId, account?.roleIds, roles]);
  const displayName = account?.name || authUser.displayName || authUser.email?.split('@')[0] || 'User';
  const email = account?.email || authUser.email || '';
  const initials = displayName.split(/\s+/).filter(Boolean).map((part) => part[0]).slice(0, 2).join('').toUpperCase();

  const beginEdit = () => {
    setName(displayName);
    setNotice(null);
    setEditing(true);
  };

  const saveName = async (event: React.FormEvent) => {
    event.preventDefault();
    const cleanName = name.trim().replace(/\s+/g, ' ');
    if (!cleanName) {
      setNotice({ kind: 'error', message: 'Enter your full name.' });
      return;
    }
    if (!account) {
      setNotice({ kind: 'error', message: 'Your SmartBroker account is not provisioned, so this profile cannot be edited.' });
      return;
    }
    setSaving(true);
    setNotice(null);
    try {
      await updateOwnProfile(cleanName);
      onNameSaved(cleanName);
      setName(cleanName);
      setEditing(false);
      setNotice({ kind: 'success', message: 'Profile name updated.' });
    } catch (error) {
      setNotice({ kind: 'error', message: error instanceof Error ? error.message : 'Could not update your profile.' });
    } finally {
      setSaving(false);
    }
  };

  const sendPasswordReset = async () => {
    if (!email) {
      setNotice({ kind: 'error', message: 'No email address is available for this account.' });
      return;
    }
    setResettingPassword(true);
    setNotice(null);
    try {
      await sendPasswordResetEmail(auth, email);
      setNotice({ kind: 'success', message: `Password reset instructions were sent to ${email}.` });
    } catch (error) {
      setNotice({ kind: 'error', message: error instanceof Error ? error.message : 'Could not send password reset instructions.' });
    } finally {
      setResettingPassword(false);
    }
  };

  const info = (label: string, value?: string | null, breakAll = false) => (
    <div className="min-w-0">
      <dt className={labelClass}>{label}</dt>
      <dd className={`mt-1.5 text-sm font-medium text-slate-900 ${breakAll ? 'break-all' : 'break-words'}`}>{value || 'Not provided'}</dd>
    </div>
  );

  return (
    <div className="mx-auto w-full max-w-6xl space-y-6">
      <div>
        <p className="text-sm font-medium text-apple-blue">Account</p>
        <h1 className="mt-1 text-2xl font-bold tracking-tight text-slate-900">My Profile</h1>
        <p className="mt-1 text-sm text-slate-500">Review your SmartBroker account information and security.</p>
      </div>

      <section className="overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-sm" aria-label="Profile summary">
        <div className="h-24 bg-gradient-to-r from-blue-50 via-white to-emerald-50 sm:h-28" />
        <div className="px-5 pb-5 sm:px-8 sm:pb-7">
          <div className="-mt-10 flex flex-col gap-4 sm:-mt-12 sm:flex-row sm:items-end sm:justify-between">
            <div className="flex min-w-0 items-end gap-4">
              <div className="flex h-20 w-20 shrink-0 items-center justify-center overflow-hidden rounded-2xl border-4 border-white bg-apple-blue text-xl font-semibold text-white shadow-sm sm:h-24 sm:w-24">
                {authUser.photoURL ? <img src={authUser.photoURL} alt={`${displayName} profile`} className="h-full w-full object-cover" /> : initials || <UserRound size={28} />}
              </div>
              <div className="min-w-0 pb-1">
                <h2 className="truncate text-xl font-semibold text-slate-900 sm:text-2xl">{displayName}</h2>
                <p className="mt-1 truncate text-sm text-slate-500">{email}</p>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2 sm:justify-end">
              <span className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold ${account?.status === 'Active' ? 'bg-emerald-50 text-emerald-700' : account?.status === 'Suspended' ? 'bg-rose-50 text-rose-700' : 'bg-slate-100 text-slate-600'}`}>
                <span className="h-1.5 w-1.5 rounded-full bg-current" />{account?.status || 'Account not provisioned'}
              </span>
              <button type="button" onClick={beginEdit} disabled={!account} className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 transition hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-700 disabled:cursor-not-allowed disabled:opacity-50">
                <Pencil size={15} /> Edit profile
              </button>
            </div>
          </div>
          <div className="mt-5 flex flex-wrap gap-2">
            {assignedRoles.map((role) => <span key={role.id} className="rounded-full border border-blue-100 bg-blue-50 px-3 py-1 text-xs font-medium text-blue-800">{role.name}</span>)}
            {!assignedRoles.length && <span className="rounded-full border border-slate-200 bg-slate-50 px-3 py-1 text-xs font-medium text-slate-600">{account?.roleName || 'No permission set assigned'}</span>}
          </div>
        </div>
      </section>

      <nav className="flex gap-1 overflow-x-auto border-b border-slate-200" aria-label="Profile sections">
        {sections.filter((item) => item.id !== 'documents' || canViewDocuments).map(({ id, label, icon: Icon }) => (
          <button key={id} type="button" onClick={() => { setSection(id); setNotice(null); }} aria-current={section === id ? 'page' : undefined} className={`inline-flex shrink-0 items-center gap-2 border-b-2 px-3 py-3 text-sm transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-700 sm:px-4 ${section === id ? 'border-teal-700 font-semibold text-teal-700' : 'border-transparent text-slate-500 hover:text-slate-800'}`}>
            <Icon size={15} />{label}
          </button>
        ))}
      </nav>

      {notice && <div role={notice.kind === 'error' ? 'alert' : 'status'} className={`flex items-start gap-2 rounded-xl border px-4 py-3 text-sm ${notice.kind === 'success' ? 'border-emerald-200 bg-emerald-50 text-emerald-800' : 'border-rose-200 bg-rose-50 text-rose-800'}`}>
        {notice.kind === 'success' ? <CheckCircle2 size={17} className="mt-0.5 shrink-0" /> : <X size={17} className="mt-0.5 shrink-0" />}{notice.message}
      </div>}

      {section === 'overview' && <div className="grid gap-5 lg:grid-cols-[1.2fr_0.8fr]">
        <section className={`${cardClass} space-y-5`}>
          <div><h3 className="text-base font-semibold text-slate-900">Personal information</h3><p className="mt-1 text-sm text-slate-500">The contact details associated with your account.</p></div>
          <dl className="grid gap-x-6 gap-y-5 sm:grid-cols-2">{info('Full name', displayName)}{info('Email address', email, true)}{authUser.phoneNumber && info('Phone number', authUser.phoneNumber)}</dl>
          <button type="button" onClick={() => setSection('personal')} className="text-sm font-semibold text-teal-700 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-700">View personal information</button>
        </section>
        <section className={`${cardClass} space-y-5`}>
          <div><h3 className="text-base font-semibold text-slate-900">Professional information</h3><p className="mt-1 text-sm text-slate-500">Your assigned SmartBroker access and team details.</p></div>
          <dl className="grid gap-5 sm:grid-cols-2 lg:grid-cols-1">{info('Role', account?.roleName || assignedRoles.map((role) => role.name).join(', '))}{info('Department', account?.department)}{info('Account status', account?.status)}</dl>
        </section>
        <section className={`${cardClass} flex items-center justify-between gap-4 lg:col-span-2`}>
          <div className="flex items-start gap-3"><div className="rounded-xl bg-blue-50 p-2.5 text-apple-blue"><KeyRound size={18} /></div><div><h3 className="text-sm font-semibold text-slate-900">Account security</h3><p className="mt-1 text-sm text-slate-500">Reset your password using a secure email link.</p></div></div>
          <button type="button" onClick={() => setSection('security')} className="shrink-0 rounded-xl border border-slate-200 px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-700">Review</button>
        </section>
      </div>}

      {section === 'personal' && <section className={`${cardClass} space-y-5`}>
        <div className="flex flex-wrap items-start justify-between gap-3"><div><h3 className="text-base font-semibold text-slate-900">Personal information</h3><p className="mt-1 text-sm text-slate-500">Email and sign-in identity are managed by your account provider.</p></div>{!editing && account && <button type="button" onClick={beginEdit} className="inline-flex items-center gap-2 rounded-xl border border-slate-200 px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-700"><Pencil size={14} />Edit name</button>}</div>
        {editing ? <form onSubmit={saveName} className="max-w-xl space-y-4">
          <div><label htmlFor="profile-name" className="mb-1.5 block text-sm font-medium text-slate-700">Full name <span className="text-rose-600" aria-hidden="true">*</span></label><input id="profile-name" required autoFocus maxLength={80} value={name} onChange={(event) => setName(event.target.value)} className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 focus:border-apple-blue focus:outline-none focus:ring-2 focus:ring-apple-blue/20" aria-describedby="profile-name-help" /><p id="profile-name-help" className="mt-1 text-xs text-slate-500">This name appears in your SmartBroker profile and team directory.</p></div>
          <dl className="grid gap-5 sm:grid-cols-2">{info('Email address', email, true)}{authUser.phoneNumber && info('Phone number', authUser.phoneNumber)}</dl>
          <div className="flex gap-2"><button disabled={saving} className="rounded-xl bg-teal-700 px-4 py-2.5 text-sm font-semibold text-white hover:brightness-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-700 focus-visible:ring-offset-2 disabled:opacity-60">{saving ? 'Saving…' : 'Save changes'}</button><button type="button" disabled={saving} onClick={() => { setEditing(false); setName(displayName); setNotice(null); }} className="rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-700 disabled:opacity-60">Cancel</button></div>
        </form> : <dl className="grid gap-x-8 gap-y-6 sm:grid-cols-2">{info('Full name', displayName)}{info('Email address', email, true)}{authUser.phoneNumber && info('Phone number', authUser.phoneNumber)}{info('Profile photo', authUser.photoURL ? 'Connected to your sign-in profile' : 'No profile photo set')}</dl>}
      </section>}

      {section === 'professional' && <section className={`${cardClass} space-y-5`}>
        <div><h3 className="text-base font-semibold text-slate-900">Professional information</h3><p className="mt-1 text-sm text-slate-500">Details currently stored for your SmartBroker account.</p></div>
        <dl className="grid gap-x-8 gap-y-6 sm:grid-cols-2">{info('Department', account?.department)}{info('Role', assignedRoles.map((role) => role.name).join(', ') || account?.roleName)}{info('Account status', account?.status)}{info('Account created', dateLabel(authUser.metadata.creationTime))}{info('Last sign-in', dateLabel(authUser.metadata.lastSignInTime))}</dl>
        <p className="border-t border-slate-100 pt-4 text-xs text-slate-500">Role, department, and account status are managed by an administrator.</p>
      </section>}

      {section === 'documents' && canViewDocuments && <DocumentsView documents={documents} clients={clients} onAddDocument={onAddDocument} canManage={canManageDocuments} />}

      {section === 'security' && <section className={`${cardClass} max-w-3xl space-y-5`}>
        <div><h3 className="text-base font-semibold text-slate-900">Security</h3><p className="mt-1 text-sm text-slate-500">Manage the password for your SmartBroker sign-in.</p></div>
        <div className="flex flex-col gap-4 rounded-xl border border-slate-200 bg-slate-50 p-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-3"><KeyRound size={18} className="mt-0.5 shrink-0 text-slate-500" /><div><p className="text-sm font-semibold text-slate-800">Password</p><p className="mt-1 text-sm text-slate-500">A secure password reset link will be sent to {email || 'your account email'}. Your password is never shown here.</p></div></div>
          <button type="button" onClick={() => void sendPasswordReset()} disabled={resettingPassword || !email} className="shrink-0 rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 transition hover:bg-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-700 disabled:cursor-not-allowed disabled:opacity-50">{resettingPassword ? 'Sending…' : 'Send reset link'}</button>
        </div>
        <p className="text-xs text-slate-500">Session management and two-factor authentication are not configured for this account.</p>
      </section>}

      {section === 'activity' && <section className={`${cardClass} space-y-5`}>
        <div><h3 className="text-base font-semibold text-slate-900">Activity history</h3><p className="mt-1 text-sm text-slate-500">Recent system events recorded for your account.</p></div>
        {activityLoading ? <p className="py-8 text-center text-sm text-slate-500">Loading activity…</p> : activityError ? <p role="alert" className="rounded-xl bg-rose-50 p-4 text-sm text-rose-700">{activityError}</p> : activity.length ? <ol className="divide-y divide-slate-100">{activity.map((entry) => <li key={entry.id} className="flex gap-3 py-4 first:pt-0 last:pb-0"><span className="mt-0.5 rounded-full bg-blue-50 p-2 text-apple-blue"><Clock3 size={15} /></span><div className="min-w-0 flex-1"><p className="text-sm font-medium text-slate-900">{entry.action}</p><p className="mt-1 text-xs text-slate-500">{entry.module} · {entry.resourceId} · {dateLabel(entry.timestamp)}</p></div><span className={`h-fit rounded-full px-2 py-1 text-[11px] font-semibold ${entry.status === 'Success' ? 'bg-emerald-50 text-emerald-700' : 'bg-rose-50 text-rose-700'}`}>{entry.status}</span></li>)}</ol> : <div className="py-8 text-center"><Activity size={24} className="mx-auto text-slate-300" /><p className="mt-3 text-sm font-medium text-slate-700">No recorded activity yet</p><p className="mt-1 text-xs text-slate-500">System events associated with this account will appear here.</p></div>}
      </section>}
    </div>
  );
};
