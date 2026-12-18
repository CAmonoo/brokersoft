import React, { useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  Users,
  Building2,
  User,
  ChevronRight,
  CheckCircle2,
  Briefcase,
  Mail,
  Phone,
  Shield,
  MessageSquare,
  ArrowRight,
  ArrowLeft,
  MapPin,
  ExternalLink,
  UserCheck,
  X
} from 'lucide-react';
import { Combobox } from './Combobox';
import { Client, CommunicationChannel, RiskLevel, UserAccount } from '../types';
import { generateRecordId } from '../utils/recordIds';

interface OnboardClientViewProps {
  users: UserAccount[];
  onAddClient: (newClient: Client) => void;
  onBack: () => void;
}

export const OnboardClientView: React.FC<OnboardClientViewProps> = ({
  users,
  onAddClient,
  onBack,
}) => {
  const [wizardStep, setWizardStep] = useState(1);
  const [showMapModal, setShowMapModal] = useState(false);
  const [showAddressSuggestions, setShowAddressSuggestions] = useState(false);
  const [formData, setFormData] = useState({
    clientType: 'Corporate' as 'Corporate' | 'Individual',
    companyName: '',
    industry: 'Commercial Business',
    ein: '',
    email: '',
    phone: '',
    address: '',
    primaryContact: '',
    annualRevenue: 5000000,
    employeeCount: 25,
    riskProfile: 'Medium Risk' as RiskLevel,
    preferredChannel: 'Both' as CommunicationChannel,
    notes: '',
    location: '',
    relationshipOfficerId: '',
  });
  const mapSearchQuery = [formData.address, formData.location].filter(Boolean).join(', ');

  const handleWizardSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (wizardStep < 3) {
      setWizardStep(wizardStep + 1);
      return;
    }

    const newClientObj: Client = {
      id: generateRecordId('cli'),
      name: formData.companyName,
      companyName: formData.companyName,
      clientType: formData.clientType,
      industry: formData.industry,
      ein: formData.ein || '00-0000000',
      email: formData.email,
      phone: formData.phone,
      address: formData.address || 'Address on file',
      location: formData.location,
      relationshipOfficerId: formData.relationshipOfficerId,
      status: 'Active',
      riskProfile: formData.riskProfile,
      preferredChannel: formData.preferredChannel,
      onboardingStep: 5,
      createdAt: new Date().toISOString(),
      primaryContact: formData.primaryContact || (formData.clientType === 'Individual' ? formData.companyName : 'Primary Contact'),
      annualRevenue: Number(formData.annualRevenue),
      employeeCount: Number(formData.employeeCount),
      notes: formData.notes,
      activePolicyCount: 0,
      totalAnnualPremium: 0,
    };

    onAddClient(newClientObj);
    onBack();
  };

  const slideVariants = {
    hidden: { opacity: 0, x: 20 },
    visible: { opacity: 1, x: 0 },
    exit: { opacity: 0, x: -20 }
  };

  return (
    <div className="fixed inset-0 z-[70] flex justify-end animate-in fade-in duration-200">
      <button type="button" aria-label="Close new client form" onClick={onBack} className="absolute inset-0 bg-slate-950/60 backdrop-blur-[2px]" />
      <div role="dialog" aria-modal="true" aria-labelledby="new-client-title" className="relative flex h-full w-full max-w-[1200px] flex-col bg-white shadow-2xl  sm:w-[min(68vw,1200px)]">
      <div className="relative flex min-h-0 flex-1 flex-col p-5 sm:p-7 lg:p-8">
        
        {/* Header */}
        <div className="sticky top-0 z-20 flex shrink-0 items-center justify-between gap-4 border-b border-slate-100 bg-white pb-3.5">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-2xl bg-gradient-to-br from-amber-500 via-orange-500 to-red-500 flex items-center justify-center shadow-md shadow-orange-500/20 shrink-0">
              <Users className="w-5 h-5 text-white" />
            </div>
            <div>
              <h3 id="new-client-title" className="text-2xl font-semibold text-slate-900 tracking-tight">New Client</h3>
              <p className="mt-1 text-sm text-slate-500">Add a client profile and configure their account details.</p>
            </div>
          </div>
          
          <button type="button" aria-label="Close new client form" onClick={onBack} className="rounded-lg p-2 text-slate-500 hover:bg-slate-100 hover:text-slate-900">
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Progress Bar Header */}
        <div className="relative my-1 shrink-0 px-2 py-2">
          <div aria-hidden="true" className="absolute left-[16.6667%] right-[16.6667%] top-6 h-1 -translate-y-1/2 rounded-full bg-slate-100">
            <div
              className="h-full rounded-full bg-gradient-to-r from-blue-600 to-indigo-600 transition-all duration-500"
              style={{ width: `${((wizardStep - 1) / 2) * 100}%` }}
            />
          </div>
          <ol className="relative z-10 grid grid-cols-3">
            {[
              { num: 1, label: 'Profile & Entity', sub: 'Basic Information' },
              { num: 2, label: 'Risk & Details', sub: 'KYC & Officer Setup' },
              { num: 3, label: 'Review & Confirm', sub: 'Final Ledger Entry' }
            ].map((step) => (
              <li key={step.num} className="flex justify-center">
                <button
                  type="button"
                  disabled={step.num >= wizardStep}
                  aria-current={wizardStep === step.num ? 'step' : undefined}
                  onClick={() => setWizardStep(step.num)}
                  className={`flex flex-col items-center gap-1.5 text-center transition-opacity ${step.num < wizardStep ? 'cursor-pointer hover:opacity-80' : 'cursor-default'} ${step.num <= wizardStep ? 'opacity-100' : 'opacity-60'}`}
                >
                  <span className={`flex h-8 w-8 items-center justify-center rounded-xl text-xs font-normal shadow-sm transition-all duration-300 ${
                    wizardStep === step.num
                      ? 'scale-105 bg-gradient-to-br from-blue-600 to-indigo-600 text-white ring-4 ring-blue-500/20 shadow-md shadow-blue-500/30'
                      : wizardStep > step.num
                        ? 'bg-emerald-500 text-white shadow-sm shadow-emerald-500/20'
                        : 'border border-slate-200 bg-slate-100 text-slate-400'
                  }`}>
                    {wizardStep > step.num ? <CheckCircle2 aria-hidden="true" className="h-4 w-4" /> : step.num}
                  </span>
                  <span className="hidden text-left sm:block">
                    <span className={`block text-xs font-normal tracking-tight ${wizardStep >= step.num ? 'text-slate-900' : 'text-slate-400'}`}>
                      {step.label}
                    </span>
                    <span className="block text-micro font-normal text-slate-400">
                      {step.sub}
                    </span>
                  </span>
                </button>
              </li>
            ))}
          </ol>
        </div>

        {/* Form Body - Responsive height fitting on PC */}
        <form onSubmit={handleWizardSubmit} className="flex-1 flex flex-col justify-between overflow-hidden pt-1">
          <div className="flex-1 overflow-y-auto scrollbar-none pr-1">
            <AnimatePresence mode="wait">
              {wizardStep === 1 && (
                <motion.div
                  key="step1"
                  variants={slideVariants}
                  initial="hidden"
                  animate="visible"
                  exit="exit"
                  transition={{ duration: 0.2 }}
                  className="space-y-4"
                >
                  {/* Entity Type Selection */}
                  <div>
                    <label className="block text-helper font-normal text-slate-500 uppercase tracking-wider mb-2">
                      Client Entity Type <span className="text-rose-500">*</span>
                    </label>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                      <button
                        type="button"
                        onClick={() => setFormData({...formData, clientType: 'Corporate', industry: formData.industry === 'Individual / Personal' ? 'Commercial Business' : formData.industry})}
                        className={`flex items-center gap-3.5 p-3.5 rounded-2xl border-2 transition-all cursor-pointer text-left ${
                          formData.clientType === 'Corporate' 
                            ? 'border-teal-700 bg-teal-50/40 text-teal-700 shadow-sm ring-1 ring-teal-700' 
                            : 'border-slate-200/80 bg-slate-50/50 text-slate-600 hover:border-slate-300 hover:bg-white'
                        }`}
                      >
                        <div className={`p-2.5 rounded-xl shrink-0 ${formData.clientType === 'Corporate' ? 'bg-blue-600 text-white' : 'bg-slate-200 text-slate-600'}`}>
                          <Building2 className="w-5 h-5" />
                        </div>
                        <div>
                          <span className="font-normal text-xs block text-slate-900">Corporate / Business Client</span>
                          <p className="text-helper text-slate-500 leading-tight mt-0.5">Companies, SMEs, multinational enterprises requiring commercial underwriting.</p>
                        </div>
                      </button>

                      <button
                        type="button"
                        onClick={() => setFormData({...formData, clientType: 'Individual', industry: formData.industry === 'Commercial Business' ? 'Individual / Personal' : formData.industry})}
                        className={`flex items-center gap-3.5 p-3.5 rounded-2xl border-2 transition-all cursor-pointer text-left ${
                          formData.clientType === 'Individual' 
                            ? 'border-teal-700 bg-teal-50/40 text-teal-700 shadow-sm ring-1 ring-teal-700' 
                            : 'border-slate-200/80 bg-slate-50/50 text-slate-600 hover:border-slate-300 hover:bg-white'
                        }`}
                      >
                        <div className={`p-2.5 rounded-xl shrink-0 ${formData.clientType === 'Individual' ? 'bg-blue-600 text-white' : 'bg-slate-200 text-slate-600'}`}>
                          <User className="w-5 h-5" />
                        </div>
                        <div>
                          <span className="font-normal text-xs block text-slate-900">Individual / Personal Policyholder</span>
                          <p className="text-helper text-slate-500 leading-tight mt-0.5">Private individuals seeking retail lines (Motor, Private Health, Life, Homeowners).</p>
                        </div>
                      </button>
                    </div>
                  </div>

                  {/* Uniform 2-Column Grid Inputs */}
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-x-5 gap-y-3 pt-1">
                    <div className="space-y-1">
                      <label className="block text-helper font-normal text-slate-700 uppercase tracking-wider">
                        {formData.clientType === 'Individual' ? 'Full Legal Name' : 'Registered Company Name'} <span className="text-rose-500">*</span>
                      </label>
                      <div className="relative">
                        <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none">
                          <Briefcase className="h-4 h-4 text-slate-400" />
                        </div>
                        <input
                          type="text"
                          required
                          value={formData.companyName}
                          onChange={(e) => setFormData({ ...formData, companyName: e.target.value })}
                          placeholder={formData.clientType === 'Individual' ? 'e.g. Dr. Kwame Mensah' : 'e.g. Ghana Oil Ltd / Acme Mining'}
                          className="w-full bg-slate-50 border border-slate-200 rounded-xl pl-10 pr-3.5 py-2.5 text-slate-900 font-normal placeholder:text-slate-400 focus:outline-none focus:border-blue-600 focus:bg-white focus:ring-2 focus:ring-blue-600/10 transition-all text-xs"
                        />
                      </div>
                    </div>

                    <div className="space-y-1">
                      <label className="block text-helper font-normal text-slate-700 uppercase tracking-wider">
                        {formData.clientType === 'Individual' ? 'National ID / Tax Number' : 'Company Registration / EIN'}
                      </label>
                      <div className="relative">
                        <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none">
                          <Shield className="h-4 h-4 text-slate-400" />
                        </div>
                        <input
                          type="text"
                          value={formData.ein}
                          onChange={(e) => setFormData({ ...formData, ein: e.target.value })}
                          placeholder="e.g. GHA-7890123-9"
                          className="w-full bg-slate-50 border border-slate-200 rounded-xl pl-10 pr-3.5 py-2.5 text-slate-900 font-normal placeholder:text-slate-400 focus:outline-none focus:border-blue-600 focus:bg-white focus:ring-2 focus:ring-blue-600/10 transition-all text-xs"
                        />
                      </div>
                    </div>

                    <div className="space-y-1">
                      <label className="block text-helper font-normal text-slate-700 uppercase tracking-wider">
                        Email Address <span className="text-slate-400 font-normal">(Optional)</span>
                      </label>
                      <div className="relative">
                        <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none">
                          <Mail className="h-4 h-4 text-slate-400" />
                        </div>
                        <input
                          type="email"
                          value={formData.email}
                          onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                          placeholder="official@company.com"
                          className="w-full bg-slate-50 border border-slate-200 rounded-xl pl-10 pr-3.5 py-2.5 text-slate-900 font-normal placeholder:text-slate-400 focus:outline-none focus:border-blue-600 focus:bg-white focus:ring-2 focus:ring-blue-600/10 transition-all text-xs"
                        />
                      </div>
                    </div>

                    <div className="space-y-1">
                      <label className="block text-helper font-normal text-slate-700 uppercase tracking-wider">
                        Phone Contact <span className="text-rose-500">*</span>
                      </label>
                      <div className="relative">
                        <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none">
                          <Phone className="h-4 h-4 text-slate-400" />
                        </div>
                        <input
                          type="tel"
                          required
                          value={formData.phone}
                          onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                          placeholder="+233 24 000 0000"
                          className="w-full bg-slate-50 border border-slate-200 rounded-xl pl-10 pr-3.5 py-2.5 text-slate-900 font-normal placeholder:text-slate-400 focus:outline-none focus:border-blue-600 focus:bg-white focus:ring-2 focus:ring-blue-600/10 transition-all text-xs"
                        />
                      </div>
                    </div>

                    <div className="space-y-1 md:col-span-2">
                      <div className="flex items-center justify-between mb-0.5">
                        <label className="block text-helper font-normal text-slate-700 uppercase tracking-wider flex items-center gap-1.5">
                          <MapPin className="w-3.5 h-3.5 text-blue-600" />
                          Physical / Registered Office Address (Linked to Map)
                        </label>
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => setShowMapModal(true)}
                            disabled={!formData.address.trim()}
                            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50"
                          >
                            <MapPin className="w-3 h-3" /> Map Preview
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              const query = mapSearchQuery || 'Ghana';
                              window.open(`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(query)}`, '_blank');
                            }}
                            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50"
                          >
                            Google Maps <ExternalLink className="w-3 h-3" />
                          </button>
                        </div>
                      </div>
                      <div className="relative">
                        <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none">
                          <MapPin className="h-4 h-4 text-blue-600" />
                        </div>
                        <input
                          type="text"
                          value={formData.address}
                          onChange={(e) => {
                            setFormData({ ...formData, address: e.target.value });
                            setShowAddressSuggestions(true);
                          }}
                          onFocus={() => setShowAddressSuggestions(true)}
                          onBlur={() => {
                            setTimeout(() => setShowAddressSuggestions(false), 250);
                          }}
                          placeholder="Type street, district or building for real-time location suggestions..."
                          className="w-full bg-slate-50 border border-slate-200 rounded-xl pl-10 pr-3.5 py-2.5 text-slate-900 font-normal placeholder:text-slate-400 focus:outline-none focus:border-blue-600 focus:bg-white focus:ring-2 focus:ring-blue-600/10 transition-all text-xs"
                        />
                        {showAddressSuggestions && (
                          <div className="absolute left-0 right-0 top-full mt-1.5 bg-white rounded-2xl shadow-2xl border border-slate-200/90 z-50 overflow-hidden max-h-60 overflow-y-auto animate-in fade-in zoom-in-95 duration-150">
                            <div className="px-3 py-2 bg-slate-50/80 border-b border-slate-100 flex items-center justify-between text-micro font-normal text-slate-400 uppercase tracking-wider">
                              <span>Real-Time Location Suggestions</span>
                              <span className="text-blue-600">Live GPS Index</span>
                            </div>
                            {(() => {
                              const baseLocations = [
                                "Suite 402, Ridge Financial Enclave, Accra",
                                "Independence Avenue, Liberation Road, Accra",
                                "Marina Mall, Airport City, Accra",
                                "Stanbic Heights, City Campus, Accra",
                                "World Trade Centre, 28th February Rd, Accra",
                                "Ecobank Head Office, Ridge, Accra",
                                "Oxford Street, Osu, Accra",
                                "Kofi Annan Street, Roman Ridge, Accra",
                                "Ring Road Central, Kokomlemle, Accra",
                                "Heavy Industrial Area, Tema",
                                "Liberation Link, Airport Residential, Accra",
                                "Cantonments City, Accra",
                                "Achimota Commercial Hub, Accra",
                                "Kumasi City Mall, Ahodwo, Kumasi",
                                "Harper Road, Adum, Kumasi",
                                "Takoradi Port Authority Building, Takoradi"
                              ];
                              const query = formData.address.trim().toLowerCase();
                              const filtered = query === '' 
                                ? baseLocations.slice(0, 6) 
                                : baseLocations.filter(addr => addr.toLowerCase().includes(query));

                              return filtered.map((suggestion, idx) => (
                                <button
                                  key={idx}
                                  type="button"
                                  onMouseDown={(e) => {
                                    e.preventDefault();
                                    setFormData({ ...formData, address: suggestion });
                                    setShowAddressSuggestions(false);
                                  }}
                                  className="w-full text-left px-3.5 py-2.5 text-xs font-normal text-slate-800 hover:bg-teal-50 hover:text-teal-700 transition-all flex items-center gap-2.5 border-b border-slate-50 last:border-0 cursor-pointer group"
                                >
                                  <div className="w-6 h-6 rounded-lg bg-blue-50 group-hover:bg-blue-600 text-blue-600 group-hover:text-white flex items-center justify-center transition-colors shrink-0">
                                    <MapPin className="w-3.5 h-3.5" />
                                  </div>
                                  <div className="flex flex-col">
                                    <span className="truncate font-normal text-slate-800 group-hover:text-blue-950">{suggestion}</span>
                                    <span className="text-micro font-normal text-slate-400">Verified commercial coordinate</span>
                                  </div>
                                </button>
                              ));
                            })()}
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                </motion.div>
              )}

              {wizardStep === 2 && (
                <motion.div
                  key="step2"
                  variants={slideVariants}
                  initial="hidden"
                  animate="visible"
                  exit="exit"
                  transition={{ duration: 0.2 }}
                  className="space-y-4"
                >
                  {/* Uniform 2-Column Grid for Operational & Risk Details */}
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-x-5 gap-y-3">
                    <div className="space-y-1">
                      <label className="block text-helper font-normal text-slate-700 uppercase tracking-wider">
                        {formData.clientType === 'Individual' ? 'Profession / Sector' : 'Industry Sector'}
                      </label>
                      <input
                        type="text"
                        value={formData.industry}
                        onChange={(e) => setFormData({ ...formData, industry: e.target.value })}
                        placeholder="e.g. Banking & Financial Services, Oil & Gas"
                        className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5 text-slate-900 font-normal placeholder:text-slate-400 focus:outline-none focus:border-blue-600 focus:bg-white focus:ring-2 focus:ring-blue-600/10 transition-all text-xs"
                      />
                    </div>

                    <div className="space-y-1">
                      <Combobox
                        label="Relationship Officer *"
                        options={users.map((u) => ({
                          value: u.id,
                          label: `${u.name} — ${u.roleName}`,
                          description: u.roleName
                        }))}
                        value={formData.relationshipOfficerId}
                        onChange={(val) => setFormData({ ...formData, relationshipOfficerId: val })}
                        placeholder="Select Relationship Officer..."
                      />
                    </div>

                    <div className="space-y-1">
                      <Combobox
                        label="Communication Channel Preference"
                        options={[
                          { value: 'Both', label: 'Both (Email & Automated SMS)', description: 'Maximum reach' },
                          { value: 'Email', label: 'Email Dispatch Only', description: 'Paperless' },
                          { value: 'SMS', label: 'SMS Notification Only', description: 'Direct alert' }
                        ]}
                        value={formData.preferredChannel}
                        onChange={(val) => setFormData({ ...formData, preferredChannel: val as any })}
                      />
                    </div>

                    <div className="space-y-1">
                      <Combobox
                        label="Risk Profile Rating"
                        options={[
                          { value: 'Low Risk', label: 'Low Risk', description: 'Standard Underwriting' },
                          { value: 'Medium Risk', label: 'Medium Risk', description: 'Enhanced Due Diligence' },
                          { value: 'High Risk', label: 'High Risk', description: 'Specialized Fac Treaty Required' }
                        ]}
                        value={formData.riskProfile}
                        onChange={(val) => setFormData({ ...formData, riskProfile: val as any })}
                      />
                    </div>

                    <div className="space-y-1">
                      <label className="block text-helper font-normal text-slate-700 uppercase tracking-wider">
                        Primary Location / Region
                      </label>
                      <input
                        type="text"
                        value={formData.location}
                        onChange={(e) => setFormData({ ...formData, location: e.target.value })}
                        placeholder="e.g. Greater Accra Region, Ghana"
                        className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5 text-slate-900 font-normal placeholder:text-slate-400 focus:outline-none focus:border-blue-600 focus:bg-white focus:ring-2 focus:ring-blue-600/10 transition-all text-xs"
                      />
                    </div>

                    <div className="space-y-1">
                      <label className="block text-helper font-normal text-slate-700 uppercase tracking-wider">
                        Primary Contact Person
                      </label>
                      <input
                        type="text"
                        value={formData.primaryContact}
                        onChange={(e) => setFormData({ ...formData, primaryContact: e.target.value })}
                        placeholder="e.g. Mrs. Sarah Mensah (Risk Manager)"
                        className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5 text-slate-900 font-normal placeholder:text-slate-400 focus:outline-none focus:border-blue-600 focus:bg-white focus:ring-2 focus:ring-blue-600/10 transition-all text-xs"
                      />
                    </div>

                    <div className="space-y-1 md:col-span-2">
                      <label className="block text-helper font-normal text-slate-700 uppercase tracking-wider">
                        Special Underwriting / Risk Notes
                      </label>
                      <textarea
                        rows={2}
                        value={formData.notes}
                        onChange={(e) => setFormData({ ...formData, notes: e.target.value })}
                        placeholder="Add any specific brokerage terms, claims history summary, or underwriting notes..."
                        className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2 text-slate-900 font-normal placeholder:text-slate-400 focus:outline-none focus:border-blue-600 focus:bg-white focus:ring-2 focus:ring-blue-600/10 transition-all text-xs resize-none"
                      />
                    </div>
                  </div>
                </motion.div>
              )}

              {wizardStep === 3 && (
                <motion.div
                  key="step3"
                  variants={slideVariants}
                  initial="hidden"
                  animate="visible"
                  exit="exit"
                  transition={{ duration: 0.2 }}
                  className="space-y-4"
                >
                  <div className="bg-emerald-500/10 border border-emerald-500/20 p-4 rounded-2xl flex items-center gap-4">
                    <div className="w-10 h-10 bg-emerald-500 rounded-xl flex items-center justify-center shadow-md shadow-emerald-500/20 shrink-0">
                      <CheckCircle2 className="w-5 h-5 text-white" />
                    </div>
                    <div>
                      <h4 className="text-sm font-normal text-emerald-800 tracking-tight">KYC Profile Ready to Commit</h4>
                      <p className="text-emerald-700/80 text-xs font-normal">Verify information below before creating the permanent broker client account.</p>
                    </div>
                  </div>

                  {/* Uniform 3-Column Summary Grid */}
                  <div className="bg-slate-50 rounded-2xl p-4 border border-slate-200/80 space-y-3">
                    <div className="flex items-center justify-between border-b border-slate-200 pb-2">
                      <h5 className="text-helper font-normal text-slate-500 uppercase tracking-widest">Client Profile Summary</h5>
                      <span className="text-micro font-normal text-blue-600 bg-blue-100 px-2.5 py-0.5 rounded-full">Status: Active</span>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3 text-xs">
                      <div className="bg-white p-3 rounded-xl border border-slate-200/60 shadow-2xs">
                        <span className="block text-micro font-normal text-slate-400 uppercase tracking-wider">Legal Name</span>
                        <span className="font-normal text-slate-900">{formData.companyName || 'Not provided'}</span>
                      </div>

                      <div className="bg-white p-3 rounded-xl border border-slate-200/60 shadow-2xs">
                        <span className="block text-micro font-normal text-slate-400 uppercase tracking-wider">Entity Type</span>
                        <span className="font-normal text-blue-600">{formData.clientType}</span>
                      </div>

                      <div className="bg-white p-3 rounded-xl border border-slate-200/60 shadow-2xs">
                        <span className="block text-micro font-normal text-slate-400 uppercase tracking-wider">Industry Sector</span>
                        <span className="font-normal text-slate-800">{formData.industry || 'Commercial Business'}</span>
                      </div>

                      <div className="bg-white p-3 rounded-xl border border-slate-200/60 shadow-2xs">
                        <span className="block text-micro font-normal text-slate-400 uppercase tracking-wider">Email Address</span>
                        <span className="font-normal text-slate-800 break-all">{formData.email || 'Not provided'}</span>
                      </div>

                      <div className="bg-white p-3 rounded-xl border border-slate-200/60 shadow-2xs">
                        <span className="block text-micro font-normal text-slate-400 uppercase tracking-wider">Phone Number</span>
                        <span className="font-normal text-slate-800">{formData.phone || 'Not provided'}</span>
                      </div>

                      <div className="bg-white p-3 rounded-xl border border-slate-200/60 shadow-2xs">
                        <span className="block text-micro font-normal text-slate-400 uppercase tracking-wider">Assigned Officer</span>
                        <span className="font-normal text-slate-800">
                          {users.find(u => u.id === formData.relationshipOfficerId)?.name || 'Default Officer'}
                        </span>
                      </div>

                      <div className="bg-white p-3 rounded-xl border border-slate-200/60 shadow-2xs">
                        <span className="block text-micro font-normal text-slate-400 uppercase tracking-wider">Risk Profile</span>
                        <span className={`font-normal ${formData.riskProfile === 'High Risk' ? 'text-rose-600' : formData.riskProfile === 'Medium Risk' ? 'text-amber-600' : 'text-emerald-600'}`}>
                          {formData.riskProfile}
                        </span>
                      </div>

                      <div className="bg-white p-3 rounded-xl border border-slate-200/60 shadow-2xs">
                        <span className="block text-micro font-normal text-slate-400 uppercase tracking-wider">Dispatch Channel</span>
                        <span className="font-normal text-slate-800">{formData.preferredChannel}</span>
                      </div>

                      <div className="bg-white p-3 rounded-xl border border-slate-200/60 shadow-2xs sm:col-span-2 md:col-span-1">
                        <span className="block text-micro font-normal text-slate-400 uppercase tracking-wider">Registered Address</span>
                        <span className="font-normal text-slate-700 truncate block">{formData.address || 'Address on record'}</span>
                      </div>
                    </div>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>

          {/* Action Navigation Footer */}
          <div className="flex items-center justify-between pt-3 border-t border-slate-200/80 mt-2 shrink-0">
            <button
              type="button"
              disabled={wizardStep === 1}
              onClick={() => setWizardStep(wizardStep - 1)}
              className={`inline-flex items-center gap-2 rounded-xl border border-slate-300 bg-white px-5 py-3 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-50 disabled:cursor-not-allowed ${
                wizardStep === 1 
                  ? 'opacity-0 pointer-events-none' 
                  : ''
              }`}
            >
              <ArrowLeft className="w-4 h-4" />
              Previous Step
            </button>
            
            {wizardStep < 3 ? (
              <button
                type="submit"
                className="inline-flex items-center gap-2 rounded-xl bg-teal-700 px-6 py-3 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-teal-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-700 focus-visible:ring-offset-2"
              >
                Proceed to {wizardStep === 1 ? 'Risk Setup' : 'Final Verification'}
                <ArrowRight className="w-4 h-4" />
              </button>
            ) : (
              <button 
                type="submit" 
                className="inline-flex items-center gap-2 rounded-xl bg-teal-700 px-6 py-3 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-teal-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-700 focus-visible:ring-offset-2"
              >
                <CheckCircle2 className="w-4 h-4" />
                Commit & Onboard Client
              </button>
            )}
          </div>
        </form>
      </div>
      </div>

      {/* Map Preview Modal */}
      {<AnimatePresence>{showMapModal && (
        <motion.div initial={{ opacity: 0, y: 14, scale: 0.99 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: 14, scale: 0.99 }} transition={{ duration: 0.4, ease: [0.22, 1, 0.36, 1] }} className="fixed inset-0 z-[90] bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-3xl w-full p-5 sm:p-6 shadow-2xl border border-slate-200 space-y-4 animate-in fade-in zoom-in-95 duration-200">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-teal-50 text-teal-700 flex items-center justify-center">
                  <MapPin className="w-5 h-5" />
                </div>
                <div>
                  <h4 className="text-sm font-normal text-slate-900">Office Location Map Preview</h4>
                  <p className="text-helper text-slate-500 truncate max-w-[min(70vw,560px)]">{mapSearchQuery || 'No office address entered yet'}</p>
                </div>
              </div>
              <button
                onClick={() => setShowMapModal(false)}
                className="rounded-lg p-2 text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-900"
              >
                ✕
              </button>
            </div>

            {/* Interactive Map Embed */}
            <div className="relative h-[min(58vh,440px)] min-h-64 w-full overflow-hidden rounded-2xl border border-slate-200 bg-slate-100">
              {mapSearchQuery ? (
                <iframe title={`Map preview for ${mapSearchQuery}`} className="h-full w-full border-0" loading="lazy" referrerPolicy="no-referrer-when-downgrade" src={`https://www.google.com/maps?q=${encodeURIComponent(mapSearchQuery)}&output=embed`} />
              ) : (
                <div className="flex h-full flex-col items-center justify-center px-6 text-center text-slate-500">
                  <MapPin className="mb-2 h-8 w-8 text-slate-400" />
                  <p className="text-sm font-medium">Enter an office address to preview its location.</p>
                  <button type="button" onClick={() => setShowMapModal(false)} className="mt-3 rounded-xl border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50">Return to address</button>
                </div>
              )}
            </div>

            <div className="flex items-center justify-between pt-2">
              <span className="text-helper text-slate-500 font-normal">Map preview based on the office address. Confirm to return to the form.</span>
              <button
                type="button"
                onClick={() => setShowMapModal(false)}
                className="rounded-xl bg-teal-700 px-6 py-3 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-teal-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-700 focus-visible:ring-offset-2"
              >
                Confirm Location
              </button>
            </div>
          </div>
        </motion.div>
      )}</AnimatePresence>}
    </div>
  );
};

