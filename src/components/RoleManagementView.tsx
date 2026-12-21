import { AnimatePresence, motion } from 'motion/react';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Table, TableHead, TableBody, TableRow, TableHeader, TableCell } from './Table';
import { AlertTriangle, Check, ChevronRight, ClipboardList, Edit2, KeyRound, Plus, Trash2, Users, X } from 'lucide-react';
import { deleteFromDb, getSystemAuditTrail, saveToDb } from '../database';
import type { SystemAuditEntry } from '../database';
import type { PermissionKey, UserAccount, UserRole } from '../types';
import { SearchFilterCard } from './SearchFilterCard';
import { SETTINGS_ACTION_BUTTON_CLASS } from './SettingsControlsBar';

type ViewTab = 'permission-sets' | 'assignments' | 'audit';
type AuditEvent = Omit<SystemAuditEntry, 'role'>;

const normalizeAuditEntry = (entry: Record<string, unknown>): AuditEvent => ({
  id: String(entry.id ?? 'unknown'),
  timestamp: String(entry.timestamp ?? entry.createdAt ?? ''),
  user: String(entry.user ?? entry.actor ?? 'Unknown user'),
  module: String(entry.module ?? 'Team'),
  resourceId: String(entry.resourceId ?? entry.target ?? '—'),
  action: String(entry.action ?? 'Activity'),
  status: String(entry.status ?? 'Success'),
});

const permissionGroups: { name: string; description: string; keys: PermissionKey[] }[] = [
  { name: 'Administration', description: 'Read, edit, or remove InsurePhelo system configuration and access settings.', keys: ['read_settings', 'update_settings', 'delete_settings'] },
  { name: 'Dashboard', description: 'Manage dashboard access and business performance views.', keys: ['create_dashboard', 'read_dashboard', 'update_dashboard', 'delete_dashboard'] },
  { name: 'Marketing', description: 'Manage marketing activities and records.', keys: ['create_marketing', 'read_marketing', 'update_marketing', 'delete_marketing'] },
  { name: 'Accounts', description: 'Manage account records and related information.', keys: ['create_accounts', 'read_accounts', 'update_accounts', 'delete_accounts'] },
  { name: 'Clients Page', description: 'Manage client records.', keys: ['create_clients', 'read_clients', 'update_clients', 'delete_clients'] },
  { name: 'Claims Page', description: 'Manage claims and claim records.', keys: ['create_claims', 'read_claims', 'update_claims', 'delete_claims'] },
  { name: 'Policies', description: 'Manage policy records.', keys: ['create_policies', 'read_policies', 'update_policies', 'delete_policies'] },
  { name: 'Reports', description: 'View and manage production, expiring, and relationship reports.', keys: ['read_reports', 'create_reports', 'update_reports', 'delete_reports'] },
  { name: 'Settings Page', description: 'Create InsurePhelo system configuration records.', keys: ['create_settings'] },
];
const labels: Record<PermissionKey, string> = {
  create_dashboard: 'Create', read_dashboard: 'View', update_dashboard: 'Edit', delete_dashboard: 'Delete',
  create_marketing: 'Create marketing', read_marketing: 'View marketing', update_marketing: 'Edit marketing', delete_marketing: 'Delete marketing',
  create_clients: 'Create clients', read_clients: 'View clients', update_clients: 'Edit clients', delete_clients: 'Delete clients',
  create_policies: 'Create policies', read_policies: 'View policies', update_policies: 'Edit policies', delete_policies: 'Delete policies',
  create_claims: 'Create claims', read_claims: 'View claims', update_claims: 'Edit claims', delete_claims: 'Delete claims',
  create_accounts: 'Create accounts', read_accounts: 'View accounts', update_accounts: 'Edit accounts', delete_accounts: 'Delete accounts',
  create_reports: 'Create reports', read_reports: 'View reports', update_reports: 'Edit reports', delete_reports: 'Delete reports',
  create_settings: 'Create settings', read_settings: 'View settings', update_settings: 'Edit settings', delete_settings: 'Delete settings',
};
const sensitive = new Set<PermissionKey>([
  'read_clients', 'create_clients', 'update_clients', 'delete_clients',
  'read_claims', 'create_claims', 'update_claims', 'delete_claims',
  'read_policies', 'create_policies', 'update_policies', 'delete_policies',
  'read_accounts', 'create_accounts', 'update_accounts', 'delete_accounts',
  'read_reports', 'create_reports', 'update_reports', 'delete_reports',
  'read_settings', 'create_settings', 'update_settings', 'delete_settings',
]);
const focusClass = 'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-apple-blue focus-visible:ring-offset-2';

interface Props {
  roles: UserRole[];
  setRoles: React.Dispatch<React.SetStateAction<UserRole[]>>;
  users: UserAccount[];
  setUsers: React.Dispatch<React.SetStateAction<UserAccount[]>>;
  showToast: (message: string) => void;
}

