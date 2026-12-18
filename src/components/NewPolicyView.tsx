import React, { useState } from 'react';
import { 
  Save, 
  FileText, 
  User, 
  Building2, 
  ShieldCheck, 
  Calendar, 
  DollarSign,
  Briefcase,
  UserCheck,
  CheckCircle2,
  Percent,
  Coins,
  FileSpreadsheet,
  ArrowRight,
  Bookmark,
  Trash2,
  Clock,
  X
} from 'lucide-react';
import { Combobox } from './Combobox';
import { 
  Policy, 
  Client, 
  InsuranceCompanySetting, 
  RiskTypeSetting, 
  BranchSetting,
  UserAccount,
  CurrencySetting,
  TaxSettings,
  RiskCategorySetting
} from '../types';
import { INITIAL_CURRENCIES } from '../mockData';
import { formatAccounting, parseAccounting } from '../utils/formatUtils';
import { calculatePremiumBreakdown } from '../utils/insuranceCalculations';
import { generateRecordId } from '../utils/recordIds';
import { validatePolicyEntry } from '../utils/workflowValidation';
import { getPaymentStatusFromAmount, validatePaymentStatusAmount } from '../utils/policyFinancials';
import { getScheduledTaxRate } from '../utils/taxRateSchedule';

const POLICY_DRAFT_KEY = 'seamless_broker_policy_draft';

const formatPolicyNumberInput = (value: string): string => {
  const normalized = value.replace(/[^a-z0-9]/gi, '').toUpperCase();
  return normalized.length > 3
    ? `${normalized.slice(0, 3)}-${normalized.slice(3)}`
    : normalized;
};

interface NewPolicyViewProps {
  onAddPolicy: (policy: Policy) => void | Promise<void>;
  onBack: () => void;
  clients: Client[];
  initialClientId?: string;
  insuranceCompanies: InsuranceCompanySetting[];
  riskTypes: RiskTypeSetting[];
  branches: BranchSetting[];
  users: UserAccount[];
  currencies?: CurrencySetting[];
  taxSettings?: TaxSettings;
  riskCategories?: RiskCategorySetting[];
}

