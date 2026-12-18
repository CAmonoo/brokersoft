import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Bell, CheckCircle2, RefreshCw } from 'lucide-react';
import { auth } from '../supabase';
import { getDatabaseRecords, saveToDb } from '../database';
import { apiUrl } from '../apiUrl';

type ReminderItem = {
  id: string;
  category: string;
  title: string;
  actionUrl: string;
  createdAt: string;
  read: boolean;
  sourceData?: Record<string, unknown>;
};

interface RemindersHeaderMenuProps {
  onOpenReminder: (actionUrl: string) => void;
}

async function readJson<T>(response: Response): Promise<T> {
  const type = response.headers.get('content-type') || '';
  if (!type.toLowerCase().includes('application/json')) throw new Error('The reminders API did not return JSON.');
  return response.json() as Promise<T>;
}

function normalizeRecords(records: unknown[]): ReminderItem[] {
  return records.flatMap((record) => {
    if (!record || typeof record !== 'object') return [];
    const data = record as Record<string, unknown>;
    if (['Sent', 'Delivered', 'Action Taken'].includes(String(data.status || ''))) return [];
    const id = typeof data.id === 'string' ? data.id : '';
    if (!id) return [];
    return [{
      id,
      category: typeof data.category === 'string' ? data.category : 'Renewal',
      title: typeof data.title === 'string' ? data.title : `${String(data.clientName || 'Client')} renewal reminder`,
      actionUrl: typeof data.actionUrl === 'string' ? data.actionUrl : '/reminders',
      createdAt: String(data.createdAt || data.scheduledDate || ''),
      read: data.read === true,
      sourceData: data,
    }];
  });
}

