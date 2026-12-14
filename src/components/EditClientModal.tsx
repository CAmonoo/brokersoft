import React, { useState, useEffect } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  X,
  Building2,
  User,
  Mail,
  Phone,
  Shield,
  FileSpreadsheet,
  MapPin,
  Check,
  AlertCircle,
  Briefcase,
  Users,
} from 'lucide-react';
import { Combobox } from './Combobox';
import { Client, UserAccount, OnboardingStatus, RiskLevel, CommunicationChannel, ClientType } from '../types';
import { formatAccounting, parseAccounting } from '../utils/formatUtils';

interface EditClientModalProps {
  isOpen: boolean;
  client: Client | null;
  users: UserAccount[];
  onClose: () => void;
  onSave: (updatedClient: Client) => void;
}

export const EditClientModal: React.FC<EditClientModalProps> = ({
  isOpen,
  client,
  users,
  onClose,
  onSave,
}) => {
  const [formData, setFormData] = useState<Partial<Client>>({});
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (client) {
      setFormData({ ...client });
      setError(null);
    }
  }, [client]);

  if (!client) return null;

  const handleChange = (field: keyof Client, value: any) => {
    setFormData((prev) => ({
      ...prev,
      [field]: value,
    }));
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.companyName?.trim()) {
      setError('Company Name is required.');
      return;
    }
    if (!formData.email?.trim()) {
      setError('Corporate Email is required.');
      return;
    }

    setIsSaving(true);
    setError(null);

    try {
      const updated: Client = {
        ...client,
        ...formData,
        companyName: formData.companyName || client.companyName,
        name: formData.companyName || client.name, // Keep sync with name
        primaryContact: formData.primaryContact || client.primaryContact,
        clientType: (formData.clientType as ClientType) || client.clientType || 'Corporate',
        industry: formData.industry || client.industry,
        ein: formData.ein || client.ein,
        email: formData.email || client.email,
        phone: formData.phone || client.phone,
        address: formData.address || client.address,
        location: formData.location || client.location || '',
        relationshipOfficerId: formData.relationshipOfficerId || client.relationshipOfficerId || '',
        status: (formData.status as OnboardingStatus) || client.status,
        statusUpdatedAt: formData.status && formData.status !== client.status
          ? new Date().toISOString()
          : client.statusUpdatedAt,
        riskProfile: (formData.riskProfile as RiskLevel) || client.riskProfile,
        preferredChannel: (formData.preferredChannel as CommunicationChannel) || client.preferredChannel,
        annualRevenue: Number(formData.annualRevenue) || 0,
        employeeCount: Number(formData.employeeCount) || 0,
        notes: formData.notes || '',
      };

      onSave(updated);
      setIsSaving(false);
      onClose();
    } catch (err: any) {
      setIsSaving(false);
      setError(err?.message || 'Failed to update client profile.');
    }
  };

  return (
    <AnimatePresence>
      {isOpen && (
    <motion.div initial={{ x: '100%' }} animate={{ x: 0 }} exit={{ x: '100%' }} transition={{ duration: 0.4, ease: [0.22, 1, 0.36, 1] }} className="fixed inset-0 z-[70] flex justify-end animate-in fade-in duration-200">
      <button type="button" aria-label="Close edit client profile" onClick={onClose} className="absolute inset-0 bg-slate-950/60 backdrop-blur-[2px]" />
      <div role="dialog" aria-modal="true" aria-labelledby="edit-client-title" className="relative flex h-full w-full max-w-[1200px] flex-col overflow-hidden bg-white shadow-2xl sm:w-[min(68vw,1200px)]">
        {/* Modal Header */}
        <div className="sticky top-0 z-20 flex shrink-0 items-center justify-between gap-4 border-b border-slate-100 bg-white px-6 py-6 sm:px-8">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-emerald-50 text-emerald-700">
              <Building2 className="w-5 h-5" />
            </div>
            <div>
              <h3 id="edit-client-title" className="text-2xl font-semibold tracking-tight text-slate-900">Edit Client Profile</h3>
              <p className="mt-1 text-sm text-slate-500">Update account records, contact info, and underwriting profile</p>
            </div>
          </div>
          <button
            type="button"
            aria-label="Close edit client profile"
            onClick={onClose}
            className="rounded-lg p-2 text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-900"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Modal Body / Form */}
        <form id="edit-client-form" onSubmit={handleSubmit} className="flex min-h-0 flex-1 flex-col overflow-hidden">
          <div className="min-h-0 flex-1 space-y-6 overflow-y-auto p-6 custom-scrollbar sm:p-8">
          {error && (
            <div className="bg-rose-50 border border-rose-200 text-rose-700 p-4 rounded-2xl flex items-center gap-3 text-xs font-normal">
              <AlertCircle className="w-5 h-5 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {/* Section 1: Company Profile */}
          <div className="space-y-4">
            <h4 className="text-xs font-normal uppercase tracking-wider text-slate-400 flex items-center gap-2 border-b border-slate-100 pb-2">
              <Building2 className="w-4 h-4 text-emerald-600" />
              Company Profile & Registration
            </h4>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-normal text-slate-700 mb-1">Company / Account Name *</label>
                <input
                  type="text"
                  required
                  value={formData.companyName || ''}
                  onChange={(e) => handleChange('companyName', e.target.value)}
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5 text-xs text-slate-900 font-medium focus:outline-none focus:border-emerald-500 focus:bg-white transition-all"
                  placeholder="e.g. Acme Corp Ltd"
                />
              </div>

              <div>
                <label className="block text-xs font-normal text-slate-700 mb-1">Primary Contact Person</label>
                <input
                  type="text"
                  value={formData.primaryContact || ''}
                  onChange={(e) => handleChange('primaryContact', e.target.value)}
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5 text-xs text-slate-900 font-medium focus:outline-none focus:border-emerald-500 focus:bg-white transition-all"
                  placeholder="e.g. John Doe (Managing Director)"
                />
              </div>

              <div>
                <Combobox
                  label="Client Type"
                  options={[
                    { value: 'Corporate', label: 'Corporate' },
                    { value: 'Individual', label: 'Individual' }
                  ]}
                  value={formData.clientType || 'Corporate'}
                  onChange={(val) => handleChange('clientType', val)}
                />
              </div>

              <div>
                <label className="block text-xs font-normal text-slate-700 mb-1">Industry Sector</label>
                <input
                  type="text"
                  value={formData.industry || ''}
                  onChange={(e) => handleChange('industry', e.target.value)}
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5 text-xs text-slate-900 font-medium focus:outline-none focus:border-emerald-500 focus:bg-white transition-all"
                  placeholder="e.g. Telecommunications & Technology"
                />
              </div>

              <div>
                <label className="block text-xs font-normal text-slate-700 mb-1">EIN / Tax Registration ID</label>
                <input
                  type="text"
                  value={formData.ein || ''}
                  onChange={(e) => handleChange('ein', e.target.value)}
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5 text-xs text-slate-900 font-mono focus:outline-none focus:border-emerald-500 focus:bg-white transition-all"
                  placeholder="e.g. 98-7654321"
                />
              </div>

              <div>
                <Combobox
                  label="Relationship Officer"
                  options={[
                    { value: '', label: 'Unassigned' },
                    ...users.map((u) => ({
                      value: u.id,
                      label: u.name,
                      description: u.roleName
                    }))
                  ]}
                  value={formData.relationshipOfficerId || ''}
                  onChange={(val) => handleChange('relationshipOfficerId', val)}
                />
              </div>
            </div>
          </div>

          {/* Section 2: Contact & Location */}
          <div className="space-y-4">
            <h4 className="text-xs font-normal uppercase tracking-wider text-slate-400 flex items-center gap-2 border-b border-slate-100 pb-2">
              <Mail className="w-4 h-4 text-emerald-600" />
              Contact & Location Details
            </h4>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-normal text-slate-700 mb-1">Corporate Email *</label>
                <input
                  type="email"
                  required
                  value={formData.email || ''}
                  onChange={(e) => handleChange('email', e.target.value)}
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5 text-xs text-slate-900 font-medium focus:outline-none focus:border-emerald-500 focus:bg-white transition-all"
                  placeholder="corp@example.com"
                />
              </div>

              <div>
                <label className="block text-xs font-normal text-slate-700 mb-1">Direct Phone / SMS</label>
                <input
                  type="text"
                  value={formData.phone || ''}
                  onChange={(e) => handleChange('phone', e.target.value)}
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5 text-xs text-slate-900 font-medium focus:outline-none focus:border-emerald-500 focus:bg-white transition-all"
                  placeholder="+233 24 000 0000"
                />
              </div>

              <div>
                <label className="block text-xs font-normal text-slate-700 mb-1">City / Region Location</label>
                <input
                  type="text"
                  value={formData.location || ''}
                  onChange={(e) => handleChange('location', e.target.value)}
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5 text-xs text-slate-900 font-medium focus:outline-none focus:border-emerald-500 focus:bg-white transition-all"
                  placeholder="Accra, Greater Accra"
                />
              </div>

              <div>
                <label className="block text-xs font-normal text-slate-700 mb-1">Physical Street Address</label>
                <input
                  type="text"
                  value={formData.address || ''}
                  onChange={(e) => handleChange('address', e.target.value)}
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5 text-xs text-slate-900 font-medium focus:outline-none focus:border-emerald-500 focus:bg-white transition-all"
                  placeholder="Plot 14 Ring Road Central"
                />
              </div>
            </div>
          </div>

          {/* Section 3: Status & Risk Settings */}
          <div className="space-y-4">
            <h4 className="text-xs font-normal uppercase tracking-wider text-slate-400 flex items-center gap-2 border-b border-slate-100 pb-2">
              <Shield className="w-4 h-4 text-emerald-600" />
              Underwriting, Status & Preferences
            </h4>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <Combobox
                  label="Account Status"
                  options={[
                    { value: 'Active', label: 'Active' },
                    { value: 'Onboarding', label: 'Onboarding' },
                    { value: 'Pending Review', label: 'Pending Review' },
                    { value: 'Pending', label: 'Pending' },
                    { value: 'Inactive', label: 'Inactive' },
                    { value: 'Suspended', label: 'Suspended' }
                  ]}
                  value={formData.status || 'Active'}
                  onChange={(val) => handleChange('status', val)}
                />
              </div>

              <div>
                <Combobox
                  label="Risk Rating"
                  options={[
                    { value: 'Low Risk', label: 'Low Risk' },
                    { value: 'Medium Risk', label: 'Medium Risk' },
                    { value: 'High Risk', label: 'High Risk' }
                  ]}
                  value={formData.riskProfile || 'Low Risk'}
                  onChange={(val) => handleChange('riskProfile', val)}
                />
              </div>

              <div>
                <Combobox
                  label="Preferred Channel"
                  options={[
                    { value: 'Email', label: 'Email Only' },
                    { value: 'SMS', label: 'SMS Only' },
                    { value: 'Phone', label: 'Phone Only' },
                    { value: 'Both', label: 'Email & SMS (Both)' }
                  ]}
                  value={formData.preferredChannel || 'Both'}
                  onChange={(val) => handleChange('preferredChannel', val)}
                />
              </div>
            </div>
          </div>

          {/* Section 4: Financials & Workforce */}
          <div className="space-y-4">
            <h4 className="text-xs font-normal uppercase tracking-wider text-slate-400 flex items-center gap-2 border-b border-slate-100 pb-2">
              <FileSpreadsheet className="w-4 h-4 text-emerald-600" />
              Financial Capacity & Workforce
            </h4>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-normal text-slate-700 mb-1">Annual Revenue (GH₵)</label>
                <input
                  type="text"
                  value={formatAccounting(formData.annualRevenue ?? 0)}
                  onChange={(e) => handleChange('annualRevenue', parseAccounting(e.target.value))}
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5 text-xs text-slate-900 font-mono focus:outline-none focus:border-emerald-500 focus:bg-white transition-all"
                />
              </div>

              <div>
                <label className="block text-xs font-normal text-slate-700 mb-1">Employee Count</label>
                <input
                  type="number"
                  min="0"
                  value={formData.employeeCount ?? 0}
                  onChange={(e) => handleChange('employeeCount', e.target.value)}
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5 text-xs text-slate-900 font-medium focus:outline-none focus:border-emerald-500 focus:bg-white transition-all"
                />
              </div>
            </div>
          </div>

          {/* Section 5: Underwriting Notes */}
          <div className="space-y-2">
            <label className="block text-xs font-normal text-slate-700">Underwriting & Risk Notes</label>
            <textarea
              rows={3}
              value={formData.notes || ''}
              onChange={(e) => handleChange('notes', e.target.value)}
              className="w-full bg-slate-50 border border-slate-200 rounded-xl p-3 text-xs text-slate-900 font-medium focus:outline-none focus:border-emerald-500 focus:bg-white transition-all"
              placeholder="Enter specific risk observations, claim history notes, or special policy requirements..."
            />
          </div>
          </div>

          {/* Modal Actions */}
          <div className="flex shrink-0 items-center justify-end gap-3 border-t border-slate-200 bg-white px-6 py-5 sm:px-8">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border border-slate-200 px-5 py-2.5 text-xs font-medium text-slate-600 transition-all hover:bg-slate-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              form="edit-client-form"
              disabled={isSaving}
              className="flex items-center gap-2 rounded-xl bg-teal-700 px-6 py-2.5 text-xs font-semibold text-white shadow-lg shadow-teal-900/20 transition-all hover:bg-teal-700/90 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {isSaving ? (
                <>
                  <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                  <span>Saving Changes...</span>
                </>
              ) : (
                <>
                  <Check className="w-4 h-4" />
                  <span>Save Client Profile</span>
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </motion.div>
      )}
    </AnimatePresence>
  );
};