export const RoleManagementView: React.FC<Props> = ({ roles, setRoles, users, setUsers, showToast }) => {
  const [tab, setTab] = useState<ViewTab>('permission-sets');
  const [editorOpen, setEditorOpen] = useState(false);
  const [editing, setEditing] = useState<UserRole | null>(null);
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [permissions, setPermissions] = useState<PermissionKey[]>([]);
  const [expandedReview, setExpandedReview] = useState(false);
  const [confirm, setConfirm] = useState<(() => Promise<void>) | null>(null);
  const [confirmText, setConfirmText] = useState('');
  const [confirmTitle, setConfirmTitle] = useState('Confirm access change');
  const [roleSearch, setRoleSearch] = useState('');
  const [roleTypeFilter, setRoleTypeFilter] = useState<'all' | 'system' | 'custom'>('all');
  const [rolePage, setRolePage] = useState(1);
  const [managedRoleId, setManagedRoleId] = useState<string | null>(null);
  const [memberSelection, setMemberSelection] = useState<string[]>([]);
  const [userSearch, setUserSearch] = useState('');
  const [userStatusFilter, setUserStatusFilter] = useState<'all' | UserAccount['status']>('all');
  const [auditSearch, setAuditSearch] = useState('');
  const [selectedUserId, setSelectedUserId] = useState('');
  const [selectedRoleIds, setSelectedRoleIds] = useState<string[]>([]);
  const [audit, setAudit] = useState<AuditEvent[]>([]);
  const [auditLoading, setAuditLoading] = useState(false);
  const [auditError, setAuditError] = useState('');
  const [selectedAudit, setSelectedAudit] = useState<AuditEvent | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const confirmDialogRef = useRef<HTMLElement>(null);
  const auditDialogRef = useRef<HTMLElement>(null);

  const refreshAudit = async () => {
    setAuditLoading(true);
    try {
      const entries = await getSystemAuditTrail();
      setAudit(entries
        .map((entry) => normalizeAuditEntry(entry as unknown as Record<string, unknown>))
        .sort((a, b) => Date.parse(b.timestamp) - Date.parse(a.timestamp)));
      setAuditError('');
    } catch (cause) {
      setAuditError(cause instanceof Error ? cause.message : 'Unable to load system activity.');
    } finally { setAuditLoading(false); }
  };


  useEffect(() => {
    if (!confirm) return;
    const dialog = confirmDialogRef.current;
    const focusable = () => dialog?.querySelectorAll<HTMLElement>('button:not([disabled]), [href], input:not([disabled]), [tabindex]:not([tabindex="-1"])');
    focusable()?.[0]?.focus();
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') { setConfirm(null); return; }
      if (event.key !== 'Tab') return;
      const elements = focusable();
      if (!elements?.length) return;
      const first = elements[0]; const last = elements[elements.length - 1];
      if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus(); }
      else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [confirm]);

  useEffect(() => {
    if (!selectedAudit) return;
    const dialog = auditDialogRef.current;
    const focusable = () => dialog?.querySelectorAll<HTMLElement>('button:not([disabled]), [href], [tabindex]:not([tabindex="-1"])');
    focusable()?.[0]?.focus();
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') { setSelectedAudit(null); return; }
      if (event.key !== 'Tab') return;
      const elements = focusable();
      if (!elements?.length) return;
      const first = elements[0]; const last = elements[elements.length - 1];
      if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus(); }
      else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [selectedAudit]);

  const filteredRoles = useMemo(() => roles.filter((role) => {
    const matchesSearch = `${role.name} ${role.description}`.toLowerCase().includes(roleSearch.toLowerCase());
    const matchesType = roleTypeFilter === 'all' || (roleTypeFilter === 'system' ? role.isSystem : !role.isSystem);
    return matchesSearch && matchesType;
  }).sort((a, b) => (Date.parse(b.createdAt || '') || 0) - (Date.parse(a.createdAt || '') || 0)), [roles, roleSearch, roleTypeFilter]);
  useEffect(() => { setRolePage(1); }, [roleSearch, roleTypeFilter, roles.length]);
  const pageSize = 8;
  const totalRolePages = Math.max(1, Math.ceil(filteredRoles.length / pageSize));
  const visibleRoles = filteredRoles.slice((rolePage - 1) * pageSize, rolePage * pageSize);
  const filteredUsers = useMemo(() => users.filter((user) => {
    const matchesSearch = `${user.name} ${user.email} ${user.roleName}`.toLowerCase().includes(userSearch.toLowerCase());
    return matchesSearch && (userStatusFilter === 'all' || user.status === userStatusFilter);
  }), [users, userSearch, userStatusFilter]);
  const filteredAudit = audit.filter((entry) => `${entry.id} ${entry.user} ${entry.module} ${entry.resourceId} ${entry.action} ${entry.status}`.toLowerCase().includes(auditSearch.toLowerCase()));
  const selectedUser = users.find((user) => user.id === selectedUserId);
  const managedRole = roles.find((role) => role.id === managedRoleId);
  const assignedIds = selectedUser?.roleIds?.length ? selectedUser.roleIds : selectedUser?.roleId ? [selectedUser.roleId] : [];
  const selectedPermissionLabels = permissions.map((key) => labels[key]);

  const openEditor = (role?: UserRole) => {
    setEditing(role || null); setName(role?.name || ''); setDescription(role?.description || ''); setPermissions(role ? [...role.permissions] : []); setError(''); setExpandedReview(false); setEditorOpen(true); setTab('permission-sets');
  };
  const openMemberManager = (role: UserRole) => {
    setManagedRoleId(role.id);
    setMemberSelection(users.filter((user) => (user.roleIds?.length ? user.roleIds : user.roleId ? [user.roleId] : []).includes(role.id)).map((user) => user.id));
    setUserSearch('');
    setTab('assignments');
  };

  const deleteRole = (role: UserRole) => {
    const currentMembers = users.filter((user) => (user.roleIds?.length ? user.roleIds : user.roleId ? [user.roleId] : []).includes(role.id));
    setConfirmTitle('Confirm role deletion');
    setConfirmText(`Delete “${role.name}”? This permission set will be removed from ${currentMembers.length} ${currentMembers.length === 1 ? 'member' : 'members'}. Their other role assignments remain. Anyone left with no roles loses the permissions supplied by this role. This cannot be undone.`);
    setConfirm(() => async () => {
      setSaving(true);
      try {
        await deleteFromDb('roles', role.id);
        const changedUsers = currentMembers.map((user) => {
          const ids = (user.roleIds?.length ? user.roleIds : user.roleId ? [user.roleId] : []).filter((id) => id !== role.id);
          const roleNames = ids.map((id) => roles.find((item) => item.id === id)?.name).filter(Boolean);
          return { ...user, roleIds: ids, roleId: ids[0] || '', roleName: roleNames.join(', ') };
        });
        for (const user of changedUsers) await saveToDb('users', user.id, user);
        setUsers((current) => current.map((user) => changedUsers.find((changed) => changed.id === user.id) || user));
        setRoles((current) => current.filter((item) => item.id !== role.id));
        showToast(`Deleted permission set: ${role.name}`);
      } catch (cause) { setError(cause instanceof Error ? cause.message : 'Could not delete the permission set.'); }
      finally { setSaving(false); setConfirm(null); }
    });
  };

  const saveManagedMembers = () => {
    if (!managedRole) return;
    const currentMembers = users.filter((user) => (user.roleIds?.length ? user.roleIds : user.roleId ? [user.roleId] : []).includes(managedRole.id));
    const changedUsers = users.filter((user) => {
      const currentlyMember = currentMembers.some((member) => member.id === user.id);
      return currentlyMember !== memberSelection.includes(user.id);
    });
    if (!changedUsers.length) { showToast('No membership changes to save.'); return; }
    const hasNewMembers = changedUsers.some((user) => memberSelection.includes(user.id));
    const review = changedUsers.slice(0, 5).map((user) => {
      const currentRoles = (user.roleIds?.length ? user.roleIds : user.roleId ? [user.roleId] : []).map((id) => roles.find((role) => role.id === id)?.name).filter(Boolean).join(', ') || 'No roles';
      const nextIds = memberSelection.includes(user.id) ? [...(user.roleIds?.length ? user.roleIds : user.roleId ? [user.roleId] : []), managedRole.id] : (user.roleIds?.length ? user.roleIds : user.roleId ? [user.roleId] : []).filter((id) => id !== managedRole.id);
      const nextRoles = nextIds.map((id) => id === managedRole.id ? managedRole.name : roles.find((role) => role.id === id)?.name).filter(Boolean).join(', ') || 'No roles';
      return `${user.name}: ${currentRoles} → ${nextRoles}`;
    });
    setConfirmTitle('Review member changes');
    setConfirmText(`${hasNewMembers ? 'Adding members may grant this role’s permissions.' : 'Removing members will revoke permissions supplied by this role.'} Review current and proposed roles: ${review.join('; ')}${changedUsers.length > 5 ? `; and ${changedUsers.length - 5} more members` : ''}.`);
    setConfirm(() => async () => {
      setSaving(true);
      try {
        const updates = changedUsers.map((user) => {
          const previous = user.roleIds?.length ? user.roleIds : user.roleId ? [user.roleId] : [];
          const ids = memberSelection.includes(user.id) ? [...new Set([...previous, managedRole.id])] : previous.filter((id) => id !== managedRole.id);
          const roleNames = ids.map((id) => roles.find((role) => role.id === id)?.name).filter(Boolean);
          return { ...user, roleIds: ids, roleId: ids[0] || '', roleName: roleNames.join(', ') };
        });
        for (const user of updates) await saveToDb('users', user.id, user);
        setUsers((current) => current.map((user) => updates.find((changed) => changed.id === user.id) || user));
        showToast(`Members updated for ${managedRole.name}`);
      } catch (cause) { setError(cause instanceof Error ? cause.message : 'Could not update role members.'); }
      finally { setSaving(false); setConfirm(null); }
    });
  };
  const togglePermission = (key: PermissionKey) => setPermissions((current) => current.includes(key) ? current.filter((item) => item !== key) : [...current, key]);

  const saveRole = async (event: React.FormEvent) => {
    event.preventDefault(); setError('');
    const cleanName = name.trim();
    if (!cleanName) { setError('Enter a role name.'); return; }
    if (roles.some((role) => role.id !== editing?.id && role.name.trim().toLowerCase() === cleanName.toLowerCase())) { setError('A permission set with this name already exists.'); return; }
    const additions = permissions.filter((key) => !editing?.permissions.includes(key));
    const commit = async () => {
      setSaving(true);
      try {
        const next: UserRole = { id: editing?.id || `role-${Date.now()}`, name: cleanName, description: description.trim(), permissions, isSystem: editing?.isSystem ?? false, createdAt: editing?.createdAt || new Date().toISOString() };
        await saveToDb('roles', next.id, next);
        setRoles((current) => editing
          ? current.map((role) => role.id === next.id ? next : role)
          : [next, ...current]);
        const affected = users.filter((user) => (user.roleIds?.length ? user.roleIds : [user.roleId]).includes(next.id));
        for (const user of affected) {
          const roleNames = (user.roleIds?.length ? user.roleIds : [user.roleId]).map((id) => id === next.id ? next.name : roles.find((role) => role.id === id)?.name).filter(Boolean);
          const updated = { ...user, roleName: roleNames.join(', ') };
          await saveToDb('users', user.id, updated);
        }
        setUsers((current) => current.map((user) => affected.some((item) => item.id === user.id) ? { ...user, roleName: (user.roleIds?.length ? user.roleIds : [user.roleId]).map((id) => id === next.id ? next.name : roles.find((role) => role.id === id)?.name).filter(Boolean).join(', ') } : user));
        setEditing(null); setEditorOpen(false); showToast(`${editing ? 'Updated' : 'Created'} permission set: ${next.name}`);
      } catch (cause) { setError(cause instanceof Error ? cause.message : 'Could not save the permission set.'); }
      finally { setSaving(false); setConfirm(null); }
    };
    if (additions.length) {
      setConfirmTitle('Confirm access change');
      setConfirmText(`You are adding or broadening access for “${cleanName}”. New permissions: ${additions.map((key) => labels[key]).join(', ')}. Review the full selection before saving.`); setConfirm(() => commit); return;
    }
    await commit();
  };

  const chooseUser = (user: UserAccount) => { setSelectedUserId(user.id); setSelectedRoleIds(user.roleIds?.length ? [...user.roleIds] : user.roleId ? [user.roleId] : []); };
  const saveAssignment = async () => {
    if (!selectedUser) return;
    const oldPerms = new Set(roles.filter((role) => assignedIds.includes(role.id)).flatMap((role) => role.permissions));
    const newPerms = new Set(roles.filter((role) => selectedRoleIds.includes(role.id)).flatMap((role) => role.permissions));
    const additions = [...newPerms].filter((key) => !oldPerms.has(key));
    const commit = async () => {
      setSaving(true);
      try {
        const roleNames = selectedRoleIds.map((id) => roles.find((role) => role.id === id)?.name).filter((item): item is string => Boolean(item));
        const updated: UserAccount = { ...selectedUser, roleIds: selectedRoleIds, roleId: selectedRoleIds[0] || '', roleName: roleNames.join(', ') };
        await saveToDb('users', selectedUser.id, updated); setUsers((current) => current.map((user) => user.id === updated.id ? updated : user));
        showToast(`Access updated for ${selectedUser.name}`);
      } catch (cause) { setError(cause instanceof Error ? cause.message : 'Could not update user access.'); }
      finally { setSaving(false); setConfirm(null); }
    };
    setError('');
    if (additions.length || newPerms.size > oldPerms.size) {
      const currentNames = assignedIds.map((id) => roles.find((role) => role.id === id)?.name).filter(Boolean).join(', ') || 'No roles';
      const nextNames = selectedRoleIds.map((id) => roles.find((role) => role.id === id)?.name).filter(Boolean).join(', ') || 'No roles';
      setConfirmTitle('Confirm access change');
      setConfirmText(`This change broadens access for ${selectedUser.name}. Current roles: ${currentNames}. New roles: ${nextNames}. Added permissions: ${additions.map((key) => labels[key]).join(', ') || 'broader combined access'}.`); setConfirm(() => commit); return;
    }
    await commit();
  };

  const tabButton = (id: ViewTab, label: string) => <button key={id} type="button" onClick={() => { setTab(id); if (id === 'audit') { setSelectedAudit(null); void refreshAudit(); } else { setSelectedAudit(null); } }} aria-current={tab === id ? 'page' : undefined} className={`border-b-2 px-4 py-3 text-sm transition-colors ${focusClass} ${tab === id ? 'border-teal-700 font-semibold text-teal-700' : 'border-transparent text-teal-700 hover:text-teal-800'}`}>{label}</button>;

  return <section className="space-y-6" aria-label="Roles and permissions management">
    <div className="flex flex-wrap items-end justify-between gap-4">
      <div><h2 className="text-xl font-semibold text-apple-dark">Roles &amp; Permissions</h2><p className="mt-1 text-sm text-slate-500">Manage permission sets and user access.</p></div>
    </div>
    <nav className="flex gap-2 overflow-x-auto border-b border-slate-200" aria-label="Role management views">{tabButton('permission-sets', 'Permission Sets')}{tabButton('assignments', 'User Assignments')}{tabButton('audit', 'Audit Trail')}</nav>

    {tab === 'permission-sets' && editorOpen ? <form onSubmit={saveRole} className="space-y-6" aria-labelledby="role-editor-title">
      <div className="flex flex-wrap items-center justify-between gap-4"><div><div className="mb-2 flex items-center gap-2 text-xs text-slate-500"><button type="button" onClick={() => { setEditing(null); setName(''); setDescription(''); setPermissions([]); setEditorOpen(false); }} className={`hover:text-teal-700 ${focusClass}`}>Roles &amp; Permissions</button><ChevronRight size={14} /><span className="text-slate-800">{editing?.name || 'New Permission Set'}</span></div><h3 id="role-editor-title" className="text-2xl font-semibold text-apple-dark">{editing ? 'Edit Permission Set' : 'Create New Role'}</h3><p className="mt-1 text-sm text-slate-500">Set a clear role name, then grant only the access it needs.</p></div><div className="flex gap-2"><button type="button" onClick={() => { setEditing(null); setName(''); setDescription(''); setPermissions([]); setError(''); setEditorOpen(false); }} className={`apple-button-secondary ${focusClass}`}>Cancel</button><button disabled={saving} className={`apple-button-primary ${focusClass}`}>{saving ? 'Saving…' : 'Save Changes'}</button></div></div>
      {error && <p role="alert" className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">{error}</p>}
      <div className="grid gap-6 xl:grid-cols-[minmax(260px,0.8fr)_minmax(0,1.6fr)]">
        <div className="apple-card h-fit space-y-5 p-5"><div><label htmlFor="role-name" className="mb-2 block text-sm font-semibold text-apple-dark">Role Name <span aria-hidden="true" className="text-rose-600">*</span></label><input id="role-name" required value={name} onChange={(event) => { setName(event.target.value); setError(''); }} maxLength={80} placeholder="e.g. Claims Reviewer" className={`w-full rounded-xl border border-slate-300 px-3 py-2.5 text-sm ${focusClass}`} /></div><div><label htmlFor="role-description" className="mb-2 block text-sm font-semibold text-apple-dark">Description <span className="font-normal text-slate-400">(optional)</span></label><textarea id="role-description" value={description} onChange={(event) => setDescription(event.target.value)} rows={4} maxLength={300} placeholder="Describe the responsibilities for this permission set" className={`w-full resize-y rounded-xl border border-slate-300 px-3 py-2.5 text-sm ${focusClass}`} /></div><div className="rounded-xl bg-slate-50 p-4"><div className="flex items-center justify-between"><span className="text-sm font-semibold text-slate-700">Selected permissions</span><span className="rounded-full bg-white px-2.5 py-1 text-xs font-semibold text-slate-700">{permissions.length}</span></div><button type="button" onClick={() => setExpandedReview((value) => !value)} aria-expanded={expandedReview} className={`mt-3 text-sm font-medium text-teal-700 ${focusClass}`}>{expandedReview ? 'Hide selection review' : 'Review full selection'}</button>{expandedReview && <ul className="mt-3 space-y-1.5 text-xs text-slate-600">{selectedPermissionLabels.length ? selectedPermissionLabels.map((label, i) => <li key={`${permissions[i]}-${i}`} className="flex gap-2"><Check size={14} className="shrink-0 text-emerald-600" />{label}</li>) : <li>No permissions selected. This role will have no module access.</li>}</ul>}</div></div>
        <div className="space-y-4">
          <div className="apple-card p-5">
            <h4 className="font-semibold text-apple-dark">Permissions</h4>
            <p className="mt-1 text-sm text-slate-500">Choose the smallest set of actions needed for this role.</p>
          </div>
          {permissionGroups.map((group) => {
            const groupKeys = group.keys;
            const allOn = groupKeys.every((key) => permissions.includes(key));
            return (
              <fieldset key={group.name} className="apple-card p-5">
                <legend className="sr-only">{group.name}</legend>
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <h4 className="font-semibold text-slate-800">{group.name}</h4>
                    <p className="mt-1 text-xs text-slate-500">{group.description}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setPermissions((current) => allOn
                      ? current.filter((key) => !groupKeys.includes(key))
                      : [...new Set([...current, ...groupKeys])])}
                    className={`rounded-lg border border-teal-200 px-3 py-1.5 text-xs font-medium text-teal-700 hover:bg-teal-50 hover:text-teal-800 ${focusClass}`}
                  >
                    {allOn ? 'Clear Group' : 'Grant All Permissions'}
                  </button>
                </div>
                <div className="mt-4 flex flex-wrap gap-2">
                  {groupKeys.map((key) => {
                    const selected = permissions.includes(key);
                    return (
                      <button
                        type="button"
                        key={key}
                        aria-pressed={selected}
                        onClick={() => togglePermission(key)}
                        className={`inline-flex items-center rounded-full border px-3 py-2 text-xs transition-colors ${focusClass} ${selected ? 'border-teal-700 bg-teal-700 text-white' : 'border-teal-200 bg-teal-50 text-teal-700 hover:bg-teal-100 hover:text-teal-800'}`}
                      >
                        {labels[key]}
                      </button>
                    );
                  })}
                </div>
              </fieldset>
            );
          })}
        </div>
      </div>
    </form> : tab === 'permission-sets' ? <div className="space-y-4">
      <div className="flex w-full items-center justify-between gap-4">
  <SearchFilterCard
    value={roleSearch}
    onChange={setRoleSearch}
    ariaLabel="Search roles"
    placeholder="Search role name or description"
    variant="bare"
    className="w-full max-w-[70%] flex-none"
  >
    <select
      aria-label="Filter roles"
      value={roleTypeFilter}
      onChange={(event) =>
        setRoleTypeFilter(event.target.value as typeof roleTypeFilter)
      }
      className={`h-[42px] rounded-xl border border-slate-200 bg-white px-3 text-sm text-slate-700 ${focusClass}`}
    >
      <option value="all">All roles</option>
      <option value="system">System roles</option>
      <option value="custom">Custom roles</option>
    </select>
  </SearchFilterCard>

  
    {tab === 'permission-sets' && (
  <button
    type="button"
    onClick={() => openEditor()}
    className={`${SETTINGS_ACTION_BUTTON_CLASS} shrink-0`}
  >
    <Plus className="w-5 h-5" />
    <span>Create New Role</span>
  </button>

  )}
</div>
      {error && <p role="alert" className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">{error}</p>}
      <div className="apple-card overflow-x-auto">
        <Table aria-label="Roles and permissions" className="w-full min-w-[760px] text-left text-sm">
          <TableHead className="border-b border-slate-200 bg-slate-50 text-xs uppercase tracking-wide text-slate-500"><TableRow><TableHeader scope="col" className="px-5 py-3">Role Name</TableHeader><TableHeader scope="col" className="px-5 py-3">Members</TableHeader><TableHeader scope="col" className="px-5 py-3">Description</TableHeader><TableHeader scope="col" className="px-5 py-3 text-right">Actions</TableHeader></TableRow></TableHead>
          <TableBody className="divide-y divide-slate-100">
            {visibleRoles.map((role) => <TableRow key={role.id} className="align-top hover:bg-slate-50/70">
              <TableHeader scope="row" className="px-5 py-4 font-semibold text-slate-800"><span className="inline-flex items-center gap-2"><KeyRound size={16} className="text-apple-blue" />{role.name}</span></TableHeader>
              <TableCell className="whitespace-nowrap px-5 py-4 text-slate-600">{users.filter((user) => (user.roleIds?.length ? user.roleIds : user.roleId ? [user.roleId] : []).includes(role.id)).length}</TableCell>
              <TableCell className="max-w-[420px] px-5 py-4 text-slate-600">{role.description || <span className="text-slate-400">No description</span>}<span className="mt-1 block text-xs text-slate-400">{role.permissions.length} permissions</span></TableCell>
              <TableCell className="px-5 py-4"><div className="flex flex-wrap justify-end gap-2"><button aria-label={`Manage members for ${role.name}`} onClick={() => openMemberManager(role)} className={`rounded-lg border border-teal-200 px-3 py-1.5 text-xs font-medium text-teal-700 hover:bg-teal-50 ${focusClass}`}>Manage Members</button><button aria-label={`Edit ${role.name}`} onClick={() => openEditor(role)} className={`rounded-lg border border-teal-300 px-3 py-1.5 text-xs font-medium text-teal-700 hover:bg-teal-50 ${focusClass}`}><span className="inline-flex items-center gap-1"><Edit2 size={13} />Edit</span></button><button aria-label={`Delete ${role.name}`} onClick={() => deleteRole(role)} className={`rounded-lg border border-teal-300 px-3 py-1.5 text-xs font-medium text-teal-700 hover:bg-teal-50 ${focusClass}`}><span className="inline-flex items-center gap-1"><Trash2 size={13} />Delete</span></button></div></TableCell>
            </TableRow>)}
            {!visibleRoles.length && <TableRow><TableCell colSpan={4} className="px-5 py-12 text-center text-sm text-slate-500">No roles match your search or filter.</TableCell></TableRow>}
          </TableBody>
        </Table>
      </div>
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between"><p className="text-sm text-slate-500">{filteredRoles.length ? `Showing ${(rolePage - 1) * pageSize + 1}–${Math.min(rolePage * pageSize, filteredRoles.length)} of ${filteredRoles.length} roles` : '0 roles'}</p><div className="flex items-center gap-2" aria-label="Role table pagination"><button disabled={rolePage <= 1} onClick={() => setRolePage((page) => Math.max(1, page - 1))} className={`rounded-lg border border-teal-200 px-3 py-2 text-sm text-teal-700 hover:bg-teal-50 disabled:cursor-not-allowed disabled:opacity-40 ${focusClass}`}>Previous</button><span className="px-2 text-sm text-slate-600" aria-live="polite">Page {rolePage} of {totalRolePages}</span><button disabled={rolePage >= totalRolePages} onClick={() => setRolePage((page) => Math.min(totalRolePages, page + 1))} className={`rounded-lg border border-teal-200 px-3 py-2 text-sm text-teal-700 hover:bg-teal-50 disabled:cursor-not-allowed disabled:opacity-40 ${focusClass}`}>Next</button></div></div>
    </div> : null}

    {tab === 'assignments' && managedRole && <section className="apple-card space-y-4 p-5" aria-labelledby="member-manager-title">
      <div><button onClick={() => setManagedRoleId(null)} className={`mb-2 text-sm font-medium text-teal-700 ${focusClass}`}>← All user assignments</button><h3 id="member-manager-title" className="text-xl font-semibold text-apple-dark">Manage members · {managedRole.name}</h3><p className="mt-1 text-sm text-slate-500">Select members to add or remove. Their other permission sets will stay assigned.</p></div>
      <SearchFilterCard value={userSearch} onChange={setUserSearch} ariaLabel="Search members" placeholder="Search by name, email, or role" variant="bare" className="w-full max-w-[60%]">
        <select aria-label="Filter members by status" value={userStatusFilter} onChange={(event) => setUserStatusFilter(event.target.value as typeof userStatusFilter)} className={`h-[42px] rounded-xl border border-slate-200 bg-white px-3 text-sm ${focusClass}`}><option value="all">All user statuses</option><option value="Active">Active</option><option value="Pending Invite">Pending invite</option><option value="Suspended">Suspended</option></select>
        <button disabled={saving} onClick={saveManagedMembers} className={`apple-button-primary !h-11 whitespace-nowrap ${focusClass}`}>{saving ? 'Saving…' : 'Review & Save Members'}</button>
      </SearchFilterCard>
      <div className="overflow-hidden rounded-xl border border-slate-200"><div className="flex items-center justify-between bg-slate-50 px-4 py-3 text-xs font-semibold uppercase tracking-wide text-slate-500"><span>Team member and current roles</span><span>{memberSelection.length} selected</span></div><div className="max-h-[460px] divide-y divide-slate-100 overflow-y-auto">{filteredUsers.map((user) => { const currentIds = user.roleIds?.length ? user.roleIds : user.roleId ? [user.roleId] : []; const currentNames = currentIds.map((id) => roles.find((role) => role.id === id)?.name).filter(Boolean).join(', ') || 'No roles'; return <label key={user.id} className="flex cursor-pointer items-start gap-3 px-4 py-3 hover:bg-slate-50"><input type="checkbox" checked={memberSelection.includes(user.id)} onChange={(event) => setMemberSelection((current) => event.target.checked ? [...new Set([...current, user.id])] : current.filter((id) => id !== user.id))} className="mt-1 accent-teal-700" /><span className="min-w-0 flex-1"><span className="block text-sm font-medium text-slate-800">{user.name}</span><span className="block truncate text-xs text-slate-500">{user.email} · {user.status}</span><span className="mt-1 block text-xs text-slate-600">Current roles: {currentNames}</span></span><span className={`shrink-0 rounded-full px-2 py-1 text-[10px] font-semibold ${currentIds.includes(managedRole.id) ? 'bg-teal-50 text-teal-700' : 'bg-teal-50 text-teal-700'}`}>{currentIds.includes(managedRole.id) ? 'Member' : 'Not assigned'}</span></label>; })}{!filteredUsers.length && <p className="p-8 text-center text-sm text-slate-500">No users match your search or filter.</p>}</div></div>
      {error && <p role="alert" className="text-sm text-rose-700">{error}</p>}
    </section>}
    {tab === 'assignments' && !managedRole && <div className="grid gap-5 lg:grid-cols-[minmax(260px,0.8fr)_minmax(0,1.5fr)]">
      <div className="apple-card p-4">
        <SearchFilterCard value={userSearch} onChange={setUserSearch} ariaLabel="Search users" placeholder="Search users" variant="bare" className="w-full" />
        <label htmlFor="user-status-filter" className="sr-only">Filter users by status</label>
        <select id="user-status-filter" value={userStatusFilter} onChange={(event) => setUserStatusFilter(event.target.value as typeof userStatusFilter)} className={`mt-2 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm ${focusClass}`}>
          <option value="all">All user statuses</option>
          <option value="Active">Active</option>
          <option value="Pending Invite">Pending invite</option>
          <option value="Suspended">Suspended</option>
          </select>
          <ul className="mt-3 max-h-[480px] divide-y divide-slate-100 overflow-y-auto">{filteredUsers.map((user) => <li key={user.id}>
            <button onClick={() => { chooseUser(user); setError(''); }} className={`w-full rounded-lg p-3 text-left text-teal-800 hover:bg-teal-50 ${focusClass} ${selectedUserId === user.id ? 'bg-teal-50' : ''}`}>
              <span className="block text-sm font-medium text-slate-800">{user.name}</span>
              <span className="block truncate text-xs text-slate-500">{user.email}</span>
              <span className="mt-1 block text-xs text-slate-500">{user.roleName || 'No roles assigned'}</span>
              </button>
              </li>)}{!filteredUsers.length && <li className="p-4 text-sm text-slate-500">No users found.</li>}</ul>
              </div>
              <div className="apple-card p-5">{selectedUser ? <>
              <div className="flex flex-wrap items-center justify-between gap-3"><div>
              <h3 className="text-lg font-semibold text-apple-dark">Assign permission sets</h3>
              <p className="mt-1 text-sm text-slate-500">{selectedUser.name} · {selectedUser.email}</p></div>
              <button onClick={saveAssignment} disabled={saving} className={`apple-button-primary ${focusClass}`}>{saving ? 'Saving…' : 'Review & Save'}</button></div>
              <div className="mt-4 rounded-xl bg-slate-50 p-4"><p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Current access</p>
              <p className="mt-1 text-sm text-slate-700">{assignedIds.map((id) => roles.find((role) => role.id === id)?.name).filter(Boolean).join(', ') || 'No permission sets assigned'}</p></div>
              <div className="mt-4 space-y-2">{roles.map((role) => <label key={role.id} className={`flex cursor-pointer items-start gap-3 rounded-xl border p-3 hover:bg-slate-50 ${selectedRoleIds.includes(role.id) ? 'border-apple-blue bg-blue-50/50' : 'border-slate-200'}`}>
              <input type="checkbox" checked={selectedRoleIds.includes(role.id)} onChange={(event) => setSelectedRoleIds((current) => event.target.checked ? [...current, role.id] : current.filter((id) => id !== role.id))} className="mt-0.5 accent-blue-700" />
              <span className="min-w-0 flex-1"><span className="block text-sm font-medium text-slate-800">{role.name}</span>
              <span className="mt-0.5 block text-xs text-slate-500">{role.permissions.length} permissions · {role.description || 'No description'}</span>{role.permissions.some((permission) => sensitive.has(permission)) && <span className="mt-1 inline-flex items-center gap-1 text-xs font-medium text-amber-800"></span>}</span></label>)}</div>{error && <p role="alert" className="mt-3 text-sm text-rose-700">{error}</p>}
              <p className="mt-4 text-xs text-slate-500">Review the current roles above before saving. Access changes that add permissions require confirmation.</p></> : <div className="py-16 text-center">
              <Users className="mx-auto text-slate-300" size={32} />
              <p className="mt-3 text-sm text-slate-500">Select a user to review or change their roles.</p>
              </div>}
              </div>
              </div>}

    {tab === 'audit' && <div className="space-y-4">
      <div className="flex w-full items-center justify-between gap-4">
  <SearchFilterCard
    value={auditSearch}
    onChange={setAuditSearch}
    ariaLabel="Search system audit trail"
    placeholder="Search by user, module, resource, or action"
    variant="bare"
    className="w-full max-w-[50%]"
  />

  <button
    onClick={() => void refreshAudit()}
    disabled={auditLoading}
    className={`apple-button-primary !h-11 whitespace-nowrap rounded-xl ${focusClass}`}
  >
    {auditLoading ? 'Refreshing…' : 'Refresh'}
  </button>
</div>
      {auditError && <p role="alert" className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">{auditError}</p>}
      <div className="apple-card overflow-x-auto">
        <Table aria-label="System audit trail" className="w-full min-w-[980px] text-left text-sm">
          <TableHead className="border-b border-slate-200 bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
            <TableRow>
              <TableHeader scope="col" className="px-4 py-3">ID</TableHeader>
              <TableHeader scope="col" className="px-4 py-3">Timestamp</TableHeader>
              <TableHeader scope="col" className="px-4 py-3">User</TableHeader>
              <TableHeader scope="col" className="px-4 py-3">Module</TableHeader>
              <TableHeader scope="col" className="px-4 py-3">Resource ID</TableHeader>
              <TableHeader scope="col" className="px-4 py-3">Action</TableHeader>
              <TableHeader scope="col" className="px-4 py-3">Status</TableHeader>
            </TableRow>
          </TableHead>
          <TableBody className="divide-y divide-slate-100">
            {filteredAudit.map((entry) => (
              <TableRow key={entry.id} className="hover:bg-slate-50">
                <TableCell className="whitespace-nowrap px-4 py-3">
                  <button
                    onClick={() => setSelectedAudit(entry)}
                    className={`font-mono text-xs font-medium text-teal-700 underline-offset-2 hover:underline ${focusClass}`}
                    aria-label={`Open log details for ${entry.id}`}
                  >
                    {entry.id}
                  </button>
                </TableCell>
                <TableCell className="whitespace-nowrap px-4 py-3 text-slate-600">{entry.timestamp ? new Date(entry.timestamp).toLocaleString() : '—'}</TableCell>
                <TableCell className="px-4 py-3 text-slate-700">{entry.user}</TableCell>
                <TableCell className="px-4 py-3 text-slate-700">{entry.module}</TableCell>
                <TableCell className="px-4 py-3 font-mono text-xs text-slate-600">{entry.resourceId}</TableCell>
                <TableCell className="px-4 py-3 font-medium text-slate-800">{entry.action}</TableCell>
                <TableCell className="px-4 py-3">
                  <span className={`rounded-full px-2 py-1 text-xs font-medium ${entry.status.toLowerCase() === 'success' ? 'bg-emerald-50 text-emerald-700' : 'bg-rose-50 text-rose-700'}`}>
                    {entry.status}
                  </span>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
        {auditLoading && <p role="status" className="p-8 text-center text-sm text-slate-500">Loading system activity…</p>}
        {!auditLoading && !auditError && !audit.length && (
          <div className="p-10 text-center">
            <ClipboardList className="mx-auto text-slate-300" size={30} />
            <p className="mt-3 text-sm text-slate-500">No system activity has been recorded yet.</p>
          </div>
        )}
        {!auditLoading && !auditError && audit.length > 0 && !filteredAudit.length && (
          <p className="p-8 text-center text-sm text-slate-500">No audit entries match your search.</p>
        )}
      </div>
      <p className="text-xs text-slate-500">System activity is recorded for changes made through InsurePhelo’s authenticated application APIs.</p>
      {<AnimatePresence>{selectedAudit && (
        <motion.div initial={{ opacity: 0, y: 14, scale: 0.99 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: 14, scale: 0.99 }} transition={{ duration: 0.4, ease: [0.22, 1, 0.36, 1] }} className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-950/60 p-4">
          <section ref={auditDialogRef} role="dialog" aria-modal="true" aria-labelledby="log-details-title" className="w-full max-w-2xl rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl">
            <div className="flex items-start justify-between gap-4 border-b border-slate-100 pb-4">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-apple-blue">System activity</p>
                <h3 id="log-details-title" className="mt-1 text-xl font-semibold text-apple-dark">Log Details</h3>
              </div>
              <button onClick={() => setSelectedAudit(null)} aria-label="Close log details" className={`rounded-lg p-2 text-teal-700 hover:bg-teal-50 hover:text-teal-800 ${focusClass}`}><X size={18} /></button>
            </div>
            <dl className="mt-5 grid gap-x-6 gap-y-4 sm:grid-cols-2">
              {([
                ['ID', selectedAudit.id],
                ['Timestamp', selectedAudit.timestamp ? new Date(selectedAudit.timestamp).toLocaleString() : '—'],
                ['User', selectedAudit.user],
                ['Module', selectedAudit.module],
                ['Resource ID', selectedAudit.resourceId],
                ['Action', selectedAudit.action],
                ['Status', selectedAudit.status],
              ] as const).map(([label, value]) => (
                <div key={label} className="min-w-0">
                  <dt className="text-xs font-semibold uppercase tracking-wide text-slate-500">{label}</dt>
                  <dd className="mt-1 break-words text-sm text-slate-800">{value || '—'}</dd>
                </div>
              ))}
            </dl>
            <div className="mt-6 flex justify-end">
              <button onClick={() => setSelectedAudit(null)} className={`apple-button-secondary ${focusClass}`}>Close</button>
            </div>
          </section>
        </motion.div>
      )}</AnimatePresence>}
    </div>}

    {<AnimatePresence>{confirm && <motion.div initial={{ opacity: 0, y: 14, scale: 0.99 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: 14, scale: 0.99 }} transition={{ duration: 0.4, ease: [0.22, 1, 0.36, 1] }} className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-950/50 p-4" onMouseDown={(event) => { if (event.target === event.currentTarget) setConfirm(null); }}><section ref={confirmDialogRef} role="alertdialog" aria-modal="true" aria-labelledby="access-confirm-title" className="relative w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl"><div className="flex items-start gap-3"><span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-amber-100 text-amber-800"><AlertTriangle size={20} /></span><div><h3 id="access-confirm-title" className="text-lg font-semibold text-slate-900">{confirmTitle}</h3><p className="mt-2 text-sm leading-6 text-slate-600">{confirmText}</p></div></div><div className="mt-6 flex justify-end gap-2"><button onClick={() => setConfirm(null)} className={`apple-button-secondary ${focusClass}`}>Go back</button><button disabled={saving} onClick={() => void confirm()} className={`apple-button-primary ${focusClass}`}>{saving ? 'Saving…' : confirmTitle === 'Confirm role deletion' ? 'Delete Role' : 'Confirm & Save'}</button></div>    <button type="button" aria-label="Close confirmation" onClick={() => setConfirm(null)} className={`absolute right-4 top-4 rounded p-1 text-teal-700 hover:bg-teal-50 ${focusClass}`}><X size={16} /></button></section></motion.div>}</AnimatePresence>}
  </section>;
};
