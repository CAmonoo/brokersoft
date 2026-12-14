import React, { useState } from 'react';
import { motion } from 'motion/react';
import { 
  Target, 
  Plus, 
  CheckCircle2, 
  ArrowLeft, 
  Building2, 
  User, 
  Mail, 
  Phone, 
  DollarSign 
} from 'lucide-react';
import { Combobox } from './Combobox';
import { Prospect, UserAccount, RiskTypeSetting, RiskLevel, CommunicationChannel, ProspectStage } from '../types';
import { formatAccounting, parseAccounting } from '../utils/formatUtils';

interface NewProspectViewProps {
  users: UserAccount[];
  riskTypes: RiskTypeSetting[];
  onAddProspect: (prospect: Prospect) => void;
  onBack: () => void;
}

export const NewProspectView: React.FC<NewProspectViewProps> = ({
  users,
  riskTypes,
  onAddProspect,
  onBack,
}) => {
  const [estPremiumInput, setEstPremiumInput] = useState<string>('25000');
  const [form, setForm] = useState({
    companyName: '',
    contactName: '',
    email: '',
    phone: '',
    clientType: '' as any,
    leadSource: '',
    ein: '',
    address: '',
    riskProfile: '' as any,
    preferredChannel: '' as any,
    lineOfBusiness: '',
    estimatedPremium: 25000,
    probability: 50,
    stage: '' as any,
    expectedCloseDate: new Date(Date.now() + 30 * 86400000).toISOString().split('T')[0],
    assignedOfficer: '',
    date: new Date().toISOString().split('T')[0],
    notes: '',
  });

  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [formErrors, setFormErrors] = useState<Record<string, string>>({});

  const triggerToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 4000);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.companyName || !form.contactName) {
      triggerToast('Please provide Company Name and Contact Name.');
      return;
    }

    // Validate dropdowns
    const errors: Record<string, string> = {};
    if (!form.clientType) errors.clientType = 'Please select a client type.';
    if (!form.leadSource) errors.leadSource = 'Please select a lead source.';
    if (!form.riskProfile) errors.riskProfile = 'Please select a risk profile.';
    if (!form.preferredChannel) errors.preferredChannel = 'Please select a preferred channel.';
    if (!form.lineOfBusiness) errors.lineOfBusiness = 'Please select a line of business.';
    if (!form.stage) errors.stage = 'Please select a pipeline stage.';
    if (!form.assignedOfficer) errors.assignedOfficer = 'Please select an assigned officer.';

    if (Object.keys(errors).length > 0) {
      setFormErrors(errors);
      triggerToast('Please select a value for all required dropdown fields.');
      return;
    }

    const newProspect: Prospect = {
      id: `pros-${Date.now()}`,
      companyName: form.companyName,
      contactName: form.contactName,
      email: form.email,
      phone: form.phone,
      clientType: form.clientType,
      leadSource: form.leadSource,
      industry: '', // Always keep industry empty per requirement
      ein: form.ein || 'GH-000000',
      address: form.address || 'Address on file',
      location: '',
      riskProfile: form.riskProfile,
      preferredChannel: form.preferredChannel,
      lineOfBusiness: form.lineOfBusiness,
      estimatedPremium: Number(form.estimatedPremium) || 0,
      probability: Number(form.probability) || 50,
      stage: form.stage,
      expectedCloseDate: form.expectedCloseDate,
      assignedOfficer: form.assignedOfficer,
      notes: form.notes,
      lastContactDate: new Date().toISOString().split('T')[0],
      date: form.date,
    };

    onAddProspect(newProspect);
    triggerToast(`New sales prospect "${newProspect.companyName}" successfully created with empty industry.`);
    setTimeout(() => {
      onBack();
    }, 1200);
  };

  return (
    <div className="max-w-6xl mx-auto w-full py-6 animate-in fade-in slide-in-from-bottom-4 duration-500">
      {toastMessage && (
        <div className="fixed bottom-6 right-6 z-50 bg-apple-teal text-white px-5 py-3.5 rounded-2xl shadow-xl flex items-center gap-3 animate-in slide-in-from-bottom-5 font-normal text-xs border border-white/20">
          <CheckCircle2 className="w-5 h-5" />
          <span>{toastMessage}</span>
        </div>
      )}

      <div className="apple-card p-8 sm:p-10 shadow-2xl relative border border-slate-200/80 bg-white/95 backdrop-blur-md rounded-3xl">
        <div className="flex items-center justify-between border-b border-slate-100 pb-5 mb-8">
          <div className="flex items-center gap-3">
            <button
              onClick={onBack}
              className="p-2 rounded-xl bg-black/[0.03] hover:bg-black/[0.06] text-apple-dark transition-all cursor-pointer"
            >
              <ArrowLeft className="w-5 h-5" />
            </button>
            <div>
              <span className="text-micro font-normal text-apple-teal uppercase tracking-widest flex items-center gap-1.5">
                <Target className="w-4 h-4 text-apple-teal" /> Marketing & Sales Pipeline
              </span>
              <h1 className="text-2xl font-normal tracking-tight text-apple-dark mt-0.5">Add New Sales Prospect</h1>
            </div>
          </div>
          <span className="text-xs font-normal text-black/40 bg-black/[0.03] px-3.5 py-2 rounded-xl border border-black/[0.04]">
            Industry: <span className="font-normal text-slate-700 italic">Empty (Locked)</span>
          </span>
        </div>

        <form onSubmit={handleSubmit} className="space-y-6">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            <div className="space-y-2">
              <label className="block text-xs font-normal text-slate-700 uppercase tracking-wider">Company / Prospect Name *</label>
              <div className="relative">
                <Building2 className="w-4 h-4 text-slate-400 absolute left-4 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  required
                  value={form.companyName}
                  onChange={(e) => setForm({ ...form, companyName: e.target.value })}
                  placeholder="e.g. Apex Industrial Ltd"
                  className="w-full bg-black/[0.02] border border-black/[0.06] rounded-2xl pl-11 pr-4 py-3 text-sm text-apple-dark font-medium focus:outline-none focus:border-apple-teal focus:bg-white transition-all"
                />
              </div>
            </div>

            <div className="space-y-2">
              <label className="block text-xs font-normal text-slate-700 uppercase tracking-wider">Primary Contact Name *</label>
              <div className="relative">
                <User className="w-4 h-4 text-slate-400 absolute left-4 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  required
                  value={form.contactName}
                  onChange={(e) => setForm({ ...form, contactName: e.target.value })}
                  placeholder="e.g. Kwame Mensah"
                  className="w-full bg-black/[0.02] border border-black/[0.06] rounded-2xl pl-11 pr-4 py-3 text-sm text-apple-dark font-medium focus:outline-none focus:border-apple-teal focus:bg-white transition-all"
                />
              </div>
            </div>

            <div className="space-y-2">
              <label className="block text-xs font-normal text-slate-700 uppercase tracking-wider">Email Address</label>
              <div className="relative">
                <Mail className="w-4 h-4 text-slate-400 absolute left-4 top-1/2 -translate-y-1/2" />
                <input
                  type="email"
                  value={form.email}
                  onChange={(e) => setForm({ ...form, email: e.target.value })}
                  placeholder="kwame@apexindustrial.com"
                  className="w-full bg-black/[0.02] border border-black/[0.06] rounded-2xl pl-11 pr-4 py-3 text-sm text-apple-dark font-medium focus:outline-none focus:border-apple-teal focus:bg-white transition-all"
                />
              </div>
            </div>

            <div className="space-y-2">
              <label className="block text-xs font-normal text-slate-700 uppercase tracking-wider">Phone Number</label>
              <div className="relative">
                <Phone className="w-4 h-4 text-slate-400 absolute left-4 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={form.phone}
                  onChange={(e) => setForm({ ...form, phone: e.target.value })}
                  placeholder="+233 24 000 0000"
                  className="w-full bg-black/[0.02] border border-black/[0.06] rounded-2xl pl-11 pr-4 py-3 text-sm text-apple-dark font-medium focus:outline-none focus:border-apple-teal focus:bg-white transition-all font-mono"
                />
              </div>
            </div>

            <div className="space-y-2">
              <Combobox
                label="Client Type *"
                options={[
                  { value: 'Corporate', label: 'Corporate' },
                  { value: 'Individual', label: 'Individual' }
                ]}
                value={form.clientType}
                onChange={(val) => {
                  setForm({ ...form, clientType: val as any });
                  if (formErrors.clientType) {
                    setFormErrors(prev => {
                      const copy = { ...prev };
                      delete copy.clientType;
                      return copy;
                    });
                  }
                }}
                placeholder="Select client type..."
                error={formErrors.clientType}
              />
            </div>

            <div className="space-y-2">
              <Combobox
                label="Lead Source *"
                options={[
                  { value: 'Website', label: 'Website' },
                  { value: 'Referral', label: 'Referral' },
                  { value: 'Cold Outreach', label: 'Cold Outreach' },
                  { value: 'Campaign', label: 'Campaign' },
                  { value: 'Partner', label: 'Partner' }
                ]}
                value={form.leadSource}
                onChange={(val) => {
                  setForm({ ...form, leadSource: val });
                  if (formErrors.leadSource) {
                    setFormErrors(prev => {
                      const copy = { ...prev };
                      delete copy.leadSource;
                      return copy;
                    });
                  }
                }}
                placeholder="Select lead source..."
                error={formErrors.leadSource}
              />
            </div>

            <div className="space-y-2">
              <Combobox
                label="Line of Business *"
                options={riskTypes.map((rt) => ({
                  value: rt.name,
                  label: rt.name
                }))}
                value={form.lineOfBusiness}
                onChange={(val) => {
                  setForm({ ...form, lineOfBusiness: val });
                  if (formErrors.lineOfBusiness) {
                    setFormErrors(prev => {
                      const copy = { ...prev };
                      delete copy.lineOfBusiness;
                      return copy;
                    });
                  }
                }}
                placeholder="Select line of business..."
                error={formErrors.lineOfBusiness}
              />
            </div>

            <div className="space-y-2">
              <label className="block text-xs font-normal text-slate-700 uppercase tracking-wider">Estimated Premium (GH₵)</label>
              <div className="relative">
                <DollarSign className="w-4 h-4 text-slate-400 absolute left-4 top-1/2 -translate-y-1/2" />
                <input
                  type="number"
                  step="any"
                  value={estPremiumInput}
                  onChange={(e) => {
                    const val = e.target.value;
                    setEstPremiumInput(val);
                    setForm({ ...form, estimatedPremium: val === '' ? 0 : parseFloat(val) || 0 });
                  }}
                  onBlur={() => {
                    setEstPremiumInput(form.estimatedPremium ? String(form.estimatedPremium) : '');
                  }}
                  className="w-full bg-black/[0.02] border border-black/[0.06] rounded-2xl pl-11 pr-4 py-3 text-sm text-apple-dark font-normal focus:outline-none focus:border-apple-teal focus:bg-white transition-all font-mono"
                />
              </div>
            </div>

            <div className="space-y-2">
              <label className="block text-xs font-normal text-slate-700 uppercase tracking-wider">Win Probability (%) (0 - 100)</label>
              <input
                type="text"
                value={formatAccounting(form.probability)}
                onChange={(e) => {
                  const val = parseAccounting(e.target.value);
                  if (val <= 100) {
                    setForm({ ...form, probability: val });
                  }
                }}
                placeholder="e.g. 75.00"
                className="w-full bg-black/[0.02] border border-black/[0.06] rounded-2xl px-4 py-3 text-sm text-apple-dark font-normal focus:outline-none focus:border-apple-teal focus:bg-white transition-all font-mono"
              />
            </div>

            <div className="space-y-2">
              <Combobox
                label="Pipeline Stage *"
                options={[
                  { value: 'Prospecting', label: 'Prospecting' },
                  { value: 'Qualification', label: 'Qualification' },
                  { value: 'Proposal', label: 'Proposal' },
                  { value: 'Negotiation', label: 'Negotiation' },
                  { value: 'Closed Won', label: 'Closed Won' },
                  { value: 'Closed Lost', label: 'Closed Lost' }
                ]}
                value={form.stage}
                onChange={(val) => {
                  setForm({ ...form, stage: val as ProspectStage });
                  if (formErrors.stage) {
                    setFormErrors(prev => {
                      const copy = { ...prev };
                      delete copy.stage;
                      return copy;
                    });
                  }
                }}
                placeholder="Select pipeline stage..."
                error={formErrors.stage}
              />
            </div>

            <div className="space-y-2">
              <Combobox
                label="Assigned Relationship Officer *"
                options={users.map((u) => ({
                  value: u.name,
                  label: u.name,
                  description: u.roleName
                }))}
                value={form.assignedOfficer}
                onChange={(val) => {
                  setForm({ ...form, assignedOfficer: val });
                  if (formErrors.assignedOfficer) {
                    setFormErrors(prev => {
                      const copy = { ...prev };
                      delete copy.assignedOfficer;
                      return copy;
                    });
                  }
                }}
                placeholder="Select relationship officer..."
                error={formErrors.assignedOfficer}
              />
            </div>

            <div className="space-y-2">
              <label className="block text-xs font-normal text-slate-700 uppercase tracking-wider">Date *</label>
              <input
                type="date"
                required
                value={form.date}
                onChange={(e) => setForm({ ...form, date: e.target.value })}
                className="w-full bg-black/[0.02] border border-black/[0.06] rounded-2xl px-4 py-3 text-sm text-apple-dark font-medium focus:outline-none focus:border-apple-teal focus:bg-white transition-all"
              />
            </div>
          </div>

          <div className="space-y-2">
            <label className="block text-xs font-normal text-slate-700 uppercase tracking-wider">Notes & Requirements</label>
            <textarea
              rows={3}
              value={form.notes}
              onChange={(e) => setForm({ ...form, notes: e.target.value })}
              placeholder="Enter initial discovery notes or coverage requirements..."
              className="w-full bg-black/[0.02] border border-black/[0.06] rounded-2xl px-4 py-3 text-sm text-apple-dark font-medium focus:outline-none focus:border-apple-teal focus:bg-white transition-all"
            />
          </div>

          <div className="flex items-center justify-end gap-3 pt-4 border-t border-slate-100">
            <button
              type="button"
              onClick={onBack}
              className="px-5 py-3 rounded-2xl text-xs font-normal text-slate-600 hover:bg-slate-100 transition-all cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-6 py-3 bg-teal-700 text-white rounded-2xl text-xs font-normal shadow-lg shadow-teal-900/20 hover:bg-teal-700-dark transition-all flex items-center gap-2 cursor-pointer"
            >
              <Plus className="w-4 h-4" /> Save Sales Prospect (Industry Empty)
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