export const RemindersHeaderMenu: React.FC<RemindersHeaderMenuProps> = ({ onOpenReminder }) => {
  const [open, setOpen] = useState(false);
  const [items, setItems] = useState<ReminderItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [reviewingId, setReviewingId] = useState<string | null>(null);
  const wrapperRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const inFlightRef = useRef(false);
  const unreadCount = items.filter((item) => !item.read).length;
  const sortedItems = useMemo(() => [...items].sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt)), [items]);

  const loadReminders = useCallback(async (signal?: AbortSignal) => {
    if (inFlightRef.current) return;
    inFlightRef.current = true;
    try {
      const user = auth.currentUser;
      if (!user) throw new Error('Sign in to view reminders.');
      const token = await user.getIdToken();
      try {
        const response = await fetch(apiUrl('/api/support/reminders'), { headers: { Authorization: `Bearer ${token}` }, signal });
        const payload = await readJson<{ reminders?: ReminderItem[]; error?: string }>(response);
        if (!response.ok) throw new Error(payload.error || 'Unable to load reminders.');
        setItems(Array.isArray(payload.reminders) ? payload.reminders : []);
      } catch (cause) {
        if (signal?.aborted) return;
        const records = await getDatabaseRecords();
        const raw = records.reminders;
        if (!Array.isArray(raw)) throw cause;
        setItems(normalizeRecords(raw));
      }
      setError('');
    } catch (cause) {
      if (cause instanceof DOMException && cause.name === 'AbortError') return;
      setError(cause instanceof Error ? cause.message : 'Unable to load reminders.');
    } finally {
      inFlightRef.current = false;
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    void loadReminders(controller.signal);
    const timer = window.setInterval(() => void loadReminders(), 60_000);
    return () => { window.clearInterval(timer); controller.abort(); };
  }, [loadReminders]);

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (event: PointerEvent) => {
      if (!wrapperRef.current?.contains(event.target as Node)) setOpen(false);
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') { setOpen(false); triggerRef.current?.focus(); }
    };
    document.addEventListener('pointerdown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('pointerdown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [open]);

  const reviewReminder = async (item: ReminderItem) => {
    if (reviewingId) return;
    setReviewingId(item.id);
    setItems((current) => current.map((candidate) => candidate.id === item.id ? { ...candidate, read: true } : candidate));
    setError('');
    try {
      const user = auth.currentUser;
      if (!user) throw new Error('Sign in to review reminders.');
      const token = await user.getIdToken();
      const response = await fetch(apiUrl(`/api/support/reminders/${encodeURIComponent(item.id)}/read`), { method: 'PATCH', headers: { Authorization: `Bearer ${token}` } });
      try {
        const payload = await readJson<{ error?: string }>(response);
        if (!response.ok) throw new Error(payload.error || 'Unable to update reminder.');
      } catch (cause) {
        if (!item.sourceData) throw cause;
        await saveToDb('reminders', item.id, { ...item.sourceData, read: true });
      }
      setOpen(false);
      onOpenReminder(item.actionUrl);
    } catch (cause) {
      setItems((current) => current.map((candidate) => candidate.id === item.id ? { ...candidate, read: item.read } : candidate));
      setError(cause instanceof Error ? cause.message : 'Unable to update reminder.');
    } finally {
      setReviewingId(null);
    }
  };

  return <div ref={wrapperRef} className="relative shrink-0">
    <button ref={triggerRef} type="button" aria-label={unreadCount ? `Reminders, ${unreadCount} unread` : 'Reminders'} aria-expanded={open} aria-haspopup="dialog" onClick={() => { setOpen((value) => !value); void loadReminders(); }} className="relative flex h-9 w-9 items-center justify-center rounded-full border border-black/[0.05] bg-black/[0.04] text-slate-600 transition hover:bg-black/[0.08] hover:text-teal-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-700 focus-visible:ring-offset-2 sm:h-10 sm:w-10">
      <Bell aria-hidden="true" className="h-4 w-4 sm:h-[18px] sm:w-[18px]" />
      {unreadCount > 0 && <span aria-label={`${unreadCount} unread reminders`} className="absolute -right-1 -top-1 flex h-5 min-w-5 items-center justify-center rounded-full border-2 border-white bg-orange-500 px-1 text-micro font-semibold text-white">{unreadCount > 99 ? '99+' : unreadCount}</span>}
    </button>
    {open && <section role="dialog" aria-label="Reminders" className="absolute right-0 top-full z-[70] mt-3 flex max-h-[min(70vh,34rem)] w-[min(24rem,calc(100vw-1rem))] flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xl shadow-slate-900/15">
      <header className="flex items-center justify-between gap-3 border-b border-slate-100 px-4 py-3.5">
        <div><h2 className="text-sm font-semibold text-slate-900">Reminders</h2><p className="mt-0.5 text-xs text-slate-500">{unreadCount} unread</p></div>
        <button type="button" aria-label="Refresh reminders" disabled={loading} onClick={() => void loadReminders()} className="rounded-lg p-2 text-slate-500 hover:bg-slate-100 hover:text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-700 disabled:opacity-50"><RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} /></button>
      </header>
      <div className="min-h-0 flex-1 overflow-y-auto">
        {loading ? <p role="status" className="p-8 text-center text-sm text-slate-500">Loading reminders…</p>
          : error ? <div className="m-4 rounded-xl border border-rose-200 bg-rose-50 p-3 text-sm text-rose-800"><p>{error}</p><button type="button" onClick={() => void loadReminders()} className="mt-2 font-semibold underline">Try again</button></div>
            : sortedItems.length === 0 ? <div className="flex min-h-40 flex-col items-center justify-center px-5 text-center"><span className="mb-3 rounded-full bg-slate-100 p-3 text-slate-500"><CheckCircle2 className="h-5 w-5" /></span><p className="text-sm font-semibold text-slate-800">No pending reminders</p></div>
              : <ul className="divide-y divide-slate-100">{sortedItems.map((item) => <li key={item.id} className="flex items-start gap-3 px-4 py-4 transition-colors hover:bg-slate-50"><span className={`mt-1 h-2 w-2 shrink-0 rounded-full ${item.read ? 'bg-transparent' : 'bg-orange-500'}`} /><div className="min-w-0 flex-1"><p className="text-[10px] font-semibold uppercase tracking-wide text-slate-500">{item.category}</p><p className="mt-1 break-words text-sm font-medium text-slate-900">{item.title}</p></div><button type="button" disabled={reviewingId === item.id} onClick={() => void reviewReminder(item)} className="shrink-0 rounded-lg border border-teal-700 px-3 py-1.5 text-xs font-semibold text-teal-700 transition hover:bg-teal-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-700 disabled:opacity-50">{reviewingId === item.id ? 'Opening…' : 'Review'}</button></li>)}</ul>}
      </div>
    </section>}
  </div>;
};
