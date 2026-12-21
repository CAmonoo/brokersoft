import React, { useEffect, useRef, useState } from 'react';
import { CheckCircle2, Headset, MessageCircle, Send, Star, X } from 'lucide-react';
import { auth } from '../supabase';
import { apiUrl } from '../apiUrl';

interface SupportWidgetProps { accentColor: string }
type SupportTab = 'chat' | 'feedback';

export const SupportWidget: React.FC<SupportWidgetProps> = ({ accentColor }) => {
  const [open, setOpen] = useState(false);
  const [activeTab, setActiveTab] = useState<SupportTab>('chat');
  const [rating, setRating] = useState(0);
  const [comment, setComment] = useState('');
  const [error, setError] = useState('');
  const [success, setSuccess] = useState(false);
  const [sending, setSending] = useState(false);
  const [retreating, setRetreating] = useState(false);
  const widgetRef = useRef<HTMLDivElement>(null);
  const fabRef = useRef<HTMLButtonElement>(null);
  const panelRef = useRef<HTMLElement>(null);

  useEffect(() => {
    const getModalCount = () => Array.from(document.querySelectorAll<HTMLElement>('.fixed.inset-0'))
      .filter((element) => !widgetRef.current?.contains(element)).length;
    let modalCount = getModalCount();
    let retreatTimer = 0;
    const observer = new MutationObserver(() => {
      const currentModalCount = getModalCount();
      if (currentModalCount > modalCount) {
        setRetreating(true);
        setOpen(false);
        window.clearTimeout(retreatTimer);
        retreatTimer = window.setTimeout(() => setRetreating(false), 700);
      }
      modalCount = currentModalCount;
    });
    observer.observe(document.body, { childList: true, subtree: true });

    return () => {
      observer.disconnect();
      window.clearTimeout(retreatTimer);
    };
  }, []);

  useEffect(() => {
    if (!open) return;
    const frame = window.requestAnimationFrame(() => panelRef.current?.querySelector<HTMLButtonElement>('button:not(:disabled)')?.focus());
    const onPointerDown = (event: PointerEvent) => {
      const target = event.target as Node;
      if (!panelRef.current?.contains(target) && !fabRef.current?.contains(target)) closePanel();
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') { event.preventDefault(); closePanel(); return; }
      if (event.key !== 'Tab' || !panelRef.current) return;
      const focusable = Array.from(panelRef.current.querySelectorAll<HTMLElement>('button:not(:disabled), textarea:not(:disabled)'));
      if (!focusable.length) return;
      if (event.shiftKey && document.activeElement === focusable[0]) { event.preventDefault(); focusable[focusable.length - 1].focus(); }
      else if (!event.shiftKey && document.activeElement === focusable[focusable.length - 1]) { event.preventDefault(); focusable[0].focus(); }
    };
    document.addEventListener('pointerdown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      window.cancelAnimationFrame(frame);
      document.removeEventListener('pointerdown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [open]);

  function closePanel() {
    setOpen(false);
    window.requestAnimationFrame(() => fabRef.current?.focus());
  }

  const submitFeedback = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!rating || !comment.trim() || sending) return;
    setSending(true);
    setError('');
    try {
      const user = auth.currentUser;
      if (!user) throw new Error('Sign in to send feedback.');
      const token = await user.getIdToken();
      const response = await fetch(apiUrl('/api/support/feedback'), {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ rating, comment: comment.trim() }),
      });
      const payload = await response.json();
      if (!response.ok) throw new Error(payload.error || 'Unable to submit feedback.');
      setSuccess(true);
      setComment('');
      setRating(0);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Unable to submit feedback.');
    } finally {
      setSending(false);
    }
  };

  return <div ref={widgetRef} className={`support-widget ${retreating ? 'is-retreating' : ''}`} style={{ '--support-accent': accentColor } as React.CSSProperties}>
    {open && <section ref={panelRef} role="dialog" aria-modal="true" aria-labelledby="support-panel-title" className="support-panel">
      <header className="flex shrink-0 items-center justify-between gap-3 border-b border-slate-200 px-5 py-4">
        <div className="flex min-w-0 items-center gap-3"><span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-slate-100 text-slate-700"><Headset aria-hidden="true" className="h-4 w-4" /></span><div><h2 id="support-panel-title" className="type-section-heading truncate text-slate-900">Support</h2><p className="text-xs text-slate-500">We’re here to help</p></div></div>
        <button type="button" aria-label="Close support panel" onClick={closePanel} className="rounded-lg p-2 text-slate-500 transition hover:bg-slate-100 hover:text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-500"><X aria-hidden="true" className="h-4 w-4" /></button>
      </header>
      <div role="tablist" aria-label="Support options" className="flex shrink-0 gap-5 border-b border-slate-200 px-5">
        {(['chat', 'feedback'] as const).map((tab) => {
          const TabIcon = tab === 'chat' ? MessageCircle : Star;
          const isActive = activeTab === tab;
          return (
            <button key={tab} id={`support-tab-${tab}`} type="button" role="tab" aria-selected={isActive} aria-controls={`support-panel-${tab}`} onClick={() => setActiveTab(tab)} className={`relative flex items-center gap-2 py-3 text-sm font-semibold capitalize transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--support-accent)] focus-visible:ring-offset-2 ${isActive ? 'text-[var(--support-accent)]' : 'text-slate-500 hover:text-slate-800'}`}>
              <TabIcon aria-hidden="true" className="h-4 w-4" />
              {tab}
              <span aria-hidden="true" className={`absolute inset-x-0 -bottom-px h-0.5 rounded-full bg-[var(--support-accent)] transition-transform ${isActive ? 'scale-x-100' : 'scale-x-0'}`} />
            </button>
          );
        })}
      </div>
      {activeTab === 'chat' ? <div id="support-panel-chat" role="tabpanel" aria-labelledby="support-tab-chat" className="flex min-h-0 flex-1 flex-col">
        <div className="flex flex-1 flex-col justify-end gap-4 overflow-y-auto p-5">
          <div className="flex items-end gap-2">
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-slate-100 text-slate-600"><Headset aria-hidden="true" className="h-4 w-4" /></span>
            <div className="max-w-[85%] rounded-2xl rounded-bl-md bg-slate-100 px-4 py-3 text-sm text-slate-700">
              <p className="font-semibold text-slate-900">InsurePhelo Support</p>
              <p className="mt-1">Hi! Chat support is coming soon. In the meantime, you can share feedback with our team.</p>
            </div>
          </div>
          <button type="button" onClick={() => setActiveTab('feedback')} className="self-start rounded-xl bg-[var(--support-accent)] px-4 py-2.5 text-sm font-semibold text-white transition hover:brightness-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--support-accent)] focus-visible:ring-offset-2">
            Go to feedback
          </button>
        </div>
        <div className="flex shrink-0 items-center gap-2 border-t border-slate-200 p-3">
          <input aria-label="Chat message" disabled placeholder="Chat is not connected yet" className="min-w-0 flex-1 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm text-slate-500 placeholder:text-slate-400 disabled:cursor-not-allowed" />
          <button type="button" disabled aria-label="Send chat message" className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[var(--support-accent)] text-white opacity-50 disabled:cursor-not-allowed"><Send aria-hidden="true" className="h-4 w-4" /></button>
        </div>
      </div> : <div id="support-panel-feedback" role="tabpanel" aria-labelledby="support-tab-feedback" className="min-h-0 flex-1 overflow-y-auto p-6">
        {success ? <div role="status" className="flex min-h-56 flex-col items-center justify-center text-center"><span className="mb-3 flex h-11 w-11 items-center justify-center rounded-full bg-emerald-50 text-emerald-700"><CheckCircle2 aria-hidden="true" className="h-5 w-5" /></span><p className="type-subsection-heading text-slate-900">Thanks for your feedback!</p><button type="button" onClick={() => setSuccess(false)} className="mt-4 text-sm font-semibold text-teal-700 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-700">Send more feedback</button></div> : <form onSubmit={submitFeedback} className="mx-auto flex max-w-lg flex-col gap-5">
          <fieldset><legend className="text-support font-medium text-slate-700">Your rating</legend><div className="mt-2 flex gap-1">{[1, 2, 3, 4, 5].map((value) => <button key={value} type="button" aria-label={`Rate ${value} out of 5`} aria-pressed={rating === value} onClick={() => setRating(value)} className="rounded-md p-1.5 text-[var(--support-accent)] transition hover:bg-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--support-accent)]"><Star aria-hidden="true" className={`h-6 w-6 ${value <= rating ? 'fill-current' : 'fill-transparent text-slate-300'}`} /></button>)}</div></fieldset>
          <label className="text-support font-medium text-slate-700" htmlFor="support-feedback-comment">Your feedback<textarea id="support-feedback-comment" required value={comment} onChange={(event) => { setComment(event.target.value); setError(''); }} maxLength={2000} rows={5} placeholder="Tell us how we can improve…" className="mt-2 block w-full resize-y rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-body font-normal text-slate-800 placeholder:text-slate-400 focus:border-slate-400 focus:outline-none focus:ring-2 focus:ring-slate-900/10" /></label>
          {error && <p role="alert" className="text-helper font-medium text-rose-700">{error}</p>}
          <button type="submit" disabled={!rating || !comment.trim() || sending} className="w-full rounded-xl bg-[var(--support-accent)] px-4 py-2.5 text-body font-semibold text-white transition hover:brightness-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--support-accent)] focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50">{sending ? 'Submitting…' : 'Submit Feedback'}</button>
        </form>}
      </div>}
    </section>}
    <button ref={fabRef} type="button" aria-label={open ? 'Close support' : 'Open support'} aria-haspopup="dialog" aria-expanded={open} onClick={() => open ? closePanel() : setOpen(true)} className="support-fab"><span className={`support-fab-icon ${open ? 'is-open' : ''}`}><MessageCircle aria-hidden="true" className="support-fab-chat" /><X aria-hidden="true" className="support-fab-close" /></span></button>
  </div>;
};