export const NewPolicyView: React.FC<NewPolicyViewProps> = ({
  onAddPolicy,
  onBack,
  clients,
  initialClientId,
  insuranceCompanies,
  riskTypes,
  branches,
  users,
  currencies,
  taxSettings,
  riskCategories,
}) => {
  const createEmptyPolicyState = () => ({
    clientId: initialClientId || '',
    policyNumber: '',
    riskType: '',
    riskDescription: '',
    insuranceCompany: '',
    annualPremium: 0,
    coverageLimit: '',
    inceptionDate: new Date().toISOString().split('T')[0],
    expiryDate: new Date(Date.now() + 365 * 24 * 60 * 60 * 1000).toISOString().split('T')[0],
    businessType: '',
    currency: 'GHS',
    exchangeRate: 1.0,
    nicCharges: 0,
    relationshipOfficer: '',
    branchId: '',
    paidAmount: 0,
  });

  const [draftSavedAt, setDraftSavedAt] = useState<string | null>(() => {
    try {
      const saved = localStorage.getItem(POLICY_DRAFT_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        return parsed.savedAt || 'Previous session';
      }
    } catch (e) {
      console.error(e);
    }
    return null;
  });

  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const [formErrors, setFormErrors] = useState<Record<string, string>>({});
  const [foreignPremium, setForeignPremium] = useState<number>(0);
  const [savedPolicySummary, setSavedPolicySummary] = useState<Policy | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [newPol, setNewPol] = useState(createEmptyPolicyState);

  const [premiumInput, setPremiumInput] = useState<string>(newPol.annualPremium ? formatAccounting(newPol.annualPremium) : '');
  const [exchangeRateInput, setExchangeRateInput] = useState<string>(newPol.exchangeRate ? String(newPol.exchangeRate) : '1.0');
  const [nicInput, setNicInput] = useState<string>(newPol.nicCharges ? String(newPol.nicCharges) : '');

  const handleSaveDraft = () => {
    try {
      const timeStr = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
      const payload = {
        newPol,
        foreignPremium,
        savedAt: timeStr,
      };
      localStorage.setItem(POLICY_DRAFT_KEY, JSON.stringify(payload));
      setDraftSavedAt(timeStr);
      setToastMsg(`Draft saved locally at ${timeStr}`);
      setTimeout(() => setToastMsg(null), 3000);
    } catch (e) {
      console.error('Failed to save draft', e);
    }
  };

  const handleRestoreDraft = () => {
    try {
      const saved = localStorage.getItem(POLICY_DRAFT_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (parsed.newPol) {
          setNewPol(parsed.newPol);
          const restoredPremium = typeof parsed.foreignPremium === 'number'
            ? parsed.foreignPremium
            : (parsed.newPol.annualPremium || 0) / (parsed.newPol.exchangeRate || 1);
          setPremiumInput(restoredPremium ? formatAccounting(restoredPremium) : '');
          setExchangeRateInput(parsed.newPol.exchangeRate ? String(parsed.newPol.exchangeRate) : '1.0');
          setNicInput(parsed.newPol.nicCharges ? String(parsed.newPol.nicCharges) : '');
        }
        if (typeof parsed.foreignPremium === 'number') {
          setForeignPremium(parsed.foreignPremium);
        }
        setToastMsg('Draft restored successfully');
        setTimeout(() => setToastMsg(null), 3000);
      }
    } catch (e) {
      console.error('Failed to restore draft', e);
    }
  };

  const handleDiscardDraft = () => {
    localStorage.removeItem(POLICY_DRAFT_KEY);
    setDraftSavedAt(null);
    setForeignPremium(0);
    const empty = createEmptyPolicyState();
    setNewPol(empty);
    setPremiumInput(empty.annualPremium ? formatAccounting(empty.annualPremium) : '');
    setExchangeRateInput(empty.exchangeRate ? String(empty.exchangeRate) : '1.0');
    setNicInput(empty.nicCharges ? String(empty.nicCharges) : '');
    setToastMsg('Draft discarded');
    setTimeout(() => setToastMsg(null), 3000);
  };

  // Active risk type & currency calculations
  const currencyOptions = currencies && currencies.length > 0 ? currencies : INITIAL_CURRENCIES;
  const baseCurrency = currencyOptions[0];
  const selectedCurrency = currencyOptions.find((currency) => currency.code === newPol.currency);
  const currSym = newPol.currency ? selectedCurrency?.symbol || newPol.currency : '';
  const isForeignCurrency = Boolean(newPol.currency) && newPol.currency !== baseCurrency.code;

  const selectedRiskTypeObj = riskTypes.find((r) => r.name.toLowerCase().trim() === (newPol.riskType || '').toLowerCase().trim());
  const selectedCategoryObj = selectedRiskTypeObj && riskCategories 
    ? riskCategories.find((c) => c.name.toLowerCase().trim() === (selectedRiskTypeObj.category || '').toLowerCase().trim())
    : null;
  const hasPolicySelections = Boolean(
    newPol.clientId && newPol.riskType && selectedRiskTypeObj && newPol.insuranceCompany
    && newPol.branchId && newPol.relationshipOfficer && newPol.currency && newPol.businessType
  );
  const applyVat = hasPolicySelections ? (selectedCategoryObj
    ? (selectedCategoryObj.applyVat ?? selectedCategoryObj.applyGraTax ?? false)
    : (selectedRiskTypeObj?.applyVat ?? selectedRiskTypeObj?.applyGraTax ?? false)) : false;
  const applyNic = hasPolicySelections ? (selectedCategoryObj
    ? (selectedCategoryObj.applyNicStickerFee ?? true)
    : (selectedRiskTypeObj?.applyNicStickerFee ?? true)) : false;
  const vatPct = getScheduledTaxRate(taxSettings?.vatPercentage ?? taxSettings?.graTaxPercentage ?? 15.0, taxSettings?.vatSchedule, newPol.inceptionDate);
  const whtPct = getScheduledTaxRate(taxSettings?.withholdingTaxPercentage ?? 7.5, taxSettings?.withholdingTaxSchedule, newPol.inceptionDate);

  const brokerageRate = hasPolicySelections ? selectedRiskTypeObj?.brokeragePercentage ?? 15 : 0;
  const summaryGrossPremium = isForeignCurrency
    ? foreignPremium || (newPol.annualPremium || 0) / (newPol.exchangeRate || 1)
    : newPol.annualPremium || 0;
  const summaryNicCharges = isForeignCurrency
    ? (newPol.nicCharges || 0) / (newPol.exchangeRate || 1)
    : newPol.nicCharges || 0;
  const hasEnteredPremium = parseAccounting(premiumInput) > 0;
  const hasSummaryData = Boolean(newPol.currency) && hasEnteredPremium;
  const hasCommissionData = hasPolicySelections && hasSummaryData;
  const premiumBreakdown = calculatePremiumBreakdown({
    grossPremium: summaryGrossPremium,
    nicCharges: summaryNicCharges,
    applyNic,
    applyVat,
    vatPercentage: vatPct,
    brokeragePercentage: brokerageRate,
    withholdingTaxPercentage: whtPct,
  });
  const { grossPremium, nicAmount, vatAmount, grossBrokerageAmount, whtAmount, netBrokerageAmount, netPremium } = {
    ...premiumBreakdown,
    whtAmount: premiumBreakdown.withholdingTaxAmount,
  };
  const paymentStatus = getPaymentStatusFromAmount(newPol.paidAmount ?? 0, newPol.annualPremium);
  const policyPremiumOverpayment = Math.max(0, (newPol.paidAmount ?? 0) - newPol.annualPremium);

  const handleForeignPremiumChange = (val: number) => {
    setForeignPremium(val);
    const rate = newPol.exchangeRate || 1.0;
    const calculatedGhs = val * rate;
    setNewPol({
      ...newPol,
      annualPremium: parseFloat(calculatedGhs.toFixed(2)),
    });
  };

  const handleExchangeRateChange = (rate: number) => {
    const calculatedGhs = foreignPremium * rate;
    setNewPol({
      ...newPol,
      exchangeRate: rate,
      annualPremium: parseFloat(calculatedGhs.toFixed(2)),
    });
  };

  const handleDirectGhsPremiumChange = (ghsVal: number) => {
    setForeignPremium(ghsVal);
    setNewPol({
      ...newPol,
      annualPremium: ghsVal,
    });
  };

  const handleNicChargesChange = (charges: number) => {
    setNewPol({
      ...newPol,
      nicCharges: charges,
    });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    // Validate dropdown fields
    const errors: Record<string, string> = {};
    if (!newPol.clientId) errors.clientId = 'Please select a client.';
    if (!newPol.riskType) errors.riskType = 'Please select a risk type.';
    if (!newPol.insuranceCompany) errors.insuranceCompany = 'Please select an insurer.';
    if (!newPol.branchId) errors.branchId = 'Please select a business office branch.';
    if (!newPol.relationshipOfficer) errors.relationshipOfficer = 'Please select a relationship officer.';
    if (!newPol.currency) errors.currency = 'Please select a currency.';
    if (!newPol.businessType) errors.businessType = 'Please select a business classification.';
    if (Object.keys(errors).length > 0) {
      setFormErrors(errors);
      setToastMsg('Please select a value for all required dropdown fields.');
      setTimeout(() => setToastMsg(null), 4000);
      return;
    }

    const paymentError = validatePaymentStatusAmount(paymentStatus, newPol.paidAmount ?? 0, newPol.annualPremium);
    if (paymentError) {
      setFormErrors({ paidAmount: paymentError });
      setToastMsg(paymentError);
      setTimeout(() => setToastMsg(null), 4000);
      return;
    }

    const policyValidationErrors = validatePolicyEntry({
      policyNumber: newPol.policyNumber,
      clientExists: clients.some((client) => client.id === newPol.clientId),
      insurerIsActive: insuranceCompanies.some((company) => company.name === newPol.insuranceCompany && company.status === 'Active'),
      annualPremium: newPol.annualPremium,
      coverageLimit: parseAccounting(newPol.coverageLimit),
      nicCharges: applyNic ? newPol.nicCharges : 0,
      inceptionDate: newPol.inceptionDate,
      expirationDate: newPol.expiryDate,
    });
    if (Object.keys(policyValidationErrors).length > 0) {
      setFormErrors(policyValidationErrors);
      setToastMsg(Object.values(policyValidationErrors)[0]);
      setTimeout(() => setToastMsg(null), 4000);
      return;
    }

    const clientObj = clients.find((c) => c.id === newPol.clientId);
    const branchObj = branches.find((b) => b.id === newPol.branchId);

    const created: Policy = {
      id: generateRecordId('pol'),
      clientId: newPol.clientId,
      clientName: clientObj?.companyName || 'Unknown Client',
      policyNumber: newPol.policyNumber.trim(),
      riskType: newPol.riskType,
      riskDescription: newPol.riskDescription,
      insuranceCompany: newPol.insuranceCompany,
      effectiveDate: newPol.inceptionDate,
      expirationDate: newPol.expiryDate,
      annualPremium: newPol.annualPremium,
      coverageLimit: newPol.coverageLimit,
      status: 'Active',
      paymentStatus,
      paidAmount: newPol.paidAmount ?? 0,
      isImmutable: false,
      businessType: newPol.businessType === 'New Business' ? 'New' : 'Renewal',
      autoRenewal: false,
      documentIds: [],
      currency: newPol.currency,
      exchangeRate: newPol.exchangeRate || 1.0,
      nicCharges: applyNic ? newPol.nicCharges : 0,
      brokeragePercentage: brokerageRate,
      relationshipOfficer: newPol.relationshipOfficer,
      branchId: newPol.branchId,
      branchName: branchObj?.name || '',
    };

    setIsSaving(true);
    try {
      await onAddPolicy(created);
      localStorage.removeItem(POLICY_DRAFT_KEY);
      setDraftSavedAt(null);
      setSavedPolicySummary(created);
    } catch (error) {
      setToastMsg(error instanceof Error ? error.message : 'Policy could not be saved. Please try again.');
      setTimeout(() => setToastMsg(null), 5000);
    } finally {
      setIsSaving(false);
    }
  };

  // Render post-save calculation receipt screen
  if (savedPolicySummary) {
    const savedRiskTypeObj = riskTypes.find((r) => r.name.toLowerCase().trim() === (savedPolicySummary.riskType || '').toLowerCase().trim());
    const savedCategoryObj = savedRiskTypeObj && riskCategories
      ? riskCategories.find((c) => c.name.toLowerCase().trim() === (savedRiskTypeObj.category || '').toLowerCase().trim())
      : null;
    const savedApplyNic = savedCategoryObj
      ? (savedCategoryObj.applyNicStickerFee ?? true)
      : (savedRiskTypeObj?.applyNicStickerFee ?? true);
    const savedApplyVat = savedCategoryObj
      ? (savedCategoryObj.applyVat ?? savedCategoryObj.applyGraTax ?? false)
      : (savedRiskTypeObj?.applyVat ?? savedRiskTypeObj?.applyGraTax ?? false);
    const savedVatPercentage = getScheduledTaxRate(taxSettings?.vatPercentage ?? taxSettings?.graTaxPercentage ?? 15.0, taxSettings?.vatSchedule, savedPolicySummary.effectiveDate);
    const savedWithholdingPercentage = getScheduledTaxRate(taxSettings?.withholdingTaxPercentage ?? 7.5, taxSettings?.withholdingTaxSchedule, savedPolicySummary.effectiveDate);
    const savedBrokerageRate = savedPolicySummary.brokeragePercentage ?? 15;
    const savedIsForeignCurrency = Boolean(savedPolicySummary.currency) && savedPolicySummary.currency !== baseCurrency.code;
    const savedExchangeRate = savedPolicySummary.exchangeRate || 1;
    const savedBreakdown = calculatePremiumBreakdown({
      grossPremium: savedIsForeignCurrency ? savedPolicySummary.annualPremium / savedExchangeRate : savedPolicySummary.annualPremium,
      nicCharges: savedIsForeignCurrency ? (savedPolicySummary.nicCharges ?? 0) / savedExchangeRate : savedPolicySummary.nicCharges ?? 0,
      applyNic: savedApplyNic,
      applyVat: savedApplyVat,
      vatPercentage: savedVatPercentage,
      brokeragePercentage: savedBrokerageRate,
      withholdingTaxPercentage: savedWithholdingPercentage,
    });
    const savedBrokerageAmount = savedBreakdown.grossBrokerageAmount;
    const savedNicAmount = savedBreakdown.nicAmount;
    const savedNetPremium = savedBreakdown.netPremium;

    const savedCurrencyObj = (currencies && currencies.length > 0 ? currencies : INITIAL_CURRENCIES).find(c => c.code === savedPolicySummary.currency);
    const savedCurrencySymbol = savedCurrencyObj?.symbol || '$';

    return (
      <div className="fixed inset-0 z-[70] flex justify-end animate-in fade-in duration-200">
        <button type="button" aria-label="Close policy confirmation" onClick={onBack} className="absolute inset-0 bg-slate-950/60 backdrop-blur-[2px]" />
        <div role="dialog" aria-modal="true" aria-labelledby="policy-saved-title" className="relative flex h-full w-full max-w-[1200px] flex-col overflow-y-auto bg-white p-5 shadow-2xl  sm:w-[min(68vw,1200px)] sm:p-8">
        <button type="button" aria-label="Close policy confirmation" onClick={onBack} className="absolute right-5 top-5 z-10 rounded-lg p-2 text-slate-500 hover:bg-slate-100 hover:text-slate-900 sm:right-8 sm:top-8">
          <X className="h-5 w-5" />
        </button>
        <div className="max-w-xl mx-auto w-full space-y-6 animate-in fade-in slide-in-from-bottom-4 duration-500">
        <div className="apple-card p-8 border border-black/[0.08] bg-white text-center space-y-6 shadow-xs">
          <div className="flex justify-center">
            <div className="w-12 h-12 rounded-full bg-black/[0.02] border border-black/[0.06] flex items-center justify-center text-apple-dark">
              <CheckCircle2 className="w-5 h-5 stroke-[1.5]" />
            </div>
          </div>
          <div>
            <h1 id="policy-saved-title" className="text-2xl font-normal tracking-tight text-apple-dark">Policy Saved Successfully!</h1>
            <p className="text-xs text-black/40 font-medium mt-1">Transaction registered and ledger entries generated.</p>
          </div>

          <div className="text-left space-y-4">
            {/* Policy Details Section */}
            <div className="border border-black/[0.06] rounded-2xl p-5 space-y-4 bg-black/[0.01]">
              <div className="flex items-center justify-between border-b border-black/[0.05] pb-3">
                <div>
                  <span className="text-micro font-mono px-2 py-0.5 bg-black/5 text-black/60 rounded-md uppercase tracking-wider">
                    {savedPolicySummary.policyNumber}
                  </span>
                  <h3 className="text-sm font-medium text-apple-dark mt-1.5">{savedPolicySummary.clientName}</h3>
                </div>
                <div className="text-right">
                  <span className="text-micro block text-black/30 uppercase tracking-wider mb-1">Receipt Status</span>
                  <span className={`px-2.5 py-0.5 rounded-full text-micro font-semibold border ${
                    savedPolicySummary.paymentStatus === 'Paid'
                      ? 'bg-emerald-500/5 text-emerald-600 border-emerald-500/10'
                      : savedPolicySummary.paymentStatus === 'Part Payment'
                      ? 'bg-amber-500/5 text-amber-600 border-amber-500/10'
                      : 'bg-rose-500/5 text-rose-600 border-rose-500/10'
                  }`}>
                    {savedPolicySummary.paymentStatus}
                  </span>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-y-4 gap-x-6 text-xs">
                <div>
                  <span className="text-black/40 block mb-0.5 font-medium">Insurance Company</span>
                  <span className="font-normal text-apple-dark">{savedPolicySummary.insuranceCompany}</span>
                </div>
                <div>
                  <span className="text-black/40 block mb-0.5 font-medium">Risk Type</span>
                  <span className="font-normal text-apple-dark">{savedPolicySummary.riskType}</span>
                </div>
                <div>
                  <span className="text-black/40 block mb-0.5 font-medium">Cover Period</span>
                  <span className="font-normal text-apple-dark">{savedPolicySummary.effectiveDate} to {savedPolicySummary.expirationDate}</span>
                </div>
                <div>
                  <span className="text-black/40 block mb-0.5 font-medium">Sum Insured / Limit</span>
                  <span className="font-mono text-apple-dark font-normal">{savedPolicySummary.coverageLimit}</span>
                </div>
              </div>
            </div>

            {/* Financial Calculation Section */}
            <div className="border border-black/[0.06] rounded-2xl p-5 space-y-3 bg-white">
              <h4 className="text-micro font-semibold text-black/40 uppercase tracking-widest mb-1">Financial Ledger Summary</h4>

              {savedApplyVat && savedBreakdown.vatAmount > 0 && (
                <div className="flex justify-between items-center text-xs text-black/50">
                  <span>VAT included in gross premium</span>
                  <span className="font-mono">-{formatAccounting(savedBreakdown.vatAmount, savedCurrencySymbol)}</span>
                </div>
              )}

              <div className="flex justify-between items-center text-xs">
                <span className="text-black/60 font-medium">Gross Premium Amount</span>
                <span className="font-mono text-apple-dark font-medium">
                  {formatAccounting(savedPolicySummary.annualPremium, savedCurrencySymbol)}
                </span>
              </div>

              <div className="flex justify-between items-center text-xs text-black/50">
                <span className="flex items-center gap-1.5">
                  Brokerage Share ({savedBrokerageRate}%)
                </span>
                <span className="font-mono">
                  -{formatAccounting(savedBrokerageAmount, savedCurrencySymbol)}
                </span>
              </div>

              {savedApplyNic && savedNicAmount > 0 && (
                <div className="flex justify-between items-center text-xs text-black/50">
                  <span className="flex items-center gap-1.5">
                    National Insurance Comm. (NIC Sticker fee)
                  </span>
                  <span className="font-mono">
                    -{formatAccounting(savedNicAmount, savedCurrencySymbol)}
                  </span>
                </div>
              )}

              <div className="border-t border-black/[0.06] pt-3 flex justify-between items-center">
                <div>
                  <span className="text-xs font-semibold text-apple-dark">NET PREMIUM</span>
                  <span className="text-micro text-black/30 block tracking-wide mt-0.5">Premium after standard deductions</span>
                </div>
                <span className="text-lg font-bold text-apple-dark font-mono">
                  {formatAccounting(savedNetPremium, savedCurrencySymbol)}
                </span>
              </div>
            </div>
          </div>

          {/* Action Buttons */}
          <div className="flex flex-col sm:flex-row items-center justify-center gap-3 pt-2">
            <button
              onClick={() => {
                setSavedPolicySummary(null);
                setForeignPremium(0);
                setNewPol(createEmptyPolicyState());
              }}
              className="w-full sm:w-auto px-6 py-2.5 bg-black/[0.02] hover:bg-black/[0.05] active:bg-black/[0.08] text-apple-dark font-medium text-xs rounded-full transition-all flex items-center justify-center gap-2 border border-black/[0.05] cursor-pointer"
            >
              <Save className="w-3.5 h-3.5" />
              <span>Create Another Policy</span>
            </button>
            <button
              onClick={onBack}
              className="w-full sm:w-auto px-6 py-2.5 bg-apple-dark hover:bg-black text-white font-medium text-xs rounded-full transition-all flex items-center justify-center gap-2 cursor-pointer shadow-sm"
            >
              <span>Go to Policy Repository</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
        </div>
        </div>
      </div>
    );
  }

  return (
    <div className="fixed inset-0 z-[70] flex justify-end animate-in fade-in duration-200">
      <button type="button" aria-label="Close new policy form" onClick={onBack} className="absolute inset-0 bg-slate-950/60 backdrop-blur-[2px]" />
      <div role="dialog" aria-modal="true" aria-labelledby="new-policy-title" className="relative flex h-full w-full max-w-[1200px] flex-col bg-white shadow-2xl  sm:w-[min(68vw,1200px)]">
      <div className="sticky top-0 z-20 flex shrink-0 items-center justify-between border-b border-slate-200 bg-white px-5 py-5 sm:px-8">
        <div>
          <h1 id="new-policy-title" className="text-2xl font-semibold tracking-tight text-slate-900">New Policy</h1>
          <p className="mt-1 text-sm text-slate-500">Add policy details and review the premium breakdown.</p>
        </div>
        <button type="button" aria-label="Close new policy form" onClick={onBack} className="rounded-lg p-2 text-slate-500 hover:bg-slate-100 hover:text-slate-900">
          <X className="h-5 w-5" />
        </button>
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto p-5 sm:p-8">
      <div className="mx-auto max-w-7xl space-y-5 animate-in fade-in slide-in-from-bottom-4 duration-500">

      {toastMsg && (
        <div className="bg-emerald-500/10 border border-emerald-500/20 text-emerald-800 px-4 py-3 rounded-2xl text-sm font-normal flex items-center justify-between animate-in fade-in duration-300">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-600" />
            <span>{toastMsg}</span>
          </div>
        </div>
      )}

      {draftSavedAt && (
        <div className="bg-amber-500/10 border border-amber-500/20 text-amber-900 px-5 py-3.5 rounded-2xl text-sm font-medium flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <Clock className="w-4 h-4 text-amber-600 shrink-0" />
            <span>
              A saved draft is available (saved at <strong>{draftSavedAt}</strong>).
            </span>
          </div>
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={handleRestoreDraft}
              className="text-xs text-teal-700 hover:text-teal-700 font-normal hover:underline flex items-center gap-1 cursor-pointer"
            >
              Restore Draft
            </button>
            <button
              type="button"
              onClick={handleDiscardDraft}
              className="text-xs text-teal-700 hover:text-teal-700 font-normal hover:underline flex items-center gap-1 cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" />
              Discard Draft
            </button>
          </div>
        </div>
      )}

      <form id="new-policy-form" onSubmit={handleSubmit} className="grid grid-cols-1 lg:grid-cols-3 gap-8 items-start">
        {/* Left Side: Inputs Form (2/3 width) */}
        <div className="lg:col-span-2 space-y-6">
          <div className="apple-card p-8 space-y-6">
            <div className="flex items-center gap-3 border-b border-black/[0.03] pb-4 mb-2">
              <div className="p-2 bg-apple-teal/10 rounded-xl text-apple-teal">
                <FileText className="w-5 h-5" />
              </div>
              <h2 className="font-normal text-apple-dark">Policy Details</h2>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
              <div className="space-y-2">
                <Combobox
                  label="Client *"
                  options={clients.map(c => ({
                    value: c.id,
                    label: c.companyName || c.name,
                    description: `${c.clientType} • ${c.email}`
                  }))}
                  value={newPol.clientId}
                  onChange={(val) => {
                    setNewPol({ ...newPol, clientId: val });
                    if (formErrors.clientId) {
                      setFormErrors(prev => {
                        const copy = { ...prev };
                        delete copy.clientId;
                        return copy;
                      });
                    }
                  }}
                  placeholder="Select a client..."
                  searchPlaceholder="Search clients..."
                  error={formErrors.clientId}
                />
              </div>

              <div className="space-y-2">
                <label className="block text-helper font-normal text-black/40 uppercase tracking-widest ml-1">Policy Number *</label>
                <input
                  type="text"
                  value={newPol.policyNumber}
                  onChange={(e) => setNewPol({ ...newPol, policyNumber: formatPolicyNumberInput(e.target.value) })}
                  placeholder="Enter policy number"
                  className="w-full bg-black/[0.02] border border-black/[0.05] rounded-2xl px-5 py-3.5 text-sm text-apple-dark font-normal focus:outline-none focus:border-apple-teal/30 focus:bg-white transition-all font-mono"
                  required
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
              <div className="space-y-2">
                <Combobox
                  label="Risk Type *"
                  options={riskTypes.filter((riskType) => riskType.status === 'Active').map(r => ({
                    value: r.name,
                    label: r.name,
                    description: `${r.brokeragePercentage ?? 15}% Brokerage Share`
                  }))}
                  value={newPol.riskType}
                  onChange={(val) => {
                    setNewPol({ ...newPol, riskType: val });
                    if (formErrors.riskType) {
                      setFormErrors(prev => {
                        const copy = { ...prev };
                        delete copy.riskType;
                        return copy;
                      });
                    }
                  }}
                  placeholder="Select risk type..."
                  searchPlaceholder="Search risk types..."
                  error={formErrors.riskType}
                />
              </div>

              <div className="space-y-2">
                <label className="block text-helper font-normal text-black/40 uppercase tracking-widest ml-1">Risk Description / Details</label>
                <input
                  type="text"
                  value={newPol.riskDescription}
                  onChange={(e) => setNewPol({ ...newPol, riskDescription: e.target.value })}
                  placeholder="e.g. Warehouse Fire & Safety Coverage"
                  className="w-full bg-black/[0.02] border border-black/[0.05] rounded-2xl px-5 py-3.5 text-sm text-apple-dark font-medium focus:outline-none focus:border-apple-teal/30 focus:bg-white transition-all"
                />
              </div>
            </div>

            <div className="space-y-2">
              <Combobox
                label="Insurance Company / Insurer *"
                options={insuranceCompanies.filter((company) => company.status === 'Active').map(c => ({
                  value: c.name,
                  label: c.name,
                  description: "Registered Carrier"
                }))}
                value={newPol.insuranceCompany}
                onChange={(val) => {
                  setNewPol({ ...newPol, insuranceCompany: val });
                  if (formErrors.insuranceCompany) {
                    setFormErrors(prev => {
                      const copy = { ...prev };
                      delete copy.insuranceCompany;
                      return copy;
                    });
                  }
                }}
                placeholder="Select insurer..."
                searchPlaceholder="Search insurers..."
                error={formErrors.insuranceCompany}
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
              <div className="space-y-2">
                <Combobox
                  label="Business Office Branch *"
                  options={branches.filter((branch) => branch.status === 'Active').map(b => ({
                    value: b.id,
                    label: b.name
                  }))}
                  value={newPol.branchId}
                  onChange={(val) => {
                    setNewPol({ ...newPol, branchId: val });
                    if (formErrors.branchId) {
                      setFormErrors(prev => {
                        const copy = { ...prev };
                        delete copy.branchId;
                        return copy;
                      });
                    }
                  }}
                  placeholder="Select branch..."
                  error={formErrors.branchId}
                />
              </div>

              <div className="space-y-2">
                <Combobox
                  label="Relationship Officer *"
                  options={users.filter((account) => account.status === 'Active').map(u => ({
                    value: u.name,
                    label: u.name,
                    description: u.roleName
                  }))}
                  value={newPol.relationshipOfficer}
                  onChange={(val) => {
                    setNewPol({ ...newPol, relationshipOfficer: val });
                    if (formErrors.relationshipOfficer) {
                      setFormErrors(prev => {
                        const copy = { ...prev };
                        delete copy.relationshipOfficer;
                        return copy;
                      });
                    }
                  }}
                  placeholder="Select officer..."
                  error={formErrors.relationshipOfficer}
                />
              </div>
            </div>
          </div>

          <div className="apple-card p-8 space-y-6">
            <div className="flex items-center gap-3 border-b border-black/[0.03] pb-4 mb-2">
              <div className="p-2 bg-emerald-500/10 rounded-xl text-emerald-600">
                <DollarSign className="w-5 h-5" />
              </div>
              <h2 className="font-normal text-apple-dark">Financials & Coverage</h2>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
              <div className="space-y-2">
                <Combobox
                  label="Currency *"
                  options={(currencies && currencies.length > 0 ? currencies : INITIAL_CURRENCIES).map(c => ({
                    value: c.code,
                    label: `${c.code} - ${c.name} (${c.symbol})`,
                    description: c.name
                  }))}
                  value={newPol.currency}
                  onChange={(val) => {
                    const enteredPremium = val ? parseAccounting(premiumInput) : 0;
                    const exchangeRate = val && val !== baseCurrency.code ? (newPol.exchangeRate || 1) : 1;
                    setForeignPremium(enteredPremium);
                    setExchangeRateInput(String(exchangeRate));
                    setNewPol({
                      ...newPol,
                      currency: val,
                      exchangeRate,
                      annualPremium: parseFloat((enteredPremium * exchangeRate).toFixed(2)),
                    });
                    if (formErrors.currency) {
                      setFormErrors(prev => {
                        const copy = { ...prev };
                        delete copy.currency;
                        return copy;
                      });
                    }
                  }}
                  placeholder="Select currency..."
                  error={formErrors.currency}
                />
              </div>

              {newPol.currency && isForeignCurrency && (
                <div className="space-y-2 animate-in fade-in duration-200">
                  <label className="block text-helper font-normal text-black/40 uppercase tracking-widest ml-1">
                    Exchange Rate (1 {newPol.currency} = ? {baseCurrency.code}) *
                  </label>
                  <input
                    type="number"
                    step="any"
                    value={exchangeRateInput}
                    onChange={(e) => {
                      const val = e.target.value;
                      setExchangeRateInput(val);
                      handleExchangeRateChange(val === '' ? 1.0 : parseFloat(val) || 1.0);
                    }}
                    onBlur={() => {
                      setExchangeRateInput(newPol.exchangeRate ? String(newPol.exchangeRate) : '1.0');
                    }}
                    className="w-full bg-black/[0.02] border border-black/[0.05] rounded-2xl px-5 py-3.5 text-sm text-apple-dark font-normal focus:outline-none focus:border-apple-teal/30 focus:bg-white transition-all font-mono"
                    required
                    placeholder="e.g. 1.00"
                  />
                </div>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
              <div className="space-y-2">
                <label className="block text-helper font-normal text-black/40 uppercase tracking-widest ml-1">
                  Gross Premium{newPol.currency ? ` (${newPol.currency})` : ''} *
                </label>
                <div className="relative">
                  <input
                    type="text"
                    value={premiumInput}
                    onChange={(e) => {
                      const val = e.target.value;
                      // Allow digits, decimals, and commas
                      const cleanVal = val.replace(/[^0-9.,]/g, '');
                      setPremiumInput(cleanVal);
                      const parsed = parseAccounting(cleanVal);
                      if (isForeignCurrency) {
                        handleForeignPremiumChange(parsed);
                      } else {
                        handleDirectGhsPremiumChange(parsed);
                      }
                    }}
                    onFocus={() => {
                      const parsed = parseAccounting(premiumInput);
                      setPremiumInput(parsed > 0 ? String(parsed) : '');
                    }}
                    onBlur={() => {
                      const parsed = parseAccounting(premiumInput);
                      if (!isNaN(parsed) && parsed > 0) {
                        setPremiumInput(formatAccounting(parsed));
                      } else {
                        setPremiumInput('');
                      }
                    }}
                    className="w-full bg-black/[0.02] border border-black/[0.05] rounded-2xl px-5 py-3.5 text-sm text-apple-dark font-normal focus:outline-none focus:border-slate-300 focus:bg-white transition-all font-mono"
                    required
                  />
                  {currSym && <span className="absolute right-4 top-1/2 -translate-y-1/2 text-xs font-normal text-black/40">{currSym}</span>}
                </div>
              </div>

              <div className="space-y-2">
                <label className="block text-helper font-normal text-black/40 uppercase tracking-widest ml-1">Sum Insured Coverage Limit *</label>
                <input
                  type="text"
                  value={newPol.coverageLimit}
                  onChange={(e) => {
                    const val = e.target.value;
                    const cleanVal = val.replace(/[^0-9.,]/g, '');
                    setNewPol({ ...newPol, coverageLimit: cleanVal });
                  }}
                  onFocus={() => {
                    const parsed = parseAccounting(newPol.coverageLimit);
                    setNewPol({ ...newPol, coverageLimit: parsed > 0 ? String(parsed) : '' });
                  }}
                  onBlur={() => {
                    const parsed = parseAccounting(newPol.coverageLimit);
                    if (!isNaN(parsed) && parsed > 0) {
                      setNewPol({ ...newPol, coverageLimit: formatAccounting(parsed) });
                    } else {
                      setNewPol({ ...newPol, coverageLimit: '' });
                    }
                  }}
                  placeholder="e.g. 1,500,000"
                  className="w-full bg-black/[0.02] border border-black/[0.05] rounded-2xl px-5 py-3.5 text-sm text-apple-dark font-normal focus:outline-none focus:border-apple-teal/30 focus:bg-white transition-all font-mono"
                  required
                />
              </div>
            </div>

            {/* NIC Sticker fee (Fixed value in GH₵) */}
            {applyNic && (
              <div className="p-5 rounded-2xl bg-black/[0.01] border border-black/[0.03] space-y-4">
                <span className="text-micro text-black/30 font-normal block uppercase tracking-wider mb-1">
                  NIC Sticker fee
                </span>
                <div className="space-y-1.5">
                  <label className="block text-xs font-normal text-black/60">NIC Sticker fee (GH₵)</label>
                  <div className="relative">
                    <input
                      type="number"
                      step="any"
                      value={nicInput}
                      onChange={(e) => {
                        const val = e.target.value;
                        setNicInput(val);
                        handleNicChargesChange(val === '' ? 0 : parseFloat(val) || 0);
                      }}
                      onBlur={() => {
                        setNicInput(newPol.nicCharges ? String(newPol.nicCharges) : '');
                      }}
                      className="w-full bg-white border border-black/[0.08] rounded-xl px-4 py-2.5 text-xs text-apple-dark font-mono font-normal focus:outline-none focus:border-apple-teal/30"
                    />
                    <span className="text-xs text-black/40 font-normal absolute right-4 top-1/2 -translate-y-1/2">GH₵</span>
                  </div>
                  <p className="text-micro text-black/40 font-medium">
                    Statutory NIC levy value entered directly in Ghana Cedis (GH₵).
                  </p>
                </div>
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
              <div className="space-y-2">
                <Combobox
                  label="Business Classification *"
                  options={[
                    { value: 'New Business', label: 'New Business' },
                    { value: 'Renewal', label: 'Renewal' }
                  ]}
                  value={newPol.businessType}
                  onChange={(val) => {
                    setNewPol({ ...newPol, businessType: val });
                    if (formErrors.businessType) {
                      setFormErrors(prev => {
                        const copy = { ...prev };
                        delete copy.businessType;
                        return copy;
                      });
                    }
                  }}
                  placeholder="Select classification..."
                  error={formErrors.businessType}
                />
              </div>

              <div className="space-y-2">
                <label htmlFor="policy-amount-received" className="block text-helper font-normal text-black/40 uppercase tracking-widest ml-1">
                  Amount Received (GH₵)
                </label>
                <input
                  id="policy-amount-received"
                  type="number"
                  min="0"
                  max={newPol.annualPremium}
                  step="0.01"
                  value={newPol.paidAmount > 0 ? newPol.paidAmount : ''}
                  placeholder="Enter amount received"
                  onChange={(event) => {
                    setNewPol({ ...newPol, paidAmount: Number(event.target.value) || 0 });
                    if (formErrors.paidAmount) {
                      setFormErrors((current) => {
                        const next = { ...current };
                        delete next.paidAmount;
                        return next;
                      });
                    }
                  }}
                  className="w-full bg-black/[0.02] border border-black/[0.05] rounded-2xl px-5 py-3.5 text-sm text-apple-dark font-medium focus:outline-none focus:border-apple-teal/30 focus:bg-white transition-all"
                  aria-invalid={Boolean(formErrors.paidAmount) || policyPremiumOverpayment > 0}
                  aria-describedby={formErrors.paidAmount || policyPremiumOverpayment > 0 ? 'policy-amount-received-error' : 'policy-amount-received-hint'}
                />
                {policyPremiumOverpayment > 0 ? (
                  <p id="policy-amount-received-error" role="alert" className="text-xs font-medium text-rose-600">
                    Amount received exceeds the gross premium by {formatAccounting(policyPremiumOverpayment, 'GH₵')}. Reduce the amount before saving.
                  </p>
                ) : formErrors.paidAmount ? (
                  <p id="policy-amount-received-error" role="alert" className="text-xs text-rose-600">{formErrors.paidAmount}</p>
                ) : (
                  <p id="policy-amount-received-hint" className="text-xs text-slate-500">Receipt status updates from this amount and the full premium.</p>
                )}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
              <div className="space-y-2">
                <label className="block text-helper font-normal text-black/40 uppercase tracking-widest ml-1">Date / Inception Date *</label>
                <input
                  type="date"
                  value={newPol.inceptionDate}
                  required
                  onChange={(e) => setNewPol({ ...newPol, inceptionDate: e.target.value })}
                  className="w-full bg-black/[0.02] border border-black/[0.05] rounded-2xl px-5 py-3.5 text-sm text-apple-dark font-medium focus:outline-none focus:border-apple-teal/30 focus:bg-white transition-all"
                />
              </div>

              <div className="space-y-2">
                <label className="block text-helper font-normal text-black/40 uppercase tracking-widest ml-1">Expiry / Renewal Target Date</label>
                <input
                  type="date"
                  value={newPol.expiryDate}
                  required
                  onChange={(e) => setNewPol({ ...newPol, expiryDate: e.target.value })}
                  className="w-full bg-black/[0.02] border border-black/[0.05] rounded-2xl px-5 py-3.5 text-sm text-apple-dark font-medium focus:outline-none focus:border-apple-teal/30 focus:bg-white transition-all"
                />
              </div>
            </div>
          </div>
        </div>

        {/* Right Side: Calculation Summary Panel (1/3 width) */}
        <div className="space-y-6 lg:sticky lg:top-6 lg:self-start">
          <div className="apple-card p-6 border border-black/[0.06] shadow-xl space-y-6">
            <div className="flex items-center gap-2 border-b border-black/[0.03] pb-4">
              <Coins className="w-5 h-5 text-emerald-600" />
              <h2 className="font-normal text-apple-dark text-base">Summary</h2>
              <span className="ml-auto rounded-lg bg-slate-100 px-2.5 py-1 text-micro font-semibold tracking-wide text-slate-600">
                {newPol.currency || '—'}
              </span>
            </div>

            {/* Display status */}
            <div className="flex items-center justify-between text-xs font-normal">
              <span className="text-black/40 uppercase tracking-wider">Payment Status</span>
              {hasSummaryData ? <span className={`px-2.5 py-0.5 rounded text-micro font-normal ${
                paymentStatus === 'Paid'
                  ? 'bg-emerald-500/10 text-emerald-600 border border-emerald-500/20'
                  : paymentStatus === 'Part Payment'
                  ? 'bg-amber-500/10 text-amber-600 border border-amber-500/20'
                  : 'bg-rose-500/10 text-rose-600 border border-rose-500/20'
              }`}>
                {paymentStatus}
              </span> : <span className="text-slate-400">—</span>}
            </div>

            {/* Large net brokerage display - Main Focus */}
            <div className="bg-teal-700 rounded-2xl p-6 text-center space-y-1.5 shadow-sm">
              <span className="text-micro text-white/40 font-normal block uppercase tracking-widest">Net Commission</span>
              <span className={`text-3xl font-normal font-mono tracking-tight block ${hasCommissionData ? 'text-white' : 'text-white/40'}`}>
                {hasCommissionData ? formatAccounting(netBrokerageAmount, currSym) : '—'}
              </span>
              <p className="text-micro text-white/30 font-normal">Revenue after Withholding Tax</p>
            </div>

            {/* Detailed itemized breakdown table */}
            <div className="space-y-4 pt-4 text-xs">
              <div className="flex justify-between items-center">
                <span className="text-slate-500 font-normal">Gross Premium</span>
                <span className="font-mono text-slate-900 font-normal">
                  {hasEnteredPremium ? formatAccounting(grossPremium, currSym) : <span className="text-slate-400">—</span>}
                </span>
              </div>

              {applyNic && (
                <div className="flex justify-between items-center text-slate-500">
                  <div className="flex flex-col">
                    <span className="font-normal text-slate-900">NIC Sticker fee</span>
                    <span className="text-micro text-slate-400">Statutory Charge</span>
                  </div>
                  <span className="font-mono text-slate-900">
                    {hasCommissionData ? `-${formatAccounting(nicAmount, currSym)}` : <span className="text-slate-400">—</span>}
                  </span>
                </div>
              )}

              {applyVat && (
                <div className="flex justify-between items-center text-slate-500">
                  <div className="flex flex-col">
                    <span className="font-normal text-slate-900">VAT (Statutory)</span>
                    <span className="text-micro text-slate-400">Excl. from brokerage base @ {vatPct}%</span>
                  </div>
                  <span className="font-mono text-slate-900">
                    {hasCommissionData ? `-${formatAccounting(vatAmount, currSym)}` : <span className="text-slate-400">—</span>}
                  </span>
                </div>
              )}

              <div className="space-y-2.5">
                <div className="flex justify-between items-center text-slate-500">
                  <div className="flex flex-col">
                    <span className="font-normal text-slate-900">Gross Commission</span>
                    <span className="text-micro text-slate-400">{hasPolicySelections ? `Commission @ ${brokerageRate}%` : 'Commission @ —%'}</span>
                  </div>
                  <span className="font-mono text-slate-900">
                    {hasCommissionData ? formatAccounting(grossBrokerageAmount, currSym) : <span className="text-slate-400">—</span>}
                  </span>
                </div>

                <div className="flex justify-between items-center text-slate-500">
                  <div className="flex flex-col">
                    <span className="font-normal text-slate-900">Withholding Tax</span>
                    <span className="text-micro text-slate-400">{hasPolicySelections ? `Deducted @ ${whtPct}%` : 'Deducted @ —'}</span>
                  </div>
                  <span className="font-mono text-slate-900">
                    {hasCommissionData ? `-${formatAccounting(whtAmount, currSym)}` : <span className="text-slate-400">—</span>}
                  </span>
                </div>

                <div className="pt-2 border-t border-slate-100 flex justify-between items-center">
                  <span className="font-semibold text-slate-900">Final Commission</span>
                  <span className="font-mono text-slate-950 font-bold text-sm">
                    {hasCommissionData ? formatAccounting(netBrokerageAmount, currSym) : <span className="text-slate-400">—</span>}
                  </span>
                </div>
              </div>

              <div className="border-t border-dashed border-slate-200 my-4"></div>

              <div className="space-y-2">
                <div className="flex justify-between items-center pt-1">
                  <div className="flex flex-col">
                    <span className="text-slate-500 font-normal">Net Insurer Premium</span>
                    <span className="text-micro text-slate-400 italic">Payable to Underwriter</span>
                  </div>
                  <span className="font-mono text-slate-900 font-medium">
                    {hasCommissionData ? formatAccounting(netPremium, currSym) : <span className="text-slate-400">—</span>}
                  </span>
                </div>
              </div>
            </div>


          </div>
        </div>
      </form>

      </div>
      </div>
      <div className="flex shrink-0 items-center justify-end gap-3 border-t border-slate-200 bg-white px-5 py-4 sm:px-8">
        <button
          type="button"
          onClick={handleSaveDraft}
          className="inline-flex items-center gap-2 rounded-xl border border-slate-300 px-5 py-3 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-50"
        >
          <Bookmark className="w-4 h-4 text-amber-600" />
          <span>Save Draft</span>
        </button>
        <button
          type="submit"
          form="new-policy-form"
          disabled={isSaving}
          className="inline-flex items-center gap-2 rounded-xl bg-teal-700 px-6 py-3 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-teal-700 disabled:cursor-not-allowed disabled:opacity-60"
        >
          <Save className="w-4 h-4" />
          <span>{isSaving ? 'Saving…' : 'Save Policy'}</span>
        </button>
      </div>
      </div>
      </div>
  );
};
