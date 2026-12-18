import { AnimatePresence, motion } from 'motion/react';
import React, { useState, useEffect, useMemo } from 'react';
import { Table, TableHead, TableBody, TableRow, TableHeader, TableCell } from './Table';
import {
  FileSpreadsheet,
  Plus,
  Search,
  Clock,
  Shield,
  ShieldAlert,
  Building2,
  CheckCircle2,
  AlertTriangle,
  Send,
  FileText,
  X,
  RefreshCw,
  MoreVertical,
  DollarSign,
  Percent,
  Lock,
  RotateCcw,
  User,
  Upload,
} from 'lucide-react';
import { Combobox } from './Combobox';
import { FilterDropdown } from './FilterDropdown';
import { SearchFilterCard } from './SearchFilterCard';
import { Pagination } from './Pagination';
import { Policy, Client, InsuranceCompanySetting, RiskTypeSetting, BranchSetting, UserAccount, TaxSettings, RiskCategorySetting } from '../types';
import { formatAccounting } from '../utils/formatUtils';
import { getCollectedPremium, getOutstandingPremium, getPaymentStatusFromAmount, getPolicyPaymentStatus, validatePaymentStatusAmount } from '../utils/policyFinancials';
import { getScheduledTaxRate } from '../utils/taxRateSchedule';
import { BulkImportModal } from './BulkImportModal';
import { normalizeImportHeader, parseImportDate, readImportFile } from '../utils/importRows';

interface PoliciesViewProps {
  policies: Policy[];
  clients: Client[];
  onAddPolicy: (policy: Policy) => void;
  onUpdatePolicy: (policy: Policy) => void;
  onDispatchPolicyRenewal: (policy: Policy) => void;
  onFileClaimForPolicy?: (policy: Policy) => void;
  onNewPolicy?: () => void;
  selectedPolicyFilter?: Policy | null;
  insuranceCompanies?: InsuranceCompanySetting[];
  riskTypes?: RiskTypeSetting[];
  branches?: BranchSetting[];
  users?: UserAccount[];
  initialFilterOfficer?: string;
  searchQuery?: string;
  taxSettings?: TaxSettings;
  riskCategories?: RiskCategorySetting[];
}

