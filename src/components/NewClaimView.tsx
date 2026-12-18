import React, { useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { AlertTriangle, Shield, Bookmark, Trash2, Clock, CheckCircle2, FileText, Calendar, DollarSign, MapPin, ExternalLink, User, X } from 'lucide-react';
import { Combobox } from './Combobox';
import { Claim, Client, Policy, ClaimStatus, ClaimStatusSetting } from '../types';
import { formatAccounting, parseAccounting } from '../utils/formatUtils';
import { generateRecordId } from '../utils/recordIds';
import { validateClaimEntry } from '../utils/workflowValidation';
import { getCollectedPremium } from '../utils/policyFinancials';
import { INITIAL_CLAIM_STATUSES } from '../mockData';

const CLAIM_DRAFT_KEY = 'seamless_broker_claim_draft';

interface NewClaimForm {
  clientId: string;
  policyId: string;
  claimNumber: string;
  title: string;
  lossDate: string;
  claimedAmount: number;
  location: string;
  lossDescription: string;
  claimantContact: string;
  adjusterName: string;
  stage: ClaimStatus | '';
}

interface NewClaimViewProps {
  clients: Client[];
  policies: Policy[];
  onAddClaim: (claim: Claim) => void | Promise<void>;
  onNavigateTab: (tab: string) => void;
  preselectedPolicy?: Policy | null;
  claimStatuses?: ClaimStatusSetting[];
}

export const NewClaimView: React.FC<NewClaimViewProps> = ({
  clients,
  policies,
  onAddClaim,
  onNavigateTab,
  preselectedPolicy,
  claimStatuses = INITIAL_CLAIM_STATUSES,
}) => {
  const eligiblePolicies = policies;
  const clientsWithPolicies = new Set(eligiblePolicies.map((policy) => policy.clientId));
  const eligibleClients = clients.filter((client) => clientsWithPolicies.has(client.id));

  const [draftSavedAt, setDraftSavedAt] = useState<string | null>(() => {
    try {
      const saved = localStorage.getItem(CLAIM_DRAFT_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        return parsed.savedAt || 'Previous session';
      }
    } catch (e) {}
    return null;
  });

  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [formErrors, setFormErrors] = useState<Record<string, string>>({});

  const [newClaimForm, setNewClaimForm] = useState<NewClaimForm>(() => {
    const defaultVal = {
      clientId: preselectedPolicy ? preselectedPolicy.clientId : '',
      policyId: '',
      claimNumber: `CLM-2026-${Math.floor(1000 + Math.random() * 9000)}`,
      title: '',
      lossDate: new Date().toISOString().split('T')[0],
      claimedAmount: 0,
      location: '',
      lossDescription: '',
      claimantContact: '',
      adjusterName: 'Senior Field Adjuster',
      stage: '' as ClaimStatus | '',
    };

    try {
      const saved = localStorage.getItem(CLAIM_DRAFT_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (parsed.newClaimForm) {
          const restoredForm = { ...defaultVal, ...parsed.newClaimForm };
          return preselectedPolicy
            ? {
                ...restoredForm,
                clientId: preselectedPolicy.clientId,
                policyId: '',
              }
            : restoredForm;
        }
      }
    } catch (e) {
      console.error(e);
    }
    return defaultVal;
  });

  const [claimedAmountInput, setClaimedAmountInput] = useState<string>(newClaimForm.claimedAmount ? String(newClaimForm.claimedAmount) : '');
  const [errorMsg, setErrorMsg] = useState('');

  const handleSaveDraft = () => {
    try {
      const timeStr = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
      const payload = {
        newClaimForm,
        savedAt: timeStr,
      };
      localStorage.setItem(CLAIM_DRAFT_KEY, JSON.stringify(payload));
      setDraftSavedAt(timeStr);
      setToastMsg(`Claim draft saved locally at ${timeStr}`);
      setTimeout(() => setToastMsg(null), 3000);
    } catch (e) {
      console.error('Failed to save claim draft', e);
    }
  };

  const handleDiscardDraft = () => {
    localStorage.removeItem(CLAIM_DRAFT_KEY);
    setDraftSavedAt(null);
    setFormErrors({});
    const emptyForm = {
      clientId: preselectedPolicy ? preselectedPolicy.clientId : '',
      policyId: '',
      claimNumber: `CLM-2026-${Math.floor(1000 + Math.random() * 9000)}`,
      title: '',
      lossDate: new Date().toISOString().split('T')[0],
      claimedAmount: 0,
      location: '',
      lossDescription: '',
      claimantContact: '',
      adjusterName: 'Senior Field Adjuster',
      stage: '' as ClaimStatus | '',
    };
    setNewClaimForm(emptyForm);
    setClaimedAmountInput('');
    setToastMsg('Claim draft discarded');
    setTimeout(() => setToastMsg(null), 3000);
  };

  const handleCreateClaim = async (e: React.FormEvent) => {
    e.preventDefault();

    // Validate dropdown fields
    const errors: Record<string, string> = {};
    if (!newClaimForm.clientId) errors.clientId = 'Please select a client.';
    if (!newClaimForm.policyId) errors.policyId = 'Please select a policy.';
    if (!newClaimForm.stage) {
        setFormErrors({
        ...errors,
       stage: 'Please select an initial workflow stage.'
    });
    setErrorMsg('Please select an initial workflow stage.');
    return;
}
    if (Object.keys(errors).length > 0) {
      setFormErrors(errors);
      setErrorMsg('Please select a value for all required dropdown fields.');
      return;
    }

    const clientObj = clients.find((c) => c.id === newClaimForm.clientId);
    const polObj = policies.find((p) => p.id === newClaimForm.policyId);
    const validationError = validateClaimEntry({
      clientExists: Boolean(clientObj),
      policyExists: Boolean(polObj),
      policyClientId: polObj?.clientId,
      clientId: newClaimForm.clientId,
      policyIsPaid: Boolean(polObj && getCollectedPremium(polObj) > 0),
      lossDate: newClaimForm.lossDate,
      policyInceptionDate: polObj?.effectiveDate,
      policyExpirationDate: polObj?.expirationDate,
      claimedAmount: Number(newClaimForm.claimedAmount),
      coverageLimit: parseAccounting(polObj?.coverageLimit || ''),
    });
    if (validationError) {
      setErrorMsg(validationError);
      return;
    }
    setErrorMsg('');

    const initialActivity = {
      id: `act-${Date.now()}`,
      timestamp: new Date().toLocaleString(),
      title: 'First Notice of Loss Filed',
      description: 'Claim registered into SmartBroker claims workflow.',
      actor: 'Claims Desk',
    };

    const createdClaim: Claim = {
      id: generateRecordId('clm'),
      clientId: newClaimForm.clientId,
      clientName: clientObj?.companyName || 'Client',
      policyId: newClaimForm.policyId,
      policyNumber: polObj?.policyNumber || 'POL-900',
      riskType: polObj?.riskType || 'Commercial General Liability',
      claimNumber: newClaimForm.claimNumber,
      title: newClaimForm.title || 'Loss Incident Report',
      lossDate: newClaimForm.lossDate,
      filedDate: new Date().toISOString().split('T')[0],
      status: newClaimForm.stage as ClaimStatus,
      claimedAmount: Number(newClaimForm.claimedAmount),
      lossDescription: newClaimForm.lossDescription,
      location: newClaimForm.location || 'Jobsite Location',
      claimantContact: newClaimForm.claimantContact || clientObj?.primaryContact || 'Contact',
      adjusterName: newClaimForm.adjusterName,
      notes: 'New claim registered. Notification delivery is not configured.',
      evidenceDocIds: [],
      activityLog: [initialActivity],
    };

    setIsSaving(true);
    try {
      await onAddClaim(createdClaim);
      localStorage.removeItem(CLAIM_DRAFT_KEY);
      setDraftSavedAt(null);
      onNavigateTab('claims');
    } catch (error) {
      setErrorMsg(error instanceof Error ? error.message : 'Claim could not be saved. Please try again.');
    } finally {
      setIsSaving(false);
    }
  };

  const selectedPolObj = policies.find((p) => p.id === newClaimForm.policyId);
  const isSelectedPolPaid = selectedPolObj ? getCollectedPremium(selectedPolObj) > 0 : true;

  return (
    <div className="fixed inset-0 z-[70] flex justify-end animate-in fade-in duration-200">
      <button type="button" aria-label="Close new claim form" onClick={() => onNavigateTab('claims')} className="absolute inset-0 bg-slate-950/60 backdrop-blur-[2px]" />
      <div role="dialog" aria-modal="true" aria-labelledby="new-claim-title" className="relative flex h-full w-full max-w-[1200px] flex-col bg-white shadow-2xl  sm:w-[min(68vw,1200px)]">
      <div className="relative flex min-h-0 flex-1 flex-col p-5 sm:p-7 lg:p-8">
        
        {/* Header */}
        <div className="sticky top-0 z-20 flex shrink-0 items-center justify-between gap-4 border-b border-slate-100 bg-white pb-3.5">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-2xl bg-gradient-to-br from-rose-500 via-orange-500 to-amber-500 flex items-center justify-center shadow-md shadow-rose-500/20 shrink-0">
              <AlertTriangle className="w-5 h-5 text-white" />
            </div>
            <div>
              <h3 id="new-claim-title" className="text-2xl font-semibold text-slate-900 tracking-tight">New Claim</h3>
              <p className="mt-1 text-sm text-slate-500">Register a loss and start the claims workflow.</p>
            </div>
          </div>
          
          <div className="flex items-center gap-2">
            
            <button type="button" aria-label="Close new claim form" onClick={() => onNavigateTab('claims')} className="rounded-lg p-2 text-slate-500 hover:bg-slate-100 hover:text-slate-900">
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        {/* Notifications / Toast */}
        {toastMsg && (
          <div className="bg-emerald-500/10 border border-emerald-500/20 text-emerald-800 px-4 py-2.5 rounded-2xl text-xs font-normal flex items-center justify-between shrink-0 my-1">
            <div className="flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-emerald-600" />
              <span>{toastMsg}</span>
            </div>
          </div>
        )}

        {draftSavedAt && (
          <div className="bg-amber-500/10 border border-amber-500/20 text-amber-900 px-4 py-2.5 rounded-2xl text-xs font-medium flex items-center justify-between shrink-0 my-1">
            <div className="flex items-center gap-2">
              <Clock className="w-4 h-4 text-amber-600 shrink-0" />
              <span>
                Claim draft restored from local storage (saved at <strong>{draftSavedAt}</strong>).
              </span>
            </div>
            <button
              type="button"
              onClick={handleDiscardDraft}
              className="text-xs text-teal-700 hover:text-teal-700 font-normal hover:underline flex items-center gap-1 cursor-pointer"
            >
              <Trash2 className="w-3 h-3" />
              Discard
            </button>
          </div>
        )}

        {/* Form Body - Responsive height fitting on PC */}
        <form onSubmit={handleCreateClaim} className="flex-1 flex flex-col justify-between overflow-hidden pt-1">
          <div className="flex-1 overflow-y-auto scrollbar-none pr-1 space-y-4">
            
            {/* Client & Policy Selection */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-1">
                <Combobox
                  label="Client *"
                  options={eligibleClients.map((c) => ({
                    value: c.id,
                    label: c.companyName || c.name,
                    description: `${c.clientType} • ${c.email}`
                  }))}
                  value={newClaimForm.clientId}
                  onChange={(val) => {
                    const clientPolicies = policies.filter((policy) => policy.clientId === val);
                    setNewClaimForm({ 
                      ...newClaimForm, 
                      clientId: val,
                      policyId: ''
                    });
                    if (formErrors.clientId) {
                      setFormErrors(prev => {
                        const copy = { ...prev };
                        delete copy.clientId;
                        return copy;
                      });
                    }
                    if (formErrors.policyId) {
                      setFormErrors(prev => {
                        const copy = { ...prev };
                        delete copy.policyId;
                        return copy;
                      });
                    }
                  }}
                  placeholder="Select a client..."
                  error={formErrors.clientId}
                />
              </div>

              <div className="space-y-1">
                <Combobox
                  label="Underwritten Policy *"
                  options={policies
                    .filter((policy) => policy.clientId === newClaimForm.clientId)
                    .map((p) => {
                      const isPaid = getCollectedPremium(p) > 0;
                      return {
                        value: p.id,
                        label: `${p.policyNumber} (${p.riskType})`,
                        description: isPaid ? `Paid [${p.paymentStatus || 'Paid'}]` : 'Unpaid'
                      };
                    })}
                  value={newClaimForm.policyId}
                  onChange={(val) => {
                    setNewClaimForm((prev) => ({
                      ...prev,
                      policyId: val,
                    }));
                    if (formErrors.policyId) {
                      setFormErrors(prev => {
                        const copy = { ...prev };
                        delete copy.policyId;
                        return copy;
                      });
                    }
                  }}
                  placeholder="Select policy..."
                  error={formErrors.policyId}
                />
              </div>
            </div>

            {/* Payment Validation Banner */}
            {selectedPolObj && (
              <div className={`p-3 rounded-2xl text-xs font-normal flex flex-col sm:flex-row sm:items-center justify-between gap-3 border ${
                isSelectedPolPaid
                  ? 'bg-emerald-500/10 text-emerald-800 border-emerald-500/20'
                  : 'bg-amber-500/10 text-amber-800 border-amber-500/20'
              }`}>
                <div className="flex items-center gap-2.5">
                  <Shield className={`w-4 h-4 shrink-0 ${isSelectedPolPaid ? 'text-emerald-600' : 'text-amber-600'}`} />
                  <span>
                    Policy status: <strong className="capitalize">{selectedPolObj.paymentStatus || 'Outstanding'}</strong>
                  </span>
                </div>
                {!isSelectedPolPaid && (
                  <div className="flex flex-col sm:flex-row sm:items-center gap-2 sm:gap-3">
                    <span>Record a payment before filing a claim for this policy.</span>
                    <button
                      type="button"
                      onClick={() => onNavigateTab('accounts')}
                      className="self-start sm:self-auto inline-flex items-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-50"
                    >
                      Go to Accounts to Pay
                    </button>
                  </div>
                )}
              </div>
            )}

            {/* Incident Title */}
            <div className="space-y-1">
              <label className="block text-helper font-normal text-slate-700 uppercase tracking-wider">
                Incident Title <span className="text-rose-500">*</span>
              </label>
              <div className="relative">
                <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none">
                  <FileText className="h-4 h-4 text-slate-400" />
                </div>
                <input
                  type="text"
                  required
                  value={newClaimForm.title}
                  onChange={(e) => setNewClaimForm({ ...newClaimForm, title: e.target.value })}
                  placeholder="e.g. Commercial Property Fire Damage / Fleet Collision at Interchange"
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl pl-10 pr-3.5 py-2.5 text-slate-900 font-medium placeholder:text-slate-400 focus:outline-none focus:border-blue-600 focus:bg-white focus:ring-2 focus:ring-blue-600/10 transition-all text-xs"
                />
              </div>
            </div>

            {/* Date, Amount, Stage Grid */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="space-y-1">
                <label className="block text-helper font-normal text-slate-700 uppercase tracking-wider">
                  Incident Date <span className="text-rose-500">*</span>
                </label>
                <div className="relative">
                  <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none">
                    <Calendar className="h-4 h-4 text-slate-400" />
                  </div>
                  <input
                    type="date"
                    required
                    value={newClaimForm.lossDate}
                    onChange={(e) => {
                      setNewClaimForm({ ...newClaimForm, lossDate: e.target.value });
                      setErrorMsg('');
                    }}
                    className={`w-full bg-slate-50 border ${errorMsg.includes('Incident Date') ? 'border-rose-500' : 'border-slate-200'} rounded-xl pl-10 pr-3.5 py-2.5 text-slate-900 font-mono focus:outline-none focus:border-blue-600 focus:bg-white focus:ring-2 focus:ring-blue-600/10 transition-all text-xs`}
                  />
                </div>
                {errorMsg.includes('Incident Date') && (
                  <p className="text-micro text-rose-600 font-normal mt-0.5">{errorMsg}</p>
                )}
              </div>

              <div className="space-y-1">
                <label className="block text-helper font-normal text-slate-700 uppercase tracking-wider">
                  Claimed Amount (GH₵) <span className="text-rose-500">*</span>
                </label>
                <div className="relative">
                  <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-xs font-mono font-bold text-slate-400">
                    GH₵
                  </div>
                  <input
                    type="number"
                    step="any"
                    required
                    value={claimedAmountInput}
                    placeholder="Enter claimed amount"
                    onChange={(e) => {
                      const val = e.target.value;
                      setClaimedAmountInput(val);
                      setNewClaimForm({ ...newClaimForm, claimedAmount: val === '' ? 0 : parseFloat(val) || 0 });
                      setErrorMsg('');
                    }}
                    onBlur={() => {
                      setClaimedAmountInput(newClaimForm.claimedAmount ? String(newClaimForm.claimedAmount) : '');
                    }}
                    className={`w-full bg-slate-50 border ${errorMsg.includes('Loss Amount') ? 'border-rose-500' : 'border-slate-200'} rounded-xl pl-12 pr-3.5 py-2.5 text-slate-900 font-mono font-normal focus:outline-none focus:border-blue-600 focus:bg-white focus:ring-2 focus:ring-blue-600/10 transition-all text-xs`}
                  />
                </div>
                {errorMsg.includes('Loss Amount') && (
                  <p className="text-micro text-rose-600 font-normal mt-0.5">{errorMsg}</p>
                )}
              </div>

              <div className="space-y-1">
                <Combobox
                  label="Initial Workflow Stage *"
                  options={claimStatuses.map(({ name, percentage }) => ({
                    value: name,
                    label: `${name} (${percentage}%)`,
                  }))}
                  value={newClaimForm.stage}
                  onChange={(val) => {
                    setNewClaimForm({ ...newClaimForm, stage: val as ClaimStatus });
                    if (formErrors.stage) {
                      setFormErrors(prev => {
                        const copy = { ...prev };
                        delete copy.stage;
                        return copy;
                      });
                    }
                  }}
                  placeholder="Select workflow stage..."
                  error={formErrors.stage}
                />
              </div>
            </div>

            {/* Description */}
            <div className="space-y-1">
              <label className="block text-helper font-normal text-slate-700 uppercase tracking-wider">
                Loss Description & Circumstances <span className="text-rose-500">*</span>
              </label>
              <textarea
                rows={3}
                required
                value={newClaimForm.lossDescription}
                onChange={(e) => setNewClaimForm({ ...newClaimForm, lossDescription: e.target.value })}
                placeholder="Provide detailed narrative of the loss event, estimated property damage, and immediate actions taken..."
                className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5 text-slate-900 font-medium placeholder:text-slate-400 focus:outline-none focus:border-blue-600 focus:bg-white focus:ring-2 focus:ring-blue-600/10 transition-all text-xs resize-none"
              />
            </div>

          </div>

          {/* Footer Actions */}
          <div className="flex items-center justify-between pt-3 mt-3 border-t border-slate-100 shrink-0">
            <div className="flex items-center justify-end gap-3 w-full">
               <button
                 type="button"
                 onClick={handleSaveDraft}
                 className="inline-flex items-center gap-2 rounded-xl border border-slate-300 bg-white px-5 py-3 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-50 shrink-0"
                >
              <Bookmark className="w-3.5 h-3.5 text-amber-600" />
             <span>Save as Draft</span>
             </button>

             <button
             type="submit"
             disabled={isSaving}
             className="inline-flex items-center gap-2 rounded-xl bg-teal-700 px-6 py-3 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-teal-700 disabled:cursor-not-allowed disabled:opacity-60"
             >
              {isSaving ? 'Saving…' : 'Register New Claim'}
              </button>
            </div>
          </div>
        </form>
      </div>
      </div>
    </div>
  );
};

