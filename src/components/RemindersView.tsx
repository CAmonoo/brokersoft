import React, { useState } from 'react';
import { apiUrl } from '../apiUrl';
import {
  Clock,
  Send,
  Mail,
  MessageSquare,
  Sparkles,
  CheckCircle2,
  AlertTriangle,
  RefreshCw,
  Search,
  CheckCheck,
  FileText,
  Zap,
  User,
} from 'lucide-react';
import { FilterDropdown } from './FilterDropdown';
import { RenewalReminder, Policy, Client, NotificationLog, CommunicationChannel } from '../types';
import { auth } from '../supabase';
import { SearchFilterCard } from './SearchFilterCard';

interface RemindersViewProps {
  reminders: RenewalReminder[];
  policies: Policy[];
  clients: Client[];
  notifications: NotificationLog[];
  onDispatchReminder: (reminderId: string) => void;
  onDispatchAll: () => void;
}

export const RemindersView: React.FC<RemindersViewProps> = ({
  reminders,
  policies,
  clients,
  notifications,
  onDispatchReminder,
  onDispatchAll,
}) => {
  const [selectedReminder, setSelectedReminder] = useState<RenewalReminder | null>(reminders[0] || null);
  const [search, setSearch] = useState('');
  const [channelFilter, setChannelFilter] = useState<string>('all');

  // AI Drafter State
  const [draftLoading, setDraftLoading] = useState(false);
  const [generatedDraft, setGeneratedDraft] = useState<{ email?: { subject: string; body: string }; sms?: string } | null>(null);

  const filteredReminders = reminders.filter((r) => {
    const matchesSearch =
      r.clientName.toLowerCase().includes(search.toLowerCase()) ||
      r.policyName.toLowerCase().includes(search.toLowerCase()) ||
      r.policyNumber.toLowerCase().includes(search.toLowerCase());
    const matchesChannel = channelFilter === 'all' || r.channel === channelFilter || r.channel === 'Both';
    return matchesSearch && matchesChannel;
  });

  const handleGenerateAiDraft = async (rem: RenewalReminder) => {
    setDraftLoading(true);
    setGeneratedDraft(null);
    try {
      const token = await auth.currentUser?.getIdToken();
      if (!token) throw new Error('Sign in before drafting a reminder.');
      const res = await fetch(apiUrl('/api/gemini/draft-reminder'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({
          clientName: rem.clientName,
          policyName: rem.policyName,
          policyNumber: rem.policyNumber,
          insuranceCompany: rem.insuranceCompany,
          daysToExpiry: rem.daysToExpiry,
          expirationDate: rem.expirationDate,
          premium: rem.premium,
        }),
      });
      const data = await res.json();
      if (data.success) {
        setGeneratedDraft(data);
      }
    } catch (err) {
      console.error(err);
    } finally {
      setDraftLoading(false);
    }
  };

  return (
    <div className="space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-700">
      {/* Title Header Bar */}
      <div className="apple-card p-8 flex flex-col sm:flex-row items-center justify-between gap-6">
        <div className="space-y-1 text-center sm:text-left">
          <h2 className="text-2xl font-normal text-apple-dark tracking-tight flex items-center justify-center sm:justify-start gap-2">
            <Clock className="w-6 h-6 text-amber-500" />
            Renewal Automations
          </h2>
          <p className="text-sm font-medium text-black/40">
            Multi-channel dispatch and AI-assisted renewal notices.
          </p>
        </div>

        <button
          onClick={onDispatchAll}
          className="apple-button-primary !bg-teal-700 !hover:bg-teal-700/90 h-11 flex items-center gap-2 !px-6 shadow-xl shadow-teal-900/20"
        >
          <Zap className="w-5 h-5" />
          <span>Dispatch All</span>
        </button>
      </div>

      {/* Filter Bar */}
      <SearchFilterCard value={search} onChange={setSearch} placeholder="Search renewal by client or policy..." variant="slate">
        <div className="w-full sm:w-60">
          <FilterDropdown
            options={[
              { value: 'all', label: 'All Channels' },
              { value: 'Email', label: 'Email Dispatches' },
              { value: 'SMS', label: 'SMS Dispatches' }
            ]}
            value={channelFilter}
            onChange={(val) => setChannelFilter(val)}
            storageKey="smartbroker.reminders.channel"
            className="!h-[42px]"
          />
        </div>
      </SearchFilterCard>

      {/* Main Grid: Reminders List (Left 5) vs Preview / AI Drafter (Right 7) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        {/* Scheduled Reminders List */}
        <div className="lg:col-span-5 space-y-4">
          {filteredReminders.map((rem) => {
            const isSelected = selectedReminder?.id === rem.id;
            const isUrgent = rem.daysToExpiry <= 14;

            return (
              <div
                key={rem.id}
                onClick={() => {
                  setSelectedReminder(rem);
                  setGeneratedDraft(null);
                }}
                className={`p-5 rounded-[24px] border transition-all cursor-pointer group ${
                  isSelected
                    ? 'bg-apple-blue/[0.03] border-apple-blue/30 shadow-md'
                    : 'bg-white border-black/[0.05] hover:border-black/10 hover:shadow-sm'
                }`}
              >
                <div className="flex items-center justify-between mb-3">
                  <div className="flex items-center gap-2">
                    <span
                      className={`px-2 py-0.5 rounded-full text-micro font-normal uppercase tracking-widest ${
                        rem.status === 'Overdue'
                          ? 'bg-rose-500/10 text-rose-600'
                          : rem.sentAt
                          ? 'bg-emerald-500/10 text-emerald-600'
                          : 'bg-apple-blue/10 text-amber-600'
                      }`}
                    >
                      {rem.sentAt ? 'Sent' : rem.status}
                    </span>
                    <span className="text-micro font-normal uppercase tracking-widest text-black/30">
                      {rem.channel}
                    </span>
                  </div>

                  <span
                    className={`text-micro font-normal uppercase tracking-widest ${
                      isUrgent ? 'text-rose-600' : 'text-amber-600'
                    }`}
                  >
                    {rem.daysToExpiry}d left
                  </span>
                </div>

                <div className="space-y-1">
                  <h4 className="text-sm font-normal text-apple-dark group-hover:text-apple-blue transition-colors">{rem.clientName}</h4>
                  <p className="text-helper font-medium text-black/40">
                    {rem.policyName} ({rem.policyNumber})
                  </p>
                </div>

                <div className="pt-4 mt-4 border-t border-black/[0.03] flex items-center justify-between text-micro font-normal text-black/40 uppercase tracking-widest">
                  <span className="truncate max-w-[120px]">{rem.insuranceCompany}</span>
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      onDispatchReminder(rem.id);
                    }}
                    className="flex items-center gap-1.5 text-teal-700 hover:text-teal-700/80 transition-colors"
                  >
                    <Send className="w-3 h-3" />
                    Dispatch
                  </button>
                </div>
              </div>
            );
          })}
        </div>

        {/* Reminder Preview, Gemini Drafter, and Audit History */}
        <div className="lg:col-span-7">
          {selectedReminder ? (
            <div className="apple-card p-8 space-y-8">
              {/* Top Banner */}
              <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-6 border-b border-black/[0.05] pb-8">
                <div className="space-y-1">
                  <div className="flex items-center gap-3">
                    <h3 className="text-2xl font-normal text-apple-dark tracking-tight">{selectedReminder.clientName}</h3>
                    <span className="px-2.5 py-1 bg-apple-blue/10 text-apple-blue text-micro font-normal rounded-full uppercase tracking-widest">
                      {selectedReminder.policyNumber}
                    </span>
                  </div>
                  <p className="text-sm font-medium text-black/40">
                    {selectedReminder.policyName} • Expires <strong className="text-rose-600">{selectedReminder.expirationDate}</strong>
                  </p>
                </div>

                <button
                  onClick={() => handleGenerateAiDraft(selectedReminder)}
                  disabled={draftLoading}
                  className="apple-button-secondary !h-10 !px-4 !text-helper font-normal uppercase tracking-widest flex items-center gap-2"
                >
                  <Sparkles className={`w-3.5 h-3.5 ${draftLoading ? 'animate-pulse text-apple-blue' : 'text-amber-500'}`} />
                  {draftLoading ? 'Drafting...' : 'AI Drafter'}
                </button>
              </div>

              {/* Email Notice Card */}
              <div className="bg-black/[0.02] p-6 rounded-2xl border border-black/[0.05] space-y-4">
                <div className="flex items-center justify-between border-b border-black/[0.05] pb-4">
                  <span className="text-xs font-normal text-apple-dark flex items-center gap-2">
                    <Mail className="w-4 h-4 text-apple-blue" />
                    Email Renewal Notice Content
                  </span>
                  <span className="text-micro font-normal uppercase tracking-widest text-black/30">
                    Channel: {selectedReminder.channel}
                  </span>
                </div>

                <div className="space-y-3 text-xs">
                  <p className="text-black/40 font-medium">
                    Subject:{' '}
                    <strong className="text-apple-dark">
                      {generatedDraft?.email?.subject || selectedReminder.emailSubject}
                    </strong>
                  </p>
                  <div className="mt-2 p-4 bg-white rounded-xl border border-black/[0.03] text-black/60 font-mono text-helper leading-relaxed whitespace-pre-line shadow-sm">
                    {generatedDraft?.email?.body || selectedReminder.emailBody}
                  </div>
                </div>
              </div>

              {/* SMS Notice Card */}
              <div className="space-y-4">
                <div className="flex items-center gap-2 text-micro font-normal text-black/30 uppercase tracking-widest ml-1">
                  <MessageSquare className="w-3.5 h-3.5" />
                  SMS Channel
                </div>
                <div className="p-6 rounded-[24px] bg-emerald-500/[0.03] border border-emerald-500/10 space-y-3 relative overflow-hidden">
                  <div className="absolute top-0 right-0 px-3 py-1 bg-emerald-500/10 text-emerald-600 text-micro font-normal uppercase tracking-widest rounded-bl-xl border-l border-b border-emerald-500/10">
                    SMS Gateway Ready
                  </div>
                  <div className="text-helper font-normal text-emerald-600 leading-relaxed font-mono">
                    {generatedDraft?.sms || selectedReminder.smsText}
                  </div>
                </div>
              </div>

              {/* Action Bar */}
              <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-6 pt-6 border-t border-black/[0.05]">
                <div className="text-xs text-black/40">
                  {selectedReminder.sentAt ? (
                    <span className="text-emerald-600 font-normal flex items-center gap-1.5 uppercase tracking-widest text-micro">
                      <CheckCheck className="w-4 h-4" /> Delivered at {selectedReminder.sentAt}
                    </span>
                  ) : (
                    <span className="uppercase tracking-widest text-micro font-normal">Status: Scheduled for trigger</span>
                  )}
                </div>

                <button
                  onClick={() => onDispatchReminder(selectedReminder.id)}
                  className="px-6 py-3 bg-teal-700 hover:bg-teal-700 text-white font-normal text-xs rounded-full shadow-lg shadow-teal-900/20 flex items-center gap-2 transition-all cursor-pointer active:scale-95"
                >
                  <Send className="w-4 h-4" />
                  Dispatch Multi-Channel Now
                </button>
              </div>

              {/* Audit History Log Feed */}
              <div className="space-y-4 pt-6 border-t border-black/[0.05]">
                <h4 className="text-micro font-normal text-black/30 uppercase tracking-widest ml-1">
                  Dispatch Audit Log
                </h4>

                <div className="space-y-3 max-h-60 overflow-y-auto pr-2 custom-scrollbar">
                  {notifications.map((notif) => (
                    <div
                      key={notif.id}
                      className="p-4 bg-black/[0.01] rounded-2xl border border-black/[0.03] text-xs flex items-center justify-between gap-4"
                    >
                      <div className="flex items-center gap-3">
                        <div className={`w-10 h-10 rounded-full flex items-center justify-center shrink-0 ${
                          notif.channel === 'Email' ? 'bg-apple-blue/10 text-apple-blue' : 'bg-emerald-500/10 text-emerald-600'
                        }`}>
                          {notif.channel === 'Email' ? (
                            <Mail className="w-4 h-4" />
                          ) : (
                            <MessageSquare className="w-4 h-4" />
                          )}
                        </div>
                        <div className="min-w-0">
                          <span className="font-normal text-apple-dark block truncate">{notif.subjectOrTitle}</span>
                          <span className="text-micro text-black/40 font-medium">
                            {notif.clientName} • {notif.timestamp}
                          </span>
                        </div>
                      </div>

                      <div className="text-right shrink-0">
                        <span className="px-2 py-0.5 bg-emerald-500/10 text-emerald-600 text-micro font-normal rounded-full uppercase tracking-widest border border-emerald-500/10">
                          {notif.status}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          ) : (
            <div className="apple-card p-24 text-center">
              <div className="w-16 h-16 rounded-full bg-black/5 flex items-center justify-center mx-auto mb-6">
                <Clock className="w-8 h-8 text-black/20" />
              </div>
              <h3 className="text-xl font-normal text-apple-dark">No Scheduled Renewal</h3>
              <p className="text-sm font-medium text-black/40 mt-2 max-w-xs mx-auto">
                Select a scheduled renewal to view message body, generate AI drafts, and trigger direct dispatches.
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