export const PoliciesView: React.FC<PoliciesViewProps> = ({
  policies,
  clients,
  onAddPolicy,
  onUpdatePolicy,
  onDispatchPolicyRenewal,
  onFileClaimForPolicy,
  onNewPolicy,
  selectedPolicyFilter,
  insuranceCompanies = [],
  riskTypes = [],
  branches = [],
  users = [],
  initialFilterOfficer = 'all',
  searchQuery,
  taxSettings,
  riskCategories = [],
}) => {
  const [searchTerm, setSearchTerm] = useState<string>(searchQuery || '');
  const [filterLine, setFilterLine] = useState<string>('all');
  const [filterInsurer, setFilterInsurer] = useState<string>('all');
  const [filterStatus, setFilterStatus] = useState<string>('all');
  const [filterPayment, setFilterPayment] = useState<string>('all');
  const [filterOfficer, setFilterOfficer] = useState<string>(initialFilterOfficer);
  const [currentPage, setCurrentPage] = useState<number>(1);
  const [itemsPerPage, setItemsPerPage] = useState<number>(10);

  useEffect(() => {
    if (searchQuery !== undefined) {
      setSearchTerm(searchQuery);
    }
  }, [searchQuery]);

  useEffect(() => {
    setFilterOfficer(initialFilterOfficer);
  }, [initialFilterOfficer]);

  // Reset page when search or filters change
  useEffect(() => {
    setCurrentPage(1);
  }, [searchTerm, filterLine, filterInsurer, filterStatus, filterPayment, filterOfficer]);

  const [activePolicyModal, setActivePolicyModal] = useState<Policy | null>(selectedPolicyFilter || null);
  const [activeDropdown, setActiveDropdown] = useState<string | null>(null);
  const [isImportOpen, setIsImportOpen] = useState(false);

  const handleImportPolicies = async (file: File) => {
    const rows = await readImportFile(file);
    if (rows.length < 2) return 'The selected file has no policy rows.';
    const headers = rows[0].map(normalizeImportHeader);
    const get = (cells: string[], ...keys: string[]) => { const index = headers.findIndex((header) => keys.includes(header)); return index >= 0 ? (cells[index] || '').trim() : ''; };
    const seenPolicyNumbers = new Set(policies.map((policy) => policy.policyNumber.trim().toLowerCase()));
    let imported = 0; let skipped = 0;
    for (const [index, cells] of rows.slice(1).entries()) {
      const policyNumber = get(cells, 'policynumber', 'policy', 'number');
      const clientLabel = get(cells, 'clientname', 'client', 'clientid');
      const client = clients.find((item) => item.id.toLowerCase() === clientLabel.toLowerCase() || (item.companyName || item.name).toLowerCase() === clientLabel.toLowerCase() || item.name.toLowerCase() === clientLabel.toLowerCase());
      const riskType = get(cells, 'risktype', 'riskcategory');
      const insuranceCompany = get(cells, 'insurancecompany', 'insurer');
      const effectiveDate = parseImportDate(get(cells, 'effectivedate', 'inceptiondate'));
      const expirationDate = parseImportDate(get(cells, 'expirationdate', 'expirydate', 'expiration'));
      const premium = Number(get(cells, 'annualpremium', 'premium').replace(/[^0-9.-]/g, ''));
      if (!policyNumber || seenPolicyNumbers.has(policyNumber.toLowerCase()) || !client || !riskType || !insuranceCompany || !effectiveDate || !expirationDate || !Number.isFinite(premium) || premium < 0) { skipped += 1; continue; }
      const paidAmount = Math.min(Math.max(Number(get(cells, 'paidamount', 'amountpaid').replace(/[^0-9.-]/g, '')) || 0, 0), premium);
      const statusValue = get(cells, 'status', 'policystatus');
      const policy: Policy = {
        id: `pol-import-${Date.now()}-${index}`, clientId: client.id, clientName: client.companyName || client.name,
        policyNumber, riskType, insuranceCompany, effectiveDate, inceptionDate: effectiveDate, expirationDate,
        annualPremium: premium, coverageLimit: get(cells, 'coveragelimit', 'suminsured'),
        status: (['Active', 'Expiring Soon', 'In Renewal', 'Expired', 'Lapsed'].includes(statusValue) ? statusValue : expirationDate < new Date().toISOString().slice(0, 10) ? 'Expired' : 'Active') as Policy['status'],
        paymentStatus: paidAmount >= premium && premium > 0 ? 'Paid' : paidAmount > 0 ? 'Part Payment' : 'Outstanding',
        paidAmount, autoRenewal: false, documentIds: [], currency: get(cells, 'currency') || 'GHS',
        businessType: 'New', exchangeRate: 1, nicCharges: 0, riskDescription: get(cells, 'riskdescription', 'description'),
      };
      try { await onAddPolicy(policy); imported += 1; seenPolicyNumbers.add(policyNumber.toLowerCase()); } catch { skipped += 1; }
    }
    return `Imported ${imported} polic${imported === 1 ? 'y' : 'ies'}${skipped ? `; skipped ${skipped} invalid, unlinked, or duplicate row${skipped === 1 ? '' : 's'}` : ''}.`;
  };

  // States for the custom Update Payment Status Modal
  const [policyToUpdatePayment, setPolicyToUpdatePayment] = useState<Policy | null>(null);
  const [paymentAmountInput, setPaymentAmountInput] = useState('');
  const [finalizePaymentInput, setFinalizePaymentInput] = useState<boolean>(false);
  const paymentStatusInput = policyToUpdatePayment
    ? getPaymentStatusFromAmount(Number(paymentAmountInput) || 0, policyToUpdatePayment.annualPremium)
    : 'Outstanding';

  const handleStartUpdatePayment = (pol: Policy) => {
    setPolicyToUpdatePayment(pol);
    setPaymentAmountInput('');
    setFinalizePaymentInput(pol.isImmutable || false);
  };

  // Dynamic premium calculations for the active modal policy
  const activePolicyRiskTypeObj = activePolicyModal ? riskTypes.find((r) => r.name.toLowerCase().trim() === (activePolicyModal.riskType || '').toLowerCase().trim()) : null;
  const activeCategoryObj = activePolicyRiskTypeObj && riskCategories
    ? riskCategories.find((c) => c.name.toLowerCase().trim() === (activePolicyRiskTypeObj.category || '').toLowerCase().trim())
    : null;
  const activeApplyVat = activeCategoryObj
    ? (activeCategoryObj.applyVat ?? activeCategoryObj.applyGraTax ?? false)
    : (activePolicyRiskTypeObj?.applyVat ?? activePolicyRiskTypeObj?.applyGraTax ?? false);
  const activeApplyNic = activeCategoryObj
    ? (activeCategoryObj.applyNicStickerFee ?? true)
    : (activePolicyRiskTypeObj?.applyNicStickerFee ?? true);
  const vatPct = getScheduledTaxRate(taxSettings?.vatPercentage ?? taxSettings?.graTaxPercentage ?? 15.0, taxSettings?.vatSchedule, activePolicyModal?.effectiveDate);
  const whtPct = getScheduledTaxRate(taxSettings?.withholdingTaxPercentage ?? 7.5, taxSettings?.withholdingTaxSchedule, activePolicyModal?.effectiveDate);

  const activeGrossPrem = activePolicyModal ? activePolicyModal.annualPremium : 0;
  const activeNicAmt = (activePolicyModal && activeApplyNic) ? (activePolicyModal.nicCharges ?? 0) : 0;
  const activePremBeforeVat = activeGrossPrem - activeNicAmt;
  // Inclusive VAT formula: VAT = Gross Premium * (VAT% / (100 + VAT%))
  const activeVatAmt = (activePolicyModal && activeApplyVat && vatPct > 0) ? (activePremBeforeVat * (vatPct / (100 + vatPct))) : 0;
  const activePremAfterVat = activePremBeforeVat - activeVatAmt;

  const activeBrokeragePct = activePolicyModal ? (activePolicyModal.brokeragePercentage ?? activePolicyRiskTypeObj?.brokeragePercentage ?? 15) : 15;
  const activeGrossBrokerageAmt = activePolicyModal ? (activePremAfterVat * (activeBrokeragePct / 100)) : 0;
  const activeWhtAmt = activeGrossBrokerageAmt * (whtPct / 100);
  const activeNetBrokerageAmt = activeGrossBrokerageAmt - activeWhtAmt;

  const activeNicPct = activePolicyModal ? (activePolicyModal.nicPercentage ?? (activeGrossPrem > 0 ? (activeNicAmt / activeGrossPrem) * 100 : 1.5)) : 1.5;

  const activeNetPrem = activePolicyModal ? (activeGrossPrem - activeVatAmt - activeGrossBrokerageAmt - activeNicAmt) : 0;
  const activePolicyPaymentStatus = activePolicyModal ? getPolicyPaymentStatus(activePolicyModal) : 'Outstanding';

  useEffect(() => {
    const handleClickOutside = () => setActiveDropdown(null);
    window.addEventListener('click', handleClickOutside);
    return () => window.removeEventListener('click', handleClickOutside);
  }, []);

  const filteredPolicies = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return policies.filter((p) => {
      const matchesSearch =
        !q ||
        (p.policyNumber || '').toLowerCase().includes(q) ||
        (p.clientName || '').toLowerCase().includes(q) ||
        (p.riskType || '').toLowerCase().includes(q) ||
        (p.insuranceCompany || '').toLowerCase().includes(q) ||
        (p.relationshipOfficer || '').toLowerCase().includes(q) ||
        (p.branchName || '').toLowerCase().includes(q) ||
        (p.businessType || '').toLowerCase().includes(q) ||
        (p.coverageLimit || '').toLowerCase().includes(q) ||
        (p.riskDescription || '').toLowerCase().includes(q) ||
        (p.status || '').toLowerCase().includes(q) ||
        getPolicyPaymentStatus(p).toLowerCase().includes(q);

      const matchesLine = filterLine === 'all' || p.riskType === filterLine;
      const matchesInsurer = filterInsurer === 'all' || p.insuranceCompany === filterInsurer;
      const matchesStatus = filterStatus === 'all' || p.status === filterStatus;
      const matchesPayment = filterPayment === 'all' || getPolicyPaymentStatus(p) === filterPayment;
      const matchesOfficer = filterOfficer === 'all' || p.relationshipOfficerId === filterOfficer;

      return matchesSearch && matchesLine && matchesInsurer && matchesStatus && matchesPayment && matchesOfficer;
    });
  }, [policies, searchTerm, filterLine, filterInsurer, filterStatus, filterPayment, filterOfficer]);

  const totalPages = Math.ceil(filteredPolicies.length / itemsPerPage) || 1;

  const paginatedPolicies = useMemo(() => {
    const start = (currentPage - 1) * itemsPerPage;
    return filteredPolicies.slice(start, start + itemsPerPage);
  }, [filteredPolicies, currentPage, itemsPerPage]);

  const hasActiveFilters =
    searchTerm !== '' ||
    filterLine !== 'all' ||
    filterInsurer !== 'all' ||
    filterStatus !== 'all' ||
    filterPayment !== 'all' ||
    filterOfficer !== 'all';

  const resetFilters = () => {
    setSearchTerm('');
    setFilterLine('all');
    setFilterInsurer('all');
    setFilterStatus('all');
    setFilterPayment('all');
    setFilterOfficer('all');
    setCurrentPage(1);
  };

  const today = new Date().toISOString().split('T')[0];
  const thirtyDaysFromNow = new Date();
  thirtyDaysFromNow.setDate(thirtyDaysFromNow.getDate() + 30);
  const thirtyDaysStr = thirtyDaysFromNow.toISOString().split('T')[0];

  const totalPolicies = policies.length;
  const expiredCount = policies.filter((p) => p.expirationDate < today).length;
  const expiringCount = policies.filter(
    (p) => p.expirationDate >= today && p.expirationDate <= thirtyDaysStr
  ).length;
  const totalPremium = policies.reduce((sum, p) => sum + p.annualPremium, 0);
  const paidPremium = policies.reduce((sum, policy) => sum + getCollectedPremium(policy), 0);
  const outstandingPremium = policies.reduce((sum, policy) => sum + getOutstandingPremium(policy), 0);

  return (
    <div className="space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-700">
      <header>
      <h2 className="mt- text-3xl font-semibold tracking-tight text-slate-900">Policies</h2>
      <p>Manage your policy portfolio and track their details.</p>
    </header>
      {/* Analytics */}
      <div className="grid grid-cols-2 gap-4 md:grid-cols-3 2xl:grid-cols-6">
        <div className="apple-card min-w-0 p-4 sm:p-6 border border-black/[0.05]">
          <span className="text-micro font-normal text-black uppercase tracking-widest flex min-w-0 flex-wrap items-center gap-1">
            <FileSpreadsheet className="w-3 h-3" /> Total Policies
          </span>
          <div className="type-kpi-secondary mt-2 min-w-0 break-words text-black [overflow-wrap:anywhere]">{totalPolicies}</div>
        </div>
        <div className="apple-card min-w-0 p-4 sm:p-6 border border-black/[0.05]">
          <span className="text-micro font-normal text-black uppercase tracking-widest flex min-w-0 flex-wrap items-center gap-1">
            <ShieldAlert className="w-3 h-3" /> Total Premium
          </span>
          <div className="type-kpi-secondary mt-2 min-w-0 break-words text-black [overflow-wrap:anywhere]">{formatAccounting(totalPremium, 'GH₵')}</div>
        </div>
        <div className="apple-card min-w-0 p-4 sm:p-6 border border-black/[0.05]">
          <span className="text-micro font-normal text-black uppercase tracking-widest flex min-w-0 flex-wrap items-center gap-1">
            <CheckCircle2 className="w-3 h-3" /> Paid
          </span>
          <div className="type-kpi-secondary mt-2 min-w-0 break-words text-black [overflow-wrap:anywhere]">{formatAccounting(paidPremium, 'GH₵')}</div>
        </div>
        <div className="apple-card min-w-0 p-4 sm:p-6 border border-black/[0.05]">
          <span className="text-micro font-normal text-black uppercase tracking-widest flex min-w-0 flex-wrap items-center gap-1">
            <DollarSign className="w-3 h-3" /> Outstanding
          </span>
          <div className="type-kpi-secondary mt-2 min-w-0 break-words text-black [overflow-wrap:anywhere]">{formatAccounting(outstandingPremium, 'GH₵')}</div>
        </div>
        <div className="apple-card min-w-0 p-4 sm:p-6 border border-black/[0.05]">
          <span className="text-micro font-normal text-black uppercase tracking-widest flex min-w-0 flex-wrap items-center gap-1">
            <Clock className="w-3 h-3" /> Expiring (30d)
          </span>
          <div className="type-kpi-secondary mt-2 min-w-0 break-words text-black [overflow-wrap:anywhere]">{expiringCount}</div>
        </div>
        <div className="apple-card min-w-0 p-4 sm:p-6 border border-black/[0.05]">
          <span className="text-micro font-normal text-apple-blue uppercase tracking-widest flex min-w-0 flex-wrap items-center gap-1">
            <AlertTriangle className="w-3 h-3" /> Expired
          </span>
          <div className="type-kpi-secondary mt-2 min-w-0 break-words text-apple-blue [overflow-wrap:anywhere]">{expiredCount}</div>
        </div>
      </div>

      {/* Search & Filter Controls */}
      <SearchFilterCard
        value={searchTerm}
        onChange={setSearchTerm}
        placeholder="Search policies by policy number, client name, risk type, insurer, officer, branch..."
        ariaLabel="Search policies"
      >
          {/* Filter Dropdowns */}
          <div className="flex flex-wrap items-center gap-2 w-full lg:w-auto">
            <div className="w-44">
              <FilterDropdown
                options={[
                  { value: 'all', label: 'Risk: All' },
                  ...riskTypes.map((r) => ({ value: r.name, label: r.name }))
                ]}
                value={filterLine}
                onChange={(val) => setFilterLine(val)}
                storageKey="smartbroker.policies.risk-class"
                className="!h-[42px]"
              />
            </div>

            <div className="w-48">
              <FilterDropdown
                options={[
                  { value: 'all', label: 'Insurer: All' },
                  ...insuranceCompanies.map((ic) => ({ value: ic.name, label: ic.name }))
                ]}
                value={filterInsurer}
                onChange={(val) => setFilterInsurer(val)}
                storageKey="smartbroker.policies.insurer"
                className="!h-[42px]"
              />
            </div>

            <div className="w-44">
              <FilterDropdown
                options={[
                  { value: 'all', label: 'Status: All' },
                  { value: 'Active', label: 'Active' },
                  { value: 'Expiring Soon', label: 'Expiring Soon' },
                  { value: 'In Renewal', label: 'In Renewal' },
                  { value: 'Expired', label: 'Expired' }
                ]}
                value={filterStatus}
                onChange={(val) => setFilterStatus(val)}
                storageKey="smartbroker.policies.status"
                className="!h-[42px]"
              />
            </div>

            <div className="w-44">
              <FilterDropdown
                options={[
                  { value: 'all', label: 'Payment: All' },
                  { value: 'Paid', label: 'Paid' },
                  { value: 'Part Payment', label: 'Part Payment' },
                  { value: 'Outstanding', label: 'Outstanding' }
                ]}
                value={filterPayment}
                onChange={(val) => setFilterPayment(val)}
                storageKey="smartbroker.policies.payment"
                className="!h-[42px]"
              />
            </div>

            <div className="w-48">
              <FilterDropdown
                options={[
                  { value: 'all', label: 'Officer: All' },
                  ...users.map((u) => ({ value: u.id, label: u.name }))
                ]}
                value={filterOfficer}
                onChange={(val) => setFilterOfficer(val)}
                storageKey="smartbroker.policies.officer"
                className="!h-[42px]"
              />
            </div>

            {hasActiveFilters && (
              <button
                onClick={resetFilters}
                className="bg-black/5 hover:bg-black/10 text-black/60 text-xs font-normal px-3 py-3 rounded-xl flex items-center gap-1.5 transition-all cursor-pointer"
                title="Reset all filters"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Reset</span>
              </button>
            )}
            <button type="button" onClick={() => setIsImportOpen(true)} className="inline-flex items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 shadow-sm transition hover:bg-slate-50"><Upload className="h-4 w-4" />Import Policies</button>
            <button
              type="button"
              onClick={onNewPolicy}
              className="ml-auto inline-flex items-center justify-center gap-2 rounded-xl bg-teal-700 px-5 py-3 text-sm font-semibold text-white shadow-sm transition-colors hover:brightness-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-700 focus-visible:ring-offset-2"
            >
              <Plus className="h-4 w-4" />
              New Policy
            </button>
          </div>
      </SearchFilterCard>

      {/* Policies Table Grid */}
      <div className="apple-card overflow-hidden">
        <div className="overflow-x-auto">
          <Table className="w-full min-w-[1280px] text-left border-collapse text-xs">
            <TableHead>
              <TableRow className="bg-black/[0.02] border-b border-black/[0.05] text-black/40 font-normal uppercase tracking-wider">
                <TableHeader className="py-3 px-6">Policy & Client</TableHeader>
                <TableHeader className="py-3 px-6">Risk Type</TableHeader>
                <TableHeader className="py-3 px-6">Insurance Company</TableHeader>
                <TableHeader className="py-3 px-6">Premium</TableHeader>
                <TableHeader className="py-3 px-6">Sum Insured</TableHeader>
                <TableHeader className="py-3 px-6">Gross Commission</TableHeader>
                <TableHeader className="py-3 px-6">Expiry Date</TableHeader>
                <TableHeader className="py-3 px-6">Policy Status</TableHeader>
                <TableHeader className="py-3 px-6">Payment Status</TableHeader>
                <TableHeader className="py-3 px-6 text-right">Actions</TableHeader>
              </TableRow>
            </TableHead>
            <TableBody className="divide-y divide-black/[0.03] text-black/60">
              {paginatedPolicies.length > 0 ? (
                paginatedPolicies.map((pol) => {
                  const isUrgent = pol.daysRemaining !== undefined && pol.daysRemaining <= 30;
                  const paymentStatus = getPolicyPaymentStatus(pol);

                  const polRiskTypeObj = riskTypes.find((r) => r.name.toLowerCase().trim() === (pol.riskType || '').toLowerCase().trim());
                  const polCategoryObj = polRiskTypeObj && riskCategories
                    ? riskCategories.find((c) => c.name.toLowerCase().trim() === (polRiskTypeObj.category || '').toLowerCase().trim())
                    : null;
                  const polApplyVat = polCategoryObj
                    ? (polCategoryObj.applyVat ?? polCategoryObj.applyGraTax ?? false)
                    : (polRiskTypeObj?.applyVat ?? polRiskTypeObj?.applyGraTax ?? false);
                  const polApplyNic = polCategoryObj
                    ? (polCategoryObj.applyNicStickerFee ?? true)
                    : (polRiskTypeObj?.applyNicStickerFee ?? true);
                  const polVatPct = getScheduledTaxRate(taxSettings?.vatPercentage ?? taxSettings?.graTaxPercentage ?? 15.0, taxSettings?.vatSchedule, pol.effectiveDate);
                  const polGrossPrem = pol.annualPremium || 0;
                  const polNicAmt = polApplyNic ? (pol.nicCharges || 0) : 0;
                  const polPremBeforeVat = polGrossPrem - polNicAmt;
                  const polVatAmt = (polApplyVat && polVatPct > 0) ? (polPremBeforeVat * (polVatPct / (100 + polVatPct))) : 0;
                  const polPremAfterVat = polPremBeforeVat - polVatAmt;
                  const polBrokerageRate = pol.brokeragePercentage ?? polRiskTypeObj?.brokeragePercentage ?? 15;
                  const polGrossCommission = polPremAfterVat * (polBrokerageRate / 100);

                  return (
                    <TableRow
                      key={pol.id}
                      className="hover:bg-black/[0.01] transition-all cursor-pointer group"
                      onClick={() => setActivePolicyModal(pol)}
                    >
                      <TableCell className="py-2.5 px-6">
                        <div>
                          <span className="font-normal text-apple-dark text-sm group-hover:text-apple-blue transition-colors">
                            {pol.clientName}
                          </span>
                          <span className="block text-micro text-black/40 font-mono mt-0.5">
                            {pol.policyNumber}
                          </span>
                        </div>
                      </TableCell>
                      <TableCell className="py-2.5 px-6 font-medium text-black/70">
                        {pol.riskType}
                      </TableCell>
                      <TableCell className="py-2.5 px-6 text-black/50">{pol.insuranceCompany}</TableCell>
                      <TableCell className="py-2.5 px-6 font-mono font-normal text-apple-dark">
                        {formatAccounting(pol.annualPremium, 'GH₵')}
                      </TableCell>
                      <TableCell className="py-2.5 px-6 text-black/50 max-w-xs truncate">
                        {pol.coverageLimit}
                      </TableCell>
                      <TableCell className="py-2.5 px-6 font-mono font-normal text-slate-900">
                        {formatAccounting(polGrossCommission, 'GH₵')}
                      </TableCell>
                      <TableCell className="py-2.5 px-6">
                        <span
                          className={`font-mono font-medium ${
                            isUrgent ? 'text-rose-500 font-normal' : 'text-black/50'
                          }`}
                        >
                          {pol.expirationDate}
                        </span>
                        {isUrgent && (
                          <span className="block text-micro text-rose-500 font-normal">
                            {pol.daysRemaining} days remaining
                          </span>
                        )}
                      </TableCell>
                      <TableCell className="py-2.5 px-6">
                        <span
                            className={`inline-flex px-2 py-0.5 rounded text-micro font-normal ${
                              pol.status === 'Expiring Soon'
                                ? 'bg-rose-500/10 text-rose-600 border border-rose-500/20'
                                : pol.status === 'In Renewal'
                                ? 'bg-orange-500/10 text-orange-600 border border-orange-500/20'
                                : 'bg-emerald-500/10 text-emerald-600 border border-emerald-500/20'
                            }`}
                          >
                            {pol.status}
                          </span>
                      </TableCell>
                      <TableCell className="py-2.5 px-6">
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              handleStartUpdatePayment(pol);
                            }}
                            className={`inline-flex whitespace-nowrap px-2 py-1 rounded text-micro font-normal tracking-wide uppercase flex-col items-start gap-0.5 border cursor-pointer hover:opacity-80 transition-opacity ${
                              paymentStatus === 'Paid'
                                ? 'bg-teal-700/10 text-teal-700 border-teal-700/20'
                                : paymentStatus === 'Part Payment'
                                ? 'bg-teal-700/10 text-teal-700 border-teal-700/20'
                                : 'bg-teal-700/10 text-teal-700 border-teal-700/20'
                            }`}
                            title="Click to update payment status / Mark Paid"
                          >
                            {getCollectedPremium(pol) > 0 && (
                              <span className="font-mono normal-case">{formatAccounting(getCollectedPremium(pol), 'GH₵')}</span>
                            )}
                            <span className="inline-flex items-center gap-1">
                              {paymentStatus === 'Paid' ? 'Fully Paid' : paymentStatus}
                              {pol.isImmutable && <Lock className="w-2.5 h-2.5 text-black/50" />}
                            </span>
                          </button>
                      </TableCell>
                      <TableCell className="py-2.5 px-6 text-right relative">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setActiveDropdown(activeDropdown === pol.id ? null : pol.id);
                          }}
                          className="p-2 hover:bg-black/5 rounded-full transition-colors text-black/50 hover:text-black"
                        >
                          <MoreVertical className="w-5 h-5" />
                        </button>

                        {activeDropdown === pol.id && (
                          <div 
                            className="absolute right-6 top-12 w-48 bg-white rounded-xl shadow-xl border border-black/[0.05] py-2 z-10 flex flex-col items-start overflow-hidden text-left"
                            onClick={(e) => e.stopPropagation()}
                          >
                            <button
                              type="button"
                              onClick={() => {
                                setActiveDropdown(null);
                                handleStartUpdatePayment(pol);
                              }}
                              className="w-full text-left px-4 py-2 text-sm text-apple-dark font-medium hover:bg-teal-700/5 hover:text-teal-700 transition-colors flex items-center justify-between"
                            >
                              <span>Update Payment Status</span>
                              {pol.isImmutable && <Lock className="w-3 h-3 text-black/30" />}
                            </button>
                            {/*<button
                              type="button"
                              onClick={() => {
                                setActiveDropdown(null);
                                onDispatchPolicyRenewal(pol);
                              }}
                              className="w-full text-left px-4 py-2 text-sm text-apple-dark font-medium hover:bg-teal-700/5 hover:text-teal-700 transition-colors"
                            >
                              Dispatch Renewal Notice
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setActiveDropdown(null);
                                if (onFileClaimForPolicy) {
                                  onFileClaimForPolicy(pol);
                                }
                              }}
                              className="w-full text-left px-4 py-2 text-sm text-apple-dark font-medium hover:bg-teal-50 hover:text-teal-700 transition-colors flex items-center justify-between"
                            >
                              <span>File a Claim</span>
                                <span className={`text-micro font-normal px-1.5 py-0.5 rounded ${
                                  paymentStatus === 'Paid'
                                    ? 'bg-emerald-100 text-emerald-700'
                                    : paymentStatus === 'Part Payment'
                                      ? 'bg-amber-100 text-amber-700'
                                      : 'bg-rose-100 text-rose-700'
                                }`}>
                                  {paymentStatus}
                                </span>
                            </button>*/}
                          </div>
                        )}
                      </TableCell>
                    </TableRow>
                  );
                })
              ) : (
                <TableRow>
                  <TableCell colSpan={10} className="py-12 text-center text-black/40">
                    <div className="space-y-3 max-w-sm mx-auto">
                      <Search className="w-8 h-8 text-black/20 mx-auto" />
                      <p className="text-sm font-normal text-apple-dark">No policies match your search</p>
                      <p className="text-xs text-black/40">Try adjusting search terms or clearing filters.</p>
                      {hasActiveFilters && (
                        <button
                          onClick={resetFilters}
                          className="mt-2 bg-teal-700 hover:bg-teal-700 text-white text-xs font-normal px-4 py-2 rounded-xl transition-all cursor-pointer inline-flex items-center gap-1.5 shadow-md shadow-teal-900/20"
                        >
                          <RotateCcw className="w-3.5 h-3.5" />
                          <span>Clear Search & Filters</span>
                        </button>
                      )}
                    </div>
                  </TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
        </div>
        {filteredPolicies.length > 0 && (
          <Pagination
            currentPage={currentPage}
            totalPages={totalPages}
            totalItems={filteredPolicies.length}
            itemsPerPage={itemsPerPage}
            itemLabel="policies"
            onPageChange={setCurrentPage}
            onItemsPerPageChange={(count) => { setItemsPerPage(count); setCurrentPage(1); }}
            activePageClassName="bg-teal-700 text-white shadow-md shadow-teal-900/20"
          />
        )}
      </div>

      {/* Update Payment Status Modal */}
      {<AnimatePresence>{policyToUpdatePayment && (
        <motion.div initial={{ opacity: 0, y: 14, scale: 0.99 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: 14, scale: 0.99 }} transition={{ duration: 0.4, ease: [0.22, 1, 0.36, 1] }} className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-md flex items-center justify-center p-4 sm:p-6 animate-in fade-in duration-200">
          <div className="bg-white rounded-[32px] max-w-md w-full p-8 shadow-2xl shadow-slate-900/25 space-y-6 border border-white/60 animate-in zoom-in-95 duration-200 relative overflow-hidden">
            {/* Top subtle ambient gradient bar */}
            <div className="absolute top-0 left-0 right-0 h-1.5 bg-gradient-to-r " />

            <div className="flex items-center justify-between border-b border-black/[0.06] pb-4">
              <div>
                <span className="text-micro font-mono font-normal px-2.5 py-1 bg-apple-teal/10 text-apple-teal rounded-full uppercase tracking-widest border border-apple-teal/20">
                  {policyToUpdatePayment.policyNumber}
                </span>
                <h3 className="text-xl font-normal text-apple-dark mt-2 tracking-tight">Update Payment Status</h3>
                <p className="text-xs text-black/40 font-normal mt-0.5">{policyToUpdatePayment.clientName}</p>
              </div>
              <button
                type="button"
                onClick={() => setPolicyToUpdatePayment(null)}
                className="w-9 h-9 rounded-full bg-black/5 flex items-center justify-center text-black/40 hover:text-black hover:bg-black/10 transition-all active:scale-90"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {policyToUpdatePayment.isImmutable ? (
              <div className="space-y-4">
                <div className="p-4 bg-rose-50 border border-rose-200/80 rounded-2xl flex items-start gap-3">
                  <Lock className="w-5 h-5 text-rose-500 shrink-0 mt-0.5" />
                  <div>
                    <h4 className="font-normal text-rose-800 text-sm">Ledger entry is immutable</h4>
                    <p className="text-xs text-rose-700/80 mt-1 leading-normal font-medium">
                      This transaction has been finalized and locked in the ledger. It cannot be altered to preserve audit compliance.
                    </p>
                  </div>
                </div>

                <div className="bg-black/[0.02] border border-black/[0.05] p-4 rounded-2xl space-y-3 text-xs font-normal">
                  <div className="flex justify-between">
                    <span className="text-black/40 font-medium">Finalized Status</span>
                    <span className="font-normal text-apple-dark uppercase tracking-wider">{getPolicyPaymentStatus(policyToUpdatePayment)}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-black/40 font-medium">Registered Payment Amount</span>
                    <span className="font-normal text-emerald-600 font-mono">{formatAccounting(getCollectedPremium(policyToUpdatePayment), 'GH₵')}</span>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => setPolicyToUpdatePayment(null)}
                  className="w-full py-3 bg-black/5 hover:bg-black/10 text-apple-dark text-xs font-normal rounded-full transition-all active:scale-95 cursor-pointer"
                >
                  Close Receipt
                </button>
              </div>
            ) : (
              <form 
                onSubmit={(e) => {
                  e.preventDefault();
                  const amountReceived = Number(paymentAmountInput) || 0;
                  const status = getPaymentStatusFromAmount(amountReceived, policyToUpdatePayment.annualPremium);
                  const paymentError = validatePaymentStatusAmount(status, amountReceived, policyToUpdatePayment.annualPremium);
                  if (paymentError) {
                    window.alert(paymentError);
                    return;
                  }
                  const updated: Policy = {
                    ...policyToUpdatePayment,
                    paymentStatus: status,
                    paidAmount: amountReceived,
                    isImmutable: finalizePaymentInput
                  };
                  onUpdatePolicy(updated);
                  setPolicyToUpdatePayment(null);
                }}
                className="space-y-5 text-xs"
              >
                <div className="flex items-center justify-between text-xs">
                  <span className="text-black/40 uppercase tracking-wider">Payment / Receipt Status</span>
                  <span
                    aria-live="polite"
                    className={`px-2.5 py-0.5 rounded text-micro font-normal ${
                      paymentStatusInput === 'Paid'
                        ? 'bg-emerald-500/10 text-emerald-600 border border-emerald-500/20'
                        : paymentStatusInput === 'Part Payment'
                          ? 'bg-amber-500/10 text-amber-600 border border-amber-500/20'
                          : 'bg-rose-500/10 text-rose-600 border border-rose-500/20'
                    }`}
                  >
                    {paymentStatusInput}
                  </span>
                </div>

                <div className="space-y-2 animate-in fade-in slide-in-from-top-2 duration-200">
                    <div className="flex items-center justify-between ml-1">
                      <label className="block text-helper font-normal text-black/40 uppercase tracking-widest">Payment Amount (GH₵)</label>
                      <button
                        type="button"
                        onClick={() => setPaymentAmountInput(String(policyToUpdatePayment.annualPremium))}
                        className="text-micro text-teal-700 font-normal hover:underline cursor-pointer"
                      >
                        Set Full Premium ({formatAccounting(policyToUpdatePayment.annualPremium, 'GH₵')})
                      </button>
                    </div>
                    <div className="relative">
                      <input
                        type="number"
                        min="0"
                        max={policyToUpdatePayment.annualPremium}
                        step="0.01"
                        value={paymentAmountInput}
                        onChange={(e) => setPaymentAmountInput(e.target.value)}
                        placeholder="Enter amount received"
                        className="w-full bg-black/[0.02] border border-black/[0.08] rounded-2xl px-4 py-3 text-sm text-apple-dark font-mono font-normal focus:outline-none focus:ring-2 focus:ring-apple-blue/20 focus:border-apple-blue focus:bg-white transition-all"
                        required
                      />
                    </div>
                </div>

                {/* Finalize/immutable checkbox */}
                <div className="p-4 bg-amber-50/60 border border-amber-500/15 rounded-2xl space-y-2.5">
                  <label className="flex items-start gap-3 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={finalizePaymentInput}
                      onChange={(e) => setFinalizePaymentInput(e.target.checked)}
                      className="mt-1 rounded border-black/20 text-apple-blue focus:ring-apple-blue cursor-pointer"
                    />
                    <div>
                      <span className="font-normal text-apple-dark text-xs block">Finalize Business Transactions</span>
                      <span className="text-micro text-black/40 font-normal block leading-normal mt-0.5">
                        Checking this option locks this payment entry as a permanent, immutable record in the ledger. Irreversible action.
                      </span>
                    </div>
                  </label>
                </div>

                {/* Form buttons */}
                <div className="flex items-center gap-3 pt-4 border-t border-black/[0.06]">
                  <button
                    type="button"
                    onClick={() => setPolicyToUpdatePayment(null)}
                    className="flex-1 py-3 bg-black/5 hover:bg-black/10 text-black/60 text-xs font-normal rounded-full transition-colors cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="flex-1 py-3 bg-teal-700 hover:bg-teal-700 text-white text-xs font-normal rounded-full transition-all flex items-center justify-center gap-1.5 shadow-lg shadow-teal-900/20 cursor-pointer active:scale-95"
                  >
                    <span>{finalizePaymentInput ? 'Finalize & Lock' : 'Save Changes'}</span>
                  </button>
                </div>
              </form>
            )}
          </div>
        </motion.div>
      )}</AnimatePresence>}

      {/* Policy Detail Modal */}
      {<AnimatePresence>{activePolicyModal && (
        <motion.div initial={{ opacity: 0, y: 14, scale: 0.99 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: 14, scale: 0.99 }} transition={{ duration: 0.4, ease: [0.22, 1, 0.36, 1] }} className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-sm flex items-center justify-center p-4 sm:p-6 animate-in fade-in duration-200">
          <div className="bg-white rounded-3xl max-w-4xl lg:max-w-5xl w-full p-6 sm:p-8 shadow-2xl shadow-slate-900/10 border border-slate-100 animate-in zoom-in-95 duration-200 relative overflow-hidden max-h-[92vh] flex flex-col">
            
            {/* Minimalist Top Accent Accent Strip (Single Accent Color) */}
            <div className="absolute top-0 left-0 right-0 h-1 bg-slate-900" />

            {/* Modal Header */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between border-b border-slate-100 pb-5 gap-4 shrink-0 mt-1">
              <div>
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="text-xs font-mono font-medium px-3 py-1 bg-slate-100 text-slate-800 rounded-lg uppercase tracking-wider">
                    {activePolicyModal.policyNumber}
                  </span>
                  <span className="text-xs font-medium px-2.5 py-1 bg-slate-100 text-slate-700 rounded-lg">
                    {activePolicyModal.riskType}
                  </span>
                  <span className={`text-xs font-medium px-2.5 py-1 rounded-lg border ${
                    activePolicyPaymentStatus === 'Paid'
                      ? 'bg-slate-900 text-white border-slate-900'
                      : activePolicyPaymentStatus === 'Part Payment'
                      ? 'bg-slate-100 text-slate-800 border-slate-200'
                      : 'bg-slate-50 text-slate-600 border-slate-200'
                  }`}>
                    Payment: {activePolicyPaymentStatus}
                  </span>
                </div>
                <h2 className="text-2xl font-semibold text-slate-900 mt-2.5 tracking-tight">
                  {activePolicyModal.clientName}
                </h2>
                <p className="text-xs text-slate-500 mt-0.5 font-normal">
                  Policy Summary & Underwriting Financial Overview
                </p>
              </div>
              <button
                type="button"
                onClick={() => setActivePolicyModal(null)}
                className="w-9 h-9 rounded-full bg-slate-100 flex items-center justify-center text-slate-500 hover:text-slate-900 hover:bg-slate-200 transition-all active:scale-90 cursor-pointer self-start sm:self-auto"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Scrollable Content Body */}
            <div className="overflow-y-auto space-y-6 py-5 pr-1 text-xs grow">
              
              {/* Minimalist Stat Strip */}
              <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                <div className="bg-slate-50 p-4 rounded-2xl border border-slate-100">
                  <span className="text-slate-400 block font-medium uppercase tracking-wider text-micro">Gross Premium</span>
                  <span className="text-lg font-mono font-semibold text-slate-900 mt-1 block">
                    {formatAccounting(activePolicyModal.annualPremium, 'GH₵')}
                  </span>
                </div>

                <div className="bg-slate-50 p-4 rounded-2xl border border-slate-100">
                  <span className="text-slate-400 block font-medium uppercase tracking-wider text-micro">Net Premium Payable</span>
                  <span className="text-lg font-mono font-semibold text-slate-900 mt-1 block">
                    GH₵{activeNetPrem.toLocaleString(undefined, { minimumFractionDigits: 2 })}
                  </span>
                </div>

                <div className="bg-slate-50 p-4 rounded-2xl border border-slate-100">
                  <span className="text-slate-400 block font-medium uppercase tracking-wider text-micro">Carrier / Insurer</span>
                  <span className="text-sm font-semibold text-slate-900 mt-1 block truncate">
                    {activePolicyModal.insuranceCompany}
                  </span>
                </div>

                <div className="bg-slate-50 p-4 rounded-2xl border border-slate-100">
                  <span className="text-slate-400 block font-medium uppercase tracking-wider text-micro">Effective Period</span>
                  <span className="text-xs font-mono text-slate-800 mt-1 block font-medium">
                    {activePolicyModal.inceptionDate || activePolicyModal.effectiveDate} → {activePolicyModal.expirationDate}
                  </span>
                </div>
              </div>

              {/* Minimalist 2-Column Details Grid */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                
                {/* Left Column: Specifications */}
                <div className="space-y-4">
                  <div className="bg-slate-50/60 p-5 rounded-2xl border border-slate-100 space-y-4">
                    <div className="flex items-center gap-2 border-b border-slate-200/60 pb-3">
                      <FileText className="w-4 h-4 text-slate-700" />
                      <h4 className="font-semibold text-slate-900 text-xs uppercase tracking-wider">Policy Specifications</h4>
                    </div>

                    <div className="grid grid-cols-2 gap-4 text-xs">
                      <div>
                        <span className="text-slate-400 block text-micro uppercase font-medium">Risk Category</span>
                        <span className="font-semibold text-slate-900 block mt-0.5">{activePolicyModal.riskType}</span>
                      </div>
                      <div>
                        <span className="text-slate-400 block text-micro uppercase font-medium">Business Type</span>
                        <span className="font-semibold text-slate-900 block mt-0.5">{activePolicyModal.businessType || 'Direct Business'}</span>
                      </div>
                      <div>
                        <span className="text-slate-400 block text-micro uppercase font-medium">Carrier / Underwriter</span>
                        <span className="font-semibold text-slate-900 block mt-0.5">{activePolicyModal.insuranceCompany}</span>
                      </div>
                      <div>
                        <span className="text-slate-400 block text-micro uppercase font-medium">Servicing Branch</span>
                        <span className="font-semibold text-slate-900 block mt-0.5">{activePolicyModal.branchName || 'Main Branch'}</span>
                      </div>
                      <div>
                        <span className="text-slate-400 block text-micro uppercase font-medium">Relationship Officer</span>
                        <span className="font-semibold text-slate-900 block mt-0.5">{activePolicyModal.relationshipOfficer || 'Not Assigned'}</span>
                      </div>
                      <div>
                        <span className="text-slate-400 block text-micro uppercase font-medium">Renewal Setup</span>
                        <span className="font-semibold text-slate-900 block mt-0.5">{activePolicyModal.autoRenewal ? 'Auto-Renewal Enabled' : 'Manual Dispatch'}</span>
                      </div>
                    </div>
                  </div>

                  <div className="bg-slate-50/60 p-5 rounded-2xl border border-slate-100 space-y-4">
                    <div className="flex items-center gap-2 border-b border-slate-200/60 pb-3">
                      <Shield className="w-4 h-4 text-slate-700" />
                      <h4 className="font-semibold text-slate-900 text-xs uppercase tracking-wider">Sum Insured</h4>
                    </div>

                    <div className="grid grid-cols-2 gap-4 text-xs">
                      <div>
                        <span className="text-slate-400 block text-micro uppercase font-medium">Currency & FX Rate</span>
                        <span className="font-semibold text-slate-900 block mt-0.5">{activePolicyModal.currency || 'GHS'}</span>
                        <span className="text-micro text-slate-400 font-mono mt-0.5 block">Rate: {activePolicyModal.exchangeRate || '1.00'}</span>
                      </div>
                      <div>
                        <span className="text-slate-400 block text-micro uppercase font-medium">Sum Insured / Limit</span>
                        <span className="font-semibold text-slate-900 block mt-0.5 truncate">{activePolicyModal.coverageLimit || 'N/A'}</span>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Right Column: Financial Calculation Ledger */}
                <div className="bg-slate-50/60 p-5 rounded-2xl border border-slate-100 space-y-4 flex flex-col justify-between">
                  <div className="space-y-4">
                    <div className="flex items-center justify-between border-b border-slate-200/60 pb-3">
                      <div className="flex items-center gap-2">
                        <DollarSign className="w-4 h-4 text-slate-700" />
                        <h4 className="font-semibold text-slate-900 text-xs uppercase tracking-wider">Financial Breakdown Ledger</h4>
                      </div>
                      <span className="text-micro font-mono text-slate-400">GH₵ Currency</span>
                    </div>

                    <div className="space-y-3 text-xs">
                      <div className="flex justify-between items-center">
                        <span className="text-slate-500 font-normal">Gross Premium Amount</span>
                        <span className="font-mono font-semibold text-slate-900">GH₵{activePolicyModal.annualPremium.toLocaleString(undefined, { minimumFractionDigits: 2 })}</span>
                      </div>

                      <div className="flex justify-between items-center text-slate-500">
                        <span className="font-normal">Payment Status</span>
                        <div className="flex items-center gap-2">
                          <span className="px-2.5 py-0.5 rounded text-micro font-medium bg-slate-200 text-slate-800 flex items-center gap-1">
                            {activePolicyPaymentStatus}
                            {activePolicyModal.isImmutable && <Lock className="w-2.5 h-2.5 text-slate-500" />}
                          </span>
                          <button
                            type="button"
                            onClick={() => {
                              handleStartUpdatePayment(activePolicyModal);
                              setActivePolicyModal(null);
                            }}
                            className="text-micro text-slate-900 underline font-medium cursor-pointer hover:text-slate-600"
                          >
                            {activePolicyModal.isImmutable ? 'View Receipt' : 'Update'}
                          </button>
                        </div>
                      </div>

                      <div className="border-t border-slate-200/60 my-2"></div>

                      {activeApplyVat && (
                        <>
                          <div className="flex justify-between items-center text-slate-600 font-normal">
                            <span className="flex items-center gap-1"><Percent className="w-3 h-3 text-slate-400" /> VAT ({vatPct}%)</span>
                            <span className="font-mono text-slate-900">-GH₵{activeVatAmt.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
                          </div>
                          <div className="flex justify-between items-center text-slate-500 text-helper">
                            <span>Premium Base for Commission</span>
                            <span className="font-mono font-medium text-slate-700">GH₵{activePremAfterVat.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
                          </div>
                        </>
                      )}

                      <div className="flex justify-between items-center text-slate-600 font-normal">
                        <span className="flex items-center gap-1"><Percent className="w-3 h-3 text-slate-400" /> Gross Commission ({activeBrokeragePct}%)</span>
                        <span className="font-mono text-slate-900">-GH₵{activeGrossBrokerageAmt.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
                      </div>

                      <div className="bg-white p-3 rounded-xl border border-slate-200/80 space-y-1.5 my-1">
                        <div className="flex justify-between items-center text-slate-500 text-helper">
                          <span>Withholding Tax ({whtPct}%)</span>
                          <span className="font-mono text-slate-800">-GH₵{activeWhtAmt.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
                        </div>
                        <div className="flex justify-between items-center text-slate-900 text-helper font-semibold border-t border-slate-100 pt-1.5">
                          <span>Net Broker Commission</span>
                          <span className="font-mono text-slate-900">GH₵{activeNetBrokerageAmt.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
                        </div>
                      </div>

                      <div className="flex justify-between items-center text-slate-600 font-normal">
                        <span className="flex items-center gap-1"><Percent className="w-3 h-3 text-slate-400" /> NIC Charges ({activeNicPct.toFixed(1)}%)</span>
                        <span className="font-mono text-slate-900">-GH₵{activeNicAmt.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
                      </div>
                    </div>
                  </div>

                  <div className="border-t border-slate-200 pt-4 mt-4 bg-white p-4 rounded-xl border border-slate-200 flex justify-between items-center">
                    <div>
                      <span className="text-micro uppercase font-bold text-slate-900 block tracking-wider">NET PREMIUM TO CARRIER</span>
                      <span className="text-micro text-slate-400">Net payable after statutory deductions</span>
                    </div>
                    <span className="text-xl font-bold text-slate-900 font-mono">
                      GH₵{activeNetPrem.toLocaleString(undefined, { minimumFractionDigits: 2 })}
                    </span>
                  </div>
                </div>

              </div>
            </div>

            {/* Footer Actions */}
            <div className="flex flex-col sm:flex-row items-center justify-between pt-4 border-t border-slate-100 gap-3 shrink-0">
              <button
                type="button"
                onClick={() => setActivePolicyModal(null)}
                className="px-6 py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-medium rounded-xl transition-colors cursor-pointer w-full sm:w-auto"
              >
                Close Preview
              </button>

              <div className="flex items-center gap-2.5 w-full sm:w-auto justify-end">
                {getCollectedPremium(activePolicyModal) > 0 && (
                  <button
                    type="button"
                    onClick={() => {
                      if (onFileClaimForPolicy) {
                        onFileClaimForPolicy(activePolicyModal);
                      }
                      setActivePolicyModal(null);
                    }}
                    className="px-5 py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-900 border border-slate-200 text-xs font-medium rounded-xl flex items-center gap-1.5 cursor-pointer active:scale-95 transition-all"
                  >
                    <AlertTriangle className="w-3.5 h-3.5 text-slate-700" />
                    File a Claim
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => {
                    onDispatchPolicyRenewal(activePolicyModal);
                    setActivePolicyModal(null);
                  }}
                  className="px-6 py-2.5 bg-slate-900 hover:bg-slate-800 text-white text-xs font-medium rounded-xl flex items-center gap-2 shadow-sm cursor-pointer active:scale-95 transition-all"
                >
                  <Send className="w-3.5 h-3.5" />
                  Dispatch Renewal Notice
                </button>
              </div>
            </div>

          </div>
        </motion.div>
      )}</AnimatePresence>}
      <BulkImportModal type="policies" open={isImportOpen} onClose={() => setIsImportOpen(false)} onImport={handleImportPolicies} />
    </div>
  );
};
