import React, { useState, useMemo, useEffect } from 'react';
import { Table, TableHead, TableBody, TableRow, TableHeader, TableCell } from './Table';
import { motion, AnimatePresence } from 'motion/react';
import {
  Coins,
  Plus,
  ArrowUpRight,
  TrendingUp,
  Receipt,
  FileSpreadsheet,
  CheckCircle2,
  Clock,
  AlertTriangle,
  Building,
  CreditCard,
  DollarSign,
  Download,
  Filter,
  X,
  History,
  Calendar,
  Layers,
  Percent,
  Lock,
  ShieldCheck,
  RefreshCw,
  ChevronDown,
  User,
  MoreVertical,
} from 'lucide-react';
import { Combobox } from './Combobox';
import { SearchFilterCard } from './SearchFilterCard';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip as RechartsTooltip,
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
} from 'recharts';
import { Policy, Client, CurrencySetting, PaymentStatus, RiskTypeSetting, TaxSettings } from '../types';
import { DateRangePicker, DateRange } from './DateRangePicker';
import { formatAccounting } from '../utils/formatUtils';
import { getCollectedPremium, getOutstandingPremium } from '../utils/policyFinancials';
import { getScheduledTaxRate } from '../utils/taxRateSchedule';

interface AccountsViewProps {
  policies: Policy[];
  clients: Client[];
  currencies: CurrencySetting[];
  onUpdatePolicy: (updatedPolicy: Policy) => void;
  riskTypes?: RiskTypeSetting[];
  initialSubTab?: 'ledger' | 'transactions' | 'analytics' | 'brokerage';
  isDedicatedBrokeragePage?: boolean;
  transactions: PaymentTransaction[];
  onAddTransaction: (txn: PaymentTransaction) => void;
  taxSettings?: TaxSettings;
}

interface PaymentTransaction {
  id: string;
  policyId: string;
  policyNumber: string;
  clientName: string;
  amount: number;
  currency: string;
  method: string;
  reference: string;
  date: string;
  notes?: string;
}

const CustomTooltip = ({ active, payload, label }: any) => {
  if (active && payload && payload.length) {
    return (
      <div className="bg-white/98 backdrop-blur-md p-3 rounded-xl shadow-lg shadow-slate-900/5 border border-slate-100 space-y-1.5 text-support text-slate-800">
        <p className="font-semibold text-slate-900 border-b border-slate-100 pb-1">{label}</p>
        {payload.map((entry: any, index: number) => (
          <div key={`item-${index}`} className="flex items-center justify-between gap-4">
            <span className="font-medium text-slate-500 flex items-center gap-1.5">
              <span className="w-2 h-2 rounded-full" style={{ backgroundColor: entry.color }} />
              {entry.name}:
            </span>
            <span className="font-mono font-semibold text-slate-900">
              {formatAccounting(entry.value, 'GH₵')}
            </span>
          </div>
        ))}
      </div>
    );
  }
  return null;
};

interface InteractiveCardProps {
  children: React.ReactNode;
  className: string;
  label: string;
  onClick: () => void;
}

const InteractiveCard: React.FC<InteractiveCardProps> = ({ children, className, label, onClick }) => (
  <div
    role="button"
    tabIndex={0}
    aria-label={label}
    onClick={onClick}
    onKeyDown={(event) => {
      if (event.key === 'Enter' || event.key === ' ') {
        event.preventDefault();
        onClick();
      }
    }}
    className={`${className} cursor-pointer font-sans transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md focus-visible:outline focus-visible:outline-2 focus-visible:outline-indigo-500`}
  >
    {children}
  </div>
);

export const AccountsView: React.FC<AccountsViewProps> = ({
  policies,
  clients,
  currencies,
  onUpdatePolicy,
  riskTypes,
  initialSubTab,
  isDedicatedBrokeragePage = false,
  transactions,
  onAddTransaction,
  taxSettings,
}) => {
  // Local state for tabs, search, filter, and modal
  const [activeSubTab, setActiveSubTab] = useState<'ledger' | 'transactions' | 'analytics' | 'brokerage'>(initialSubTab || 'ledger');
  const [ledgerViewType, setLedgerViewType] = useState<'clients' | 'insurers'>('clients');
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [currencyFilter, setCurrencyFilter] = useState<string>('all');
  const [insurerFilter, setInsurerFilter] = useState<string>('all');
  const [dateRange, setDateRange] = useState<DateRange>({
    startDate: '',
    endDate: '',
    preset: 'all',
  });

  // Brokerage payment modal states
  const [isBrokerageModalOpen, setIsBrokerageModalOpen] = useState(false);
  const [selectedPolicyForBrokerage, setSelectedPolicyForBrokerage] = useState<Policy | null>(null);
  const [receivedBrokerageAmount, setReceivedBrokerageAmount] = useState<string>('');
  const [brokeragePaymentMethod, setBrokeragePaymentMethod] = useState<string>('Bank Transfer');
  const [brokeragePaymentReference, setBrokeragePaymentReference] = useState<string>('');
  const [brokeragePaymentDate, setBrokeragePaymentDate] = useState<string>(new Date().toISOString().split('T')[0]);
  const [brokeragePaymentNotes, setBrokeragePaymentNotes] = useState<string>('');

  useEffect(() => {
    if (initialSubTab) {
      setActiveSubTab(initialSubTab);
    }
  }, [initialSubTab]);

  // Brokerage Fee Management local states
  const [brokerageFilter, setBrokerageFilter] = useState<'all' | 'fully' | 'partially' | 'unrealized'>('all');
  const [brokerageStatusFilter, setBrokerageStatusFilter] = useState<string>('ALL');
  const [brokerageCurrentPage, setBrokerageCurrentPage] = useState<number>(1);
  const BROKERAGE_ITEMS_PER_PAGE = 10;
  const [editingPolicyBrokerage, setEditingPolicyBrokerage] = useState<Policy | null>(null);
  const [customBrokeragePercent, setCustomBrokeragePercent] = useState<number>(15);
  const [selectedInsurerName, setSelectedInsurerName] = useState<string | null>(null);
  const [insurerSearchQuery, setInsurerSearchQuery] = useState('');

  const openLedger = (paymentStatus: string = 'all') => {
    setActiveSubTab('ledger');
    setLedgerViewType('clients');
    setSearchTerm('');
    setStatusFilter(paymentStatus);
    setCurrencyFilter('all');
    setInsurerFilter('all');
    setDateRange({ startDate: '', endDate: '', preset: 'all' });
  };

  const openBrokerage = (
    paymentFilter: 'all' | 'fully' | 'partially' | 'unrealized' = 'all',
    insurerStatus: string = 'ALL',
  ) => {
    setActiveSubTab('brokerage');
    setSearchTerm('');
    setInsurerFilter('all');
    setDateRange({ startDate: '', endDate: '', preset: 'all' });
    setBrokerageFilter(paymentFilter);
    setBrokerageStatusFilter(insurerStatus);
    setBrokerageCurrentPage(1);
    setSelectedInsurerName(null);
  };
  
  // Modal State
  const [isPaymentModalOpen, setIsPaymentModalOpen] = useState(false);
  const [selectedPolicyForPayment, setSelectedPolicyForPayment] = useState<Policy | null>(null);
  const [paymentAmount, setPaymentAmount] = useState<string>('');
  const [paymentMethod, setPaymentMethod] = useState<string>('Bank Transfer');
  const [paymentReference, setPaymentReference] = useState<string>('');
  const [paymentDate, setPaymentDate] = useState<string>(new Date().toISOString().split('T')[0]);
  const [paymentNotes, setPaymentNotes] = useState<string>('');
  const [openReceivableActionsId, setOpenReceivableActionsId] = useState<string | null>(null);

  // Selected invoice receipt modal
  const [selectedReceipt, setSelectedReceipt] = useState<Policy | null>(null);

  // Local transaction list now received as props and synced to Firestore

  // Derived calculations
  const stats = useMemo(() => {
    let totalGWP = 0;
    let totalPaid = 0;
    let totalOutstanding = 0;
    let totalCommissionsEarned = 0;
    let totalCommissionsOutstanding = 0;

    const getPolicyBrokerageRate = (pol: Policy) => {
      if (typeof pol.brokeragePercentage === 'number') {
        return pol.brokeragePercentage / 100;
      }
      if (!riskTypes) return 0.15;
      const rt = riskTypes.find(r => r.name.toLowerCase().trim() === (pol.riskType || '').toLowerCase().trim());
      if (rt && typeof rt.brokeragePercentage === 'number') {
        return rt.brokeragePercentage / 100;
      }
      return 0.15;
    };

    policies.forEach((p) => {
      const prem = p.annualPremium || 0;
      const premGhc = prem;

      totalGWP += premGhc;

      const brokerageRate = getPolicyBrokerageRate(p);

      const collectedPremium = getCollectedPremium(p);
      const outstandingPremium = getOutstandingPremium(p);
      totalPaid += collectedPremium;
      totalOutstanding += outstandingPremium;
      totalCommissionsEarned += collectedPremium * brokerageRate;
      totalCommissionsOutstanding += outstandingPremium * brokerageRate;
    });

    const collectionRate = totalGWP > 0 ? (totalPaid / totalGWP) * 100 : 0;

    return {
      totalGWP,
      totalPaid,
      totalOutstanding,
      totalCommissionsEarned,
      totalCommissionsOutstanding,
      collectionRate,
    };
  }, [policies, riskTypes]);

  const whtPct = getScheduledTaxRate(taxSettings?.withholdingTaxPercentage ?? 7.5, taxSettings?.withholdingTaxSchedule);

  const { totalWhtEarned, totalWhtOutstanding, totalNetCommissionsEarned, totalNetCommissionsOutstanding } = useMemo(() => {
    const totalWhtEarned = stats.totalCommissionsEarned * (whtPct / 100);
    const totalWhtOutstanding = stats.totalCommissionsOutstanding * (whtPct / 100);
    const totalNetCommissionsEarned = stats.totalCommissionsEarned - totalWhtEarned;
    const totalNetCommissionsOutstanding = stats.totalCommissionsOutstanding - totalWhtOutstanding;

    return {
      totalWhtEarned,
      totalWhtOutstanding,
      totalNetCommissionsEarned,
      totalNetCommissionsOutstanding,
    };
  }, [stats.totalCommissionsEarned, stats.totalCommissionsOutstanding, whtPct]);

  // Derived Unique Insurers from policies
  const uniqueInsurers = useMemo(() => {
    const insurersSet = new Set<string>();
    policies.forEach((p) => {
      if (p.insuranceCompany) {
        insurersSet.add(p.insuranceCompany);
      }
    });
    return Array.from(insurersSet).sort();
  }, [policies]);

  // Filtered Policies for Accounting Ledger
  const filteredLedger = useMemo(() => {
    return policies.filter((p) => {
      const matchesSearch =
        p.clientName.toLowerCase().includes(searchTerm.toLowerCase()) ||
        p.policyNumber.toLowerCase().includes(searchTerm.toLowerCase()) ||
        (p.insuranceCompany && p.insuranceCompany.toLowerCase().includes(searchTerm.toLowerCase())) ||
        (p.riskType && p.riskType.toLowerCase().includes(searchTerm.toLowerCase()));

      const matchesStatus =
        statusFilter === 'all' || p.paymentStatus === statusFilter;

      const matchesCurrency =
        currencyFilter === 'all' || p.currency === currencyFilter;

      const matchesInsurer =
        insurerFilter === 'all' || p.insuranceCompany === insurerFilter;

      const matchesDateRange = (() => {
        if (!dateRange.startDate && !dateRange.endDate) return true;
        const pDate = p.effectiveDate || p.inceptionDate;
        if (!pDate) return true;
        if (dateRange.startDate && pDate < dateRange.startDate) return false;
        if (dateRange.endDate && pDate > dateRange.endDate) return false;
        return true;
      })();

      return matchesSearch && matchesStatus && matchesCurrency && matchesInsurer && matchesDateRange;
    });
  }, [policies, searchTerm, statusFilter, currencyFilter, insurerFilter, dateRange]);

  // Filtered Transactions for Transactions Log
  const filteredTransactions = useMemo(() => {
    return transactions.filter((txn) => {
      const matchesSearch =
        txn.clientName.toLowerCase().includes(searchTerm.toLowerCase()) ||
        txn.policyNumber.toLowerCase().includes(searchTerm.toLowerCase()) ||
        txn.reference.toLowerCase().includes(searchTerm.toLowerCase());

      const matchesCurrency = currencyFilter === 'all' || txn.currency === currencyFilter;

      const matchesDateRange = (() => {
        if (!dateRange.startDate && !dateRange.endDate) return true;
        if (!txn.date) return true;
        if (dateRange.startDate && txn.date < dateRange.startDate) return false;
        if (dateRange.endDate && txn.date > dateRange.endDate) return false;
        return true;
      })();

      return matchesSearch && matchesCurrency && matchesDateRange;
    });
  }, [transactions, searchTerm, currencyFilter, dateRange]);

  // Helper to resolve policy brokerage rate (decimal value, e.g. 0.15)
  const getPolicyBrokerageRateHelper = (pol: Policy) => {
    if (typeof pol.brokeragePercentage === 'number') {
      return pol.brokeragePercentage / 100;
    }
    if (!riskTypes) return 0.15;
    const rt = riskTypes.find(r => r.name === pol.riskType);
    if (rt && typeof rt.brokeragePercentage === 'number') {
      return rt.brokeragePercentage / 100;
    }
    return 0.15;
  };

  // Filtered Policies for Brokerage Fee Management
  const filteredBrokeragePolicies = useMemo(() => {
    return policies.filter((p) => {
      const matchesSearch =
        p.clientName.toLowerCase().includes(searchTerm.toLowerCase()) ||
        p.policyNumber.toLowerCase().includes(searchTerm.toLowerCase()) ||
        p.riskType.toLowerCase().includes(searchTerm.toLowerCase()) ||
        (p.insuranceCompany && p.insuranceCompany.toLowerCase().includes(searchTerm.toLowerCase()));

      if (!matchesSearch) return false;

      const matchesInsurer =
        insurerFilter === 'all' || p.insuranceCompany === insurerFilter;

      if (!matchesInsurer) return false;

      const matchesDateRange = (() => {
        if (!dateRange.startDate && !dateRange.endDate) return true;
        const pDate = p.effectiveDate || p.inceptionDate;
        if (!pDate) return true;
        if (dateRange.startDate && pDate < dateRange.startDate) return false;
        if (dateRange.endDate && pDate > dateRange.endDate) return false;
        return true;
      })();

      if (!matchesDateRange) return false;

      if (brokerageFilter === 'all') return true;
      if (brokerageFilter === 'fully') return p.paymentStatus === 'Paid';
      if (brokerageFilter === 'partially') return p.paymentStatus === 'Part Payment';
      if (brokerageFilter === 'unrealized') return p.paymentStatus === 'Outstanding';
      return true;
    });
  }, [policies, searchTerm, brokerageFilter, insurerFilter, dateRange]);

  // Derived Brokerage Chart Data
  const brokerageChartData = useMemo(() => {
    const map: Record<string, { name: string; realized: number; outstanding: number }> = {};
    policies.forEach((p) => {
      const type = p.riskType || 'Other';
      const bRate = getPolicyBrokerageRateHelper(p);
      const realized = getCollectedPremium(p) * bRate;
      const outstanding = getOutstandingPremium(p) * bRate;

      if (!map[type]) {
        map[type] = { name: type, realized: 0, outstanding: 0 };
      }
      map[type].realized += realized;
      map[type].outstanding += outstanding;
    });
    return Object.values(map).slice(0, 5); // Limit to top 5 categories for design elegance
  }, [policies, riskTypes]);

  // Derived consolidated stats specifically for the Insurer Brokerage Settled vs Owed metrics
  const insurerBrokerageStats = useMemo(() => {
    let totalEligibleCommission = 0;   
    let totalInsurerPaidCommission = 0;  
    let totalInsurerOwedCommission = 0;  
    let totalUnrealizedCommission = 0;   

    policies.forEach((p) => {
      const bRate = getPolicyBrokerageRateHelper(p);
      const totalB = (p.annualPremium || 0) * bRate;

      totalEligibleCommission += totalB;
      if (p.brokeragePaidByCompany === true) {
        totalInsurerPaidCommission += totalB;
      } else {
        totalInsurerOwedCommission += totalB;
      }
    });

    return {
      totalEligibleCommission,
      totalInsurerPaidCommission,
      totalInsurerOwedCommission,
      totalUnrealizedCommission,
    };
  }, [policies, riskTypes]);

  // Derived groups of Insurer Outstanding & Settled items
  const insurerBrokerageGroups = useMemo(() => {
    const map: Record<string, {
      insurerName: string;
      totalOwed: number;
      totalPaid: number;
      policies: Policy[];
    }> = {};

    policies.forEach((p) => {
      const insurer = p.insuranceCompany || 'Other Insurers';
      const bRate = getPolicyBrokerageRateHelper(p);
      const totalB = (p.annualPremium || 0) * bRate;

      if (!map[insurer]) {
        map[insurer] = {
          insurerName: insurer,
          totalOwed: 0,
          totalPaid: 0,
          policies: [],
        };
      }

      if (p.brokeragePaidByCompany === true) {
        map[insurer].totalPaid += totalB;
      } else {
        map[insurer].totalOwed += totalB;
      }
      map[insurer].policies.push(p);
    });

    return Object.values(map);
  }, [policies, riskTypes]);

  // Handle open payment modal
  const handleOpenPaymentModal = (policy: Policy) => {
    setSelectedPolicyForPayment(policy);
    const balance = getOutstandingPremium(policy);

    setPaymentAmount('');
    setPaymentReference(`TXN-${Math.floor(100000 + Math.random() * 900000)}`);
    setIsPaymentModalOpen(true);
  };

  // Handle submit payment
  const handleRecordPaymentSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedPolicyForPayment) return;

    const amountNum = parseFloat(paymentAmount);
    if (isNaN(amountNum) || amountNum <= 0) {
      alert('Please enter a valid payment amount.');
      return;
    }

    // Determine outstanding balance before this payment
    const fullPremium = selectedPolicyForPayment.annualPremium;
    const currentPaid = getCollectedPremium(selectedPolicyForPayment);
    const outstanding = getOutstandingPremium(selectedPolicyForPayment);
    if (amountNum > outstanding) {
      alert(`Payment exceeds the remaining premium balance of ${formatAccounting(outstanding, 'GH₵')}.`);
      return;
    }

    const newTotalPaid = currentPaid + amountNum;
    let newStatus: PaymentStatus = 'Outstanding';

    if (newTotalPaid >= fullPremium) {
      newStatus = 'Paid';
    } else if (newTotalPaid > 0) {
      newStatus = 'Part Payment';
    }

    // Trigger update policy status back to App.tsx
    const updatedPolicy: Policy = {
      ...selectedPolicyForPayment,
      paymentStatus: newStatus,
      paidAmount: newTotalPaid,
    };
    onUpdatePolicy(updatedPolicy);

    // Create localized transaction log
    const newTransaction: PaymentTransaction = {
      id: paymentReference || `TXN-${Math.floor(100000 + Math.random() * 900000)}`,
      policyId: selectedPolicyForPayment.id,
      policyNumber: selectedPolicyForPayment.policyNumber,
      clientName: selectedPolicyForPayment.clientName,
      amount: amountNum,
      currency: selectedPolicyForPayment.currency || 'GHS',
      method: paymentMethod,
      reference: paymentReference,
      date: paymentDate,
      notes: paymentNotes || 'Premium collections recorded.',
    };

    onAddTransaction(newTransaction);

    // Reset Form
    setIsPaymentModalOpen(false);
    setSelectedPolicyForPayment(null);
    setPaymentAmount('');
    setPaymentNotes('');
    setPaymentReference('');
  };

  // Handle save brokerage percent
  const handleSaveBrokeragePercent = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingPolicyBrokerage) return;
    const updated: Policy = {
      ...editingPolicyBrokerage,
      brokeragePercentage: customBrokeragePercent,
    };
    onUpdatePolicy(updated);
    setEditingPolicyBrokerage(null);
  };

  // Handle opening the brokerage modal
  const handleOpenBrokerageModal = (pol: Policy) => {
    const bRate = getPolicyBrokerageRateHelper(pol);
    const premPaid = getCollectedPremium(pol);
    const expectedBFee = Math.round(premPaid * bRate);

    setSelectedPolicyForBrokerage(pol);
    setReceivedBrokerageAmount(expectedBFee.toString());
    setBrokeragePaymentReference(`BRK-${Math.floor(100000 + Math.random() * 900000)}`);
    setBrokeragePaymentDate(new Date().toISOString().split('T')[0]);
    setBrokeragePaymentNotes('');
    setBrokeragePaymentMethod('Bank Transfer');
    setIsBrokerageModalOpen(true);
  };

  // Handle recording received brokerage submit
  const handleRecordBrokerageSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedPolicyForBrokerage) return;

    const amountNum = parseFloat(receivedBrokerageAmount);
    if (isNaN(amountNum) || amountNum < 0) {
      alert('Please enter a valid brokerage amount.');
      return;
    }

    // Trigger update policy back to App.tsx
    const updated: Policy = {
      ...selectedPolicyForBrokerage,
      brokeragePaidByCompany: true,
      brokeragePaidAmount: amountNum,
    };
    onUpdatePolicy(updated);

    // Create localized transaction log for this brokerage receipt
    const newTransaction: PaymentTransaction = {
      id: brokeragePaymentReference || `TXN-${Math.floor(100000 + Math.random() * 900000)}`,
      policyId: selectedPolicyForBrokerage.id,
      policyNumber: selectedPolicyForBrokerage.policyNumber,
      clientName: `${selectedPolicyForBrokerage.insuranceCompany} (Brokerage)`,
      amount: amountNum,
      currency: selectedPolicyForBrokerage.currency || 'GHS',
      method: brokeragePaymentMethod,
      reference: brokeragePaymentReference,
      date: brokeragePaymentDate,
      notes: brokeragePaymentNotes || `Brokerage commission of ${amountNum} received from ${selectedPolicyForBrokerage.insuranceCompany}.`,
    };

    onAddTransaction(newTransaction);

    // Reset Form
    setIsBrokerageModalOpen(false);
    setSelectedPolicyForBrokerage(null);
    setReceivedBrokerageAmount('');
    setBrokeragePaymentNotes('');
    setBrokeragePaymentReference('');
  };

  // Prepare Analytics Data
  const chartDataByInsurer = useMemo(() => {
    const map: Record<string, { name: string; premium: number; paid: number; outstanding: number }> = {};
    policies.forEach((p) => {
      const company = p.insuranceCompany || 'Unknown';
      if (!map[company]) {
        map[company] = { name: company, premium: 0, paid: 0, outstanding: 0 };
      }
      map[company].premium += p.annualPremium || 0;
      map[company].paid += getCollectedPremium(p);
      map[company].outstanding += getOutstandingPremium(p);
    });
    return Object.values(map);
  }, [policies]);

  const chartDataStatusSummary = useMemo(() => {
    let paidCount = 0;
    let partialCount = 0;
    let unpaidCount = 0;

    policies.forEach((p) => {
      if (p.paymentStatus === 'Paid') paidCount++;
      else if (p.paymentStatus === 'Part Payment') partialCount++;
      else unpaidCount++;
    });

    return [
      { name: 'Paid / Settled', value: paidCount, color: '#10b981' },
      { name: 'Part Payment', value: partialCount, color: '#f59e0b' },
      { name: 'Outstanding', value: unpaidCount, color: '#ef4444' },
    ];
  }, [policies]);

  function renderBrokerageManagement() {
    return (
      <div className="space-y-6">
        {/* Stats Cards Row */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <InteractiveCard
            className="bg-white rounded-xl border border-slate-100 p-5 shadow-[0_4px_12px_rgba(15,23,42,0.02)] flex flex-col justify-between"
            label="Show all eligible brokerage commissions"
            onClick={() => openBrokerage()}
          >
            <div className="flex items-center gap-2.5">
              <span className="w-8 h-8 rounded-lg bg-slate-100 text-slate-600 flex items-center justify-center shrink-0">
                <Coins className="w-4 h-4" />
              </span>
              <span className="text-xs font-normal text-slate-500">Expected Commissions</span>
            </div>
            <div className="mt-4">
              <div className="text-2xl font-normal text-slate-900 tracking-tight">
                {formatAccounting(insurerBrokerageStats.totalEligibleCommission, 'GH₵')}
              </div>
              <p className="text-helper text-slate-400 mt-1 font-medium">From collected client premiums</p>
            </div>
          </InteractiveCard>

          <InteractiveCard
            className="bg-white rounded-xl border border-slate-100 p-5 shadow-[0_4px_12px_rgba(15,23,42,0.02)] flex flex-col justify-between"
            label="Show commissions settled by insurers"
            onClick={() => openBrokerage('all', 'SETTLED')}
          >
            <div className="flex items-center gap-2.5">
              <span className="w-8 h-8 rounded-lg bg-emerald-50 text-emerald-600 flex items-center justify-center shrink-0">
                <CheckCircle2 className="w-4 h-4" />
              </span>
              <span className="text-xs font-normal text-emerald-700">Settled by Insurers</span>
            </div>
            <div className="mt-4">
              <div className="text-2xl font-normal text-emerald-600 tracking-tight">
                {formatAccounting(insurerBrokerageStats.totalInsurerPaidCommission, 'GH₵')}
              </div>
              <p className="text-helper text-emerald-500/80 mt-1 font-medium">Paid by insurance companies</p>
            </div>
          </InteractiveCard>

          <InteractiveCard
            className="bg-white rounded-xl border border-slate-100 p-5 shadow-[0_4px_12px_rgba(15,23,42,0.02)] flex flex-col justify-between"
            label="Show outstanding insurer receivables"
            onClick={() => openBrokerage('all', 'OUTSTANDING')}
          >
            <div className="flex items-center gap-2.5">
              <span className="w-8 h-8 rounded-lg bg-amber-50 text-amber-600 flex items-center justify-center shrink-0">
                <Clock className="w-4 h-4" />
              </span>
              <span className="text-xs font-normal text-amber-700">Insurer Receivables</span>
            </div>
            <div className="mt-4">
              <div className="text-2xl font-normal text-amber-600 tracking-tight">
                {formatAccounting(insurerBrokerageStats.totalInsurerOwedCommission, 'GH₵')}
              </div>
              <p className="text-helper text-amber-500/80 mt-1 font-medium">Commissions currently owed</p>
            </div>
          </InteractiveCard>

          <InteractiveCard
            className="bg-white rounded-xl border border-slate-100 p-5 shadow-[0_4px_12px_rgba(15,23,42,0.02)] flex flex-col justify-between"
            label="Show insurer collection overview"
            onClick={() => openBrokerage()}
          >
            <div className="flex items-center gap-2.5">
              <span className="w-8 h-8 rounded-lg bg-indigo-50 text-indigo-600 flex items-center justify-center shrink-0">
                <Percent className="w-4 h-4" />
              </span>
              <span className="text-xs font-normal text-indigo-700">Insurer Collection Rate</span>
            </div>
            <div className="mt-4">
              <div className="text-2xl font-normal text-indigo-600 tracking-tight">
                {(insurerBrokerageStats.totalEligibleCommission > 0
                  ? (insurerBrokerageStats.totalInsurerPaidCommission / insurerBrokerageStats.totalEligibleCommission) * 100
                  : 100
                ).toFixed(1)}%
              </div>
              <p className="text-helper text-indigo-500/80 mt-1 font-medium">Insurer collection efficiency</p>
            </div>
          </InteractiveCard>
        </div>

        {/* Insurer & Status Filters */}
        <div className="bg-white rounded-xl border border-slate-100 shadow-[0_4px_12px_rgba(15,23,42,0.02)] p-6">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div>
              <h3 className="font-normal text-slate-950 text-base">Insurer & Status Reconciliation Filter</h3>
              <p className="text-xs text-slate-500 font-medium mt-0.5">Filter policies by insurance partner and commission settlement status</p>
            </div>
            <div className="flex flex-col sm:flex-row items-center gap-3 w-full md:w-auto">
              <div className="w-full sm:w-64">
                <Combobox
                  options={[
                    { value: 'ALL', label: `All Insurers (${insurerBrokerageGroups.length} Partners)` },
                    ...insurerBrokerageGroups.map(group => ({
                      value: group.insurerName,
                      label: `${group.insurerName} — ${group.totalOwed > 0 ? `Owed: ${formatAccounting(group.totalOwed, 'GH₵')}` : 'Fully Settled'}`
                    }))
                  ]}
                  value={selectedInsurerName || 'ALL'}
                  onChange={(val) => {
                    setSelectedInsurerName(val);
                    setBrokerageCurrentPage(1);
                  }}
                  className="!h-[42px]"
                  icon={<Building className="w-4 h-4 text-slate-400" />}
                />
              </div>
              <div className="w-full sm:w-48">
                <select
                  value={brokerageStatusFilter}
                  onChange={(e) => {
                    setBrokerageStatusFilter(e.target.value);
                    setBrokerageCurrentPage(1);
                  }}
                  className="w-full h-[42px] px-3 bg-white border border-slate-200 rounded-xl text-xs font-normal text-slate-800 focus:outline-none focus:border-slate-800 transition-all cursor-pointer"
                >
                  <option value="ALL">All Statuses</option>
                  <option value="SETTLED">Fully Settled</option>
                  <option value="OUTSTANDING">Outstanding</option>
                </select>
              </div>
            </div>
          </div>
        </div>

        {/* Master Table or Insurer Specific Table */}
        <div className="bg-white rounded-xl border border-slate-100 shadow-[0_4px_12px_rgba(15,23,42,0.02)] overflow-hidden flex flex-col">
          <div className="p-6 border-b border-slate-100 bg-slate-50/20 flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div>
              <div className="text-micro font-normal text-slate-500 uppercase tracking-widest">
                {selectedInsurerName === 'ALL' || !selectedInsurerName ? 'Consolidated Insurer Receivables' : `Insurer Ledger: ${selectedInsurerName}`}
              </div>
              <h3 className="font-normal text-slate-900 text-base mt-0.5">
                {selectedInsurerName === 'ALL' || !selectedInsurerName ? 'All Insurance Partners Master Ledger' : selectedInsurerName}
              </h3>
              <p className="text-xs text-slate-400 font-medium">Viewing eligible client policies and brokerage commission statuses</p>
            </div>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => {
                  alert("Successfully pulled updated brokerage commission agreements and premium collection receipts from central GWP networks.");
                }}
                className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-normal rounded-lg transition-all flex items-center gap-2 cursor-pointer border-0"
              >
                <RefreshCw className="w-3.5 h-3.5 text-slate-500 animate-spin-hover" />
                Sync GWP Networks
              </button>
            </div>
          </div>

          {(() => {
            const basePolicies = selectedInsurerName === 'ALL' || !selectedInsurerName
              ? filteredBrokeragePolicies
              : (insurerBrokerageGroups.find(g => g.insurerName === selectedInsurerName)?.policies || []);

            const statusFiltered = basePolicies.filter(pol => {
              if (brokerageStatusFilter === 'SETTLED') return pol.brokeragePaidByCompany === true;
              if (brokerageStatusFilter === 'OUTSTANDING') return pol.brokeragePaidByCompany !== true;
              return true;
            });

            const totalItems = statusFiltered.length;
            const totalPages = Math.max(1, Math.ceil(totalItems / BROKERAGE_ITEMS_PER_PAGE));
            const validPage = Math.min(brokerageCurrentPage, totalPages);
            const startIndex = (validPage - 1) * BROKERAGE_ITEMS_PER_PAGE;
            const endIndex = Math.min(startIndex + BROKERAGE_ITEMS_PER_PAGE, totalItems);
            const paginatedPolicies = statusFiltered.slice(startIndex, endIndex);

            return (
              <>
                <div className="overflow-x-auto">
                  <Table className="w-full text-left border-collapse">
                    <TableHead>
                      <TableRow className="border-b border-slate-100 bg-slate-50/50 text-micro font-normal text-slate-500 uppercase tracking-wider">
                        <TableHeader className="py-3 px-6">Insurer Partner</TableHeader>
                        <TableHeader className="py-3 px-6">Client / Policy</TableHeader>
                        <TableHeader className="py-3 px-6">Risk Type</TableHeader>
                        <TableHeader className="py-3 px-6 text-right">Premium (GH₵)</TableHeader>
                        <TableHeader className="py-3 px-6 text-center">Brokerage %</TableHeader>
                        <TableHeader className="py-3 px-6 text-right">Gross Commission</TableHeader>
                        <TableHeader className="py-3 px-6 text-center">Status</TableHeader>
                        <TableHeader className="py-3 px-6 text-right pr-6">Action</TableHeader>
                      </TableRow>
                    </TableHead>
                    <TableBody className="divide-y divide-slate-100 text-xs font-medium text-slate-700">
                      {paginatedPolicies.length === 0 ? (
                        <TableRow>
                          <TableCell colSpan={8} className="py-12 text-center text-xs text-slate-400 font-medium">
                            No eligible policies found for the selected insurer or status filter.
                          </TableCell>
                        </TableRow>
                      ) : (
                        paginatedPolicies.map(pol => {
                          const rate = getPolicyBrokerageRateHelper(pol);
                          const premGhs = pol.annualPremium || 0;
                          const totalComm = premGhs * rate;
                          const paidComm = pol.brokeragePaidAmount || (pol.brokeragePaidByCompany ? totalComm : 0);
                          const isSettled = pol.brokeragePaidByCompany === true;

                          return (
                            <TableRow key={pol.id} className="hover:bg-slate-50/30 transition-all">
                              <TableCell className="py-4 px-6 font-normal text-slate-800 flex items-center gap-2">
                                <Building className="w-4 h-4 text-slate-400 shrink-0" />
                                <span>{pol.insuranceCompany || 'Unspecified Insurer'}</span>
                              </TableCell>
                              <TableCell className="py-4 px-6">
                                <div className="font-normal text-slate-900">{pol.clientName}</div>
                                <div className="text-micro text-slate-400 font-mono mt-0.5">{pol.policyNumber || pol.id}</div>
                              </TableCell>
                              <TableCell className="py-4 px-6 text-slate-500">{pol.riskType}</TableCell>
                              <TableCell className="py-4 px-6 text-right font-mono font-normal text-slate-900">
                                {formatAccounting(premGhs, 'GH₵')}
                              </TableCell>
                              <TableCell className="py-4 px-6 text-center">
                                <button
                                  type="button"
                                  onClick={() => setEditingPolicyBrokerage(pol)}
                                  className="px-2 py-0.5 bg-slate-100 hover:bg-slate-200 text-slate-800 rounded text-xs font-normal transition-all cursor-pointer border-0"
                                  title="Edit Brokerage Percentage"
                                >
                                  {(rate * 100).toFixed(0)}%
                                </button>
                              </TableCell>
                              <TableCell className="py-4 px-6 text-right">
                                <div className="font-normal text-slate-900">{formatAccounting(totalComm, 'GH₵')}</div>
                                {!isSettled && (
                                  <div className="text-micro text-rose-600 font-normal mt-0.5">Owed: {formatAccounting(totalComm - paidComm, 'GH₵')}</div>
                                )}
                              </TableCell>
                              <TableCell className="py-4 px-6 text-center">
                                {isSettled ? (
                                  <span className="px-2.5 py-0.5 bg-emerald-50 text-emerald-700 rounded-full text-micro font-normal border border-emerald-100 inline-flex items-center gap-1">
                                    <CheckCircle2 className="w-3 h-3" /> Fully Settled
                                  </span>
                                ) : (
                                  <span className="px-2.5 py-0.5 bg-amber-50 text-amber-700 rounded-full text-micro font-normal border border-amber-100 inline-flex items-center gap-1">
                                    <Clock className="w-3 h-3" /> Outstanding
                                  </span>
                                )}
                              </TableCell>
                              <TableCell className="py-4 px-6 text-right space-x-2 pr-6">
                                {!isSettled ? (
                                  <button
                                    type="button"
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      handleOpenBrokerageModal(pol);
                                    }}
                                    className="px-3 py-1.5 bg-slate-950 text-white rounded-lg text-xs font-normal hover:bg-slate-800 transition-all cursor-pointer border-0"
                                  >
                                    Record Receipt
                                  </button>
                                ) : (
                                  <button
                                    type="button"
                                    onClick={() => {
                                      onUpdatePolicy({ ...pol, brokeragePaidByCompany: false, brokeragePaidAmount: undefined });
                                    }}
                                    className="px-3 py-1.5 bg-slate-100 text-slate-700 rounded-lg text-xs font-normal hover:bg-slate-200 transition-all cursor-pointer border-0"
                                  >
                                    Reset
                                  </button>
                                )}
                              </TableCell>
                            </TableRow>
                          );
                        })
                      )}
                    </TableBody>
                  </Table>
                </div>

                {/* Pagination Controls */}
                {totalItems > 0 && (
                  <div className="p-4 border-t border-slate-100 bg-slate-50/20 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-slate-500 font-normal">
                    <div>
                      Showing <span className="font-semibold text-slate-800">{totalItems > 0 ? startIndex + 1 : 0} - {endIndex}</span> of <span className="font-semibold text-slate-800">{totalItems}</span> policies
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        disabled={validPage <= 1}
                        onClick={() => setBrokerageCurrentPage(p => Math.max(1, p - 1))}
                        className="px-3 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 disabled:opacity-40 disabled:cursor-not-allowed transition-all cursor-pointer font-normal"
                      >
                        Previous
                      </button>
                      <span className="px-3 py-1.5 text-slate-600 font-mono">
                        Page {validPage} of {totalPages}
                      </span>
                      <button
                        type="button"
                        disabled={validPage >= totalPages}
                        onClick={() => setBrokerageCurrentPage(p => Math.min(totalPages, p + 1))}
                        className="px-3 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 disabled:opacity-40 disabled:cursor-not-allowed transition-all cursor-pointer font-normal"
                      >
                        Next
                      </button>
                    </div>
                  </div>
                )}
              </>
            );
          })()}
        </div>
      </div>
    );
  }

  const handleExportCSV = () => {
    let csvContent = "data:text/csv;charset=utf-8,";

    if (ledgerViewType === 'clients') {
      csvContent += "Invoice & Policy,Client Name,Risk Category,Insurer,Annual Premium,Premium Paid,Balance Due,Status\n";
      filteredLedger.forEach(pol => {
        const totalPrem = pol.annualPremium;
        const paidAmount = getCollectedPremium(pol);
        const balanceDue = getOutstandingPremium(pol);
        
        csvContent += `"${pol.policyNumber}","${pol.clientName}","${pol.riskType}","${pol.insuranceCompany || 'N/A'}","GH₵ ${totalPrem}","GH₵ ${paidAmount}","GH₵ ${balanceDue}","${pol.paymentStatus}"\n`;
      });
    } else {
      csvContent += "Insurer / Company,Policy Number,Client Name,Collected Premium,Comm. Rate,Commission Earned,Insurer Status\n";
      filteredBrokeragePolicies.forEach(pol => {
        const bRate = getPolicyBrokerageRateHelper(pol);
        const totalPrem = pol.annualPremium;
        const premPaid = getCollectedPremium(pol);
        const bFee = premPaid * bRate;
        const isSettledByInsurer = pol.brokeragePaidByCompany === true;
        
        csvContent += `"${pol.insuranceCompany || 'N/A'}","${pol.policyNumber}","${pol.clientName}","GH₵ ${premPaid}","${(bRate * 100).toFixed(1)}%","GH₵ ${bFee.toFixed(2)}","${isSettledByInsurer ? 'Settled' : (bFee > 0 ? 'Owed' : 'Pending Client Payment')}"\n`;
      });
    }

    const encodedUri = encodeURI(csvContent);
    const link = document.createElement("a");
    link.setAttribute("href", encodedUri);
    link.setAttribute("download", `${ledgerViewType}_ledger_${new Date().toISOString().split('T')[0]}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const brokerageRate = selectedPolicyForBrokerage ? getPolicyBrokerageRateHelper(selectedPolicyForBrokerage) : 0;
  const brokeragePremPaid = selectedPolicyForBrokerage ? getCollectedPremium(selectedPolicyForBrokerage) : 0;
  const brokerageExpectedFee = selectedPolicyForBrokerage ? Math.round(brokeragePremPaid * brokerageRate) : 0;
  const currSymbol = 'GH₵';

  if (isDedicatedBrokeragePage) {
    return (
      <div className="relative space-y-8 font-sans animate-in fade-in slide-in-from-bottom-4 duration-700 pb-16">
        <div>
          <h1 className="text-2xl font-normal tracking-tight text-apple-dark">Brokerage Fee Management</h1>
          <p className="text-body text-black/55 font-medium mt-1">
            Track, calculate, and reconcile commissions and outstanding brokerage receivables across insurance insurers.
          </p>
        </div>

        {renderBrokerageManagement()}
      </div>
    );
  }

  return (
    <div className="relative space-y-8 font-sans animate-in fade-in slide-in-from-bottom-4 duration-700">


      {/* Accounting Statistics Grid */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <InteractiveCard
          className="bg-white rounded-xl border border-slate-100 p-5 shadow-[0_4px_12px_rgba(15,23,42,0.02)] flex flex-col justify-between"
          label="Open the accounting ledger for all premiums"
          onClick={() => openLedger()}
        >
          <div className="flex items-center gap-2 text-black">
            <FileSpreadsheet className="w-4 h-4 text-slate-400 shrink-0" />
            <span className="text-xs font-normal">Gross Written (GWP)</span>
          </div>
          <div className="mt-4">
            <div className="text-xl sm:text-2xl font-normal text-black tracking-tight">
              {formatAccounting(stats.totalGWP, 'GH₵')}
            </div>
            <p className="text-micro text-black mt-1 font-normal">Equivalent in Cedis</p>
          </div>
        </InteractiveCard>

        <InteractiveCard
          className="bg-white rounded-xl border border-slate-100 p-5 shadow-[0_4px_12px_rgba(15,23,42,0.02)] flex flex-col justify-between"
          label="Open transaction logs for collected premiums"
          onClick={() => setActiveSubTab('transactions')}
        >
          <div className="flex items-center gap-2 text-black">
            <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0" />
            <span className="text-xs font-normal">Settled Premiums</span>
          </div>
          <div className="mt-4">
            <div className="text-xl sm:text-2xl font-normal text-black tracking-tight">
              {formatAccounting(stats.totalPaid, 'GH₵')}
            </div>
            <p className="text-micro text-black mt-1 font-normal">Collected securely</p>
          </div>
        </InteractiveCard>

        <InteractiveCard
          className="bg-white rounded-xl border border-slate-100 p-5 shadow-[0_4px_12px_rgba(15,23,42,0.02)] flex flex-col justify-between"
          label="Open the ledger filtered to outstanding receivables"
          onClick={() => openLedger('Outstanding')}
        >
          <div className="flex items-center gap-2 text-black">
            <Clock className="w-4 h-4 text-rose-500 shrink-0" />
            <span className="text-xs font-normal">Receivables Due</span>
          </div>
          <div className="mt-4">
            <div className="text-xl sm:text-2xl font-normal text-black tracking-tight">
              {formatAccounting(stats.totalOutstanding, 'GH₵')}
            </div>
            <p className="text-micro text-black mt-1 font-normal">Uncollected balance</p>
          </div>
        </InteractiveCard>

        <InteractiveCard
          className="bg-white rounded-xl border border-slate-100 p-5 shadow-[0_4px_12px_rgba(15,23,42,0.02)] flex flex-col justify-between"
          label="Open financial analytics"
          onClick={() => setActiveSubTab('analytics')}
        >
          <div className="flex items-center gap-2 text-black">
            <Percent className="w-4 h-4 text-indigo-500 shrink-0" />
            <span className="text-xs font-normal">Collection Rate</span>
          </div>
          <div className="mt-4">
            <div className="text-xl sm:text-2xl font-normal text-black tracking-tight">
              {stats.collectionRate.toFixed(1)}%
            </div>
            <div className="mt-2 w-full bg-slate-100 h-1 rounded-full overflow-hidden">
              <div
                className="bg-indigo-600 h-full rounded-full transition-all duration-500"
                style={{ width: `${Math.min(100, stats.collectionRate)}%` }}
              />
            </div>
          </div>
        </InteractiveCard>

        <InteractiveCard
          className="bg-white rounded-xl border border-slate-100 p-5 shadow-[0_4px_12px_rgba(15,23,42,0.02)] flex flex-col justify-between"
          label="Open brokerage fee management"
          onClick={() => openBrokerage()}
        >
          <div className="flex items-center gap-2 text-black">
            <TrendingUp className="w-4 h-4 text-amber-500 shrink-0" />
            <span className="text-xs font-normal">Gross Commission</span>
          </div>
          <div className="mt-4">
            <div className="text-xl sm:text-2xl font-normal text-black tracking-tight">
              {formatAccounting(stats.totalCommissionsEarned, 'GH₵')}
            </div>
            <p className="text-micro text-black mt-1 font-normal">Based on risk type %</p>
          </div>
        </InteractiveCard>

        <InteractiveCard
          className="bg-white rounded-xl border border-slate-100 p-5 shadow-[0_4px_12px_rgba(15,23,42,0.02)] flex flex-col justify-between"
          label="Open brokerage fee management filtered to outstanding premiums"
          onClick={() => openBrokerage('unrealized')}
        >
          <div className="flex items-center gap-2 text-slate-500">
            <AlertTriangle className="w-4 h-4 text-rose-400 shrink-0" />
            <span className="text-xs font-normal">Gross Commission Unpaid</span>
          </div>
          <div className="mt-4">
            <div className="text-xl sm:text-2xl font-normal text-rose-500 tracking-tight">
              {formatAccounting(stats.totalCommissionsOutstanding, 'GH₵')}
            </div>
            <p className="text-micro text-rose-400/80 mt-1 font-normal">Pending premium</p>
          </div>
        </InteractiveCard>

        <InteractiveCard
          className="bg-white rounded-xl border border-slate-100 p-5 shadow-[0_4px_12px_rgba(15,23,42,0.02)] flex flex-col justify-between"
          label="Open financial analytics for withholding tax"
          onClick={() => setActiveSubTab('analytics')}
        >
          <div className="flex items-center gap-2 text-black">
            <Percent className="w-4 h-4 text-amber-600 shrink-0" />
            <span className="text-xs font-normal">WHT ({whtPct}%)</span>
          </div>
          <div className="mt-4">
            <div className="text-xl sm:text-2xl font-normal text-black tracking-tight">
              {formatAccounting(totalWhtEarned, 'GH₵')}
            </div>
            <p className="text-micro text-black mt-1 font-normal">Tax on settled comm.</p>
          </div>
        </InteractiveCard>

        <InteractiveCard
          className="bg-white rounded-xl border border-slate-100 p-5 shadow-[0_4px_12px_rgba(15,23,42,0.02)] flex flex-col justify-between"
          label="Open financial analytics for net commission"
          onClick={() => setActiveSubTab('analytics')}
        >
          <div className="flex items-center gap-2 text-black">
            <ShieldCheck className="w-4 h-4 text-emerald-500 shrink-0" />
            <span className="text-xs font-normal">Net Commission</span>
          </div>
          <div className="mt-4">
            <div className="text-xl sm:text-2xl font-normal text-black tracking-tight">
              {formatAccounting(totalNetCommissionsEarned, 'GH₵')}
            </div>
            <p className="text-micro text-black mt-1 font-normal">Take-home revenue</p>
          </div>
        </InteractiveCard>
      </div>

      {/* Segmented Control Sub-Tabs */}
      <div className="flex bg-slate-100/80 p-1 rounded-xl self-start gap-1 overflow-x-auto max-w-full scrollbar-none">
        <button
          onClick={() => setActiveSubTab('ledger')}
          className={`px-4 py-2 text-xs font-normal rounded-lg transition-all flex items-center gap-2 whitespace-nowrap border-0 cursor-pointer ${
            activeSubTab === 'ledger'
              ? 'bg-white text-slate-900 shadow-[0_2px_8px_rgba(15,23,42,0.05)]'
              : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          <Receipt className="w-3.5 h-3.5" />
          Accounting Ledger
        </button>
        <button
          onClick={() => setActiveSubTab('transactions')}
          className={`px-4 py-2 text-xs font-normal rounded-lg transition-all flex items-center gap-2 whitespace-nowrap border-0 cursor-pointer ${
            activeSubTab === 'transactions'
              ? 'bg-white text-slate-900 shadow-[0_2px_8px_rgba(15,23,42,0.05)]'
              : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          <History className="w-3.5 h-3.5" />
          Transaction Logs
        </button>
        <button
          onClick={() => setActiveSubTab('analytics')}
          className={`px-4 py-2 text-xs font-normal rounded-lg transition-all flex items-center gap-2 whitespace-nowrap border-0 cursor-pointer ${
            activeSubTab === 'analytics'
              ? 'bg-white text-slate-900 shadow-[0_2px_8px_rgba(15,23,42,0.05)]'
              : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          <Layers className="w-3.5 h-3.5" />
          Financial Analytics
        </button>
        <button
          onClick={() => setActiveSubTab('brokerage')}
          className={`px-4 py-2 text-xs font-normal rounded-lg transition-all flex items-center gap-2 whitespace-nowrap border-0 cursor-pointer ${
            activeSubTab === 'brokerage'
              ? 'bg-white text-slate-900 shadow-[0_2px_8px_rgba(15,23,42,0.05)]'
              : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          <Coins className="w-3.5 h-3.5" />
          Brokerage Fees
        </button>
      </div>

      {/* Primary Tab View Content */}
      {activeSubTab === 'ledger' && (
        <div className="space-y-8 animate-in fade-in duration-500">
          
          {/* Visual Stream Comparison Cards */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            
            {/* Stream 1: Client Premium Receivables */}
            <InteractiveCard
              className="bg-white p-6 rounded-xl border border-slate-100 shadow-[0_4px_12px_rgba(15,23,42,0.02)] flex flex-col justify-between space-y-5"
              label="Open the ledger for client premium receivables"
              onClick={() => openLedger('Outstanding')}
            >
              <div className="flex items-start justify-between gap-4">
                <div className="space-y-1">
                  <span className="text-micro font-normal text-indigo-700 bg-indigo-50 px-2.5 py-0.5 rounded-full uppercase tracking-wider">
                    Stream 1: Client Receivables
                  </span>
                  <h3 className="font-normal text-slate-900 text-base mt-2">Client Premium Receivables</h3>
                  <p className="text-xs text-slate-400 font-medium">Gross premium due from clients vs payments collected</p>
                </div>
                <div className="text-right">
                  <span className="text-2xl font-normal text-indigo-600">GH₵{Math.round(stats.totalPaid).toLocaleString()}</span>
                  <span className="block text-micro text-slate-400 font-normal uppercase tracking-wider mt-0.5">Collected From Clients</span>
                </div>
              </div>

              {/* Progress bar */}
              <div className="space-y-2.5 pt-2">
                <div className="flex justify-between text-xs font-normal text-slate-600">
                  <span>Client Payment Settlement Rate</span>
                  <span className="font-normal">{stats.collectionRate.toFixed(1)}%</span>
                </div>
                <div className="w-full bg-slate-100 h-2 rounded-full overflow-hidden flex">
                  <div 
                    className="bg-emerald-500 h-full transition-all duration-500" 
                    style={{ width: `${stats.collectionRate}%` }}
                    title={`Paid: ${stats.collectionRate.toFixed(1)}%`}
                  />
                  <div 
                    className="bg-amber-400 h-full transition-all duration-500" 
                    style={{ width: `${Math.min(100 - stats.collectionRate, (policies.filter(p => p.paymentStatus === 'Part Payment').length / (policies.length || 1)) * 100)}%` }}
                    title="Part Paid"
                  />
                </div>
                <div className="flex flex-wrap gap-4 text-xs font-medium text-slate-500 pt-1">
                  <span className="flex items-center gap-1.5"><span className="w-2 h-2 rounded-full bg-emerald-500" /> Settled: GH₵{Math.round(stats.totalPaid).toLocaleString()}</span>
                  <span className="flex items-center gap-1.5"><span className="w-2 h-2 rounded-full bg-rose-400" /> Outstanding: GH₵{Math.round(stats.totalOutstanding).toLocaleString()}</span>
                </div>
              </div>

              {/* Flattened Financial Summary Blocks (No Cards-inside-cards) */}
              <div className="grid grid-cols-3 gap-2.5 pt-4 border-t border-slate-100 text-center">
                <div>
                  <span className="text-micro font-medium text-slate-400 uppercase tracking-wider block">GWP Invoiced</span>
                  <div className="text-sm font-normal text-slate-900 mt-1">GH₵{Math.round(stats.totalGWP).toLocaleString()}</div>
                </div>
                <div className="border-l border-slate-100">
                  <span className="text-micro font-medium text-slate-400 uppercase tracking-wider block">Paid By Clients</span>
                  <div className="text-sm font-normal text-emerald-600 mt-1">GH₵{Math.round(stats.totalPaid).toLocaleString()}</div>
                </div>
                <div className="border-l border-slate-100">
                  <span className="text-micro font-medium text-slate-400 uppercase tracking-wider block">Unpaid Balance</span>
                  <div className="text-sm font-normal text-rose-500 mt-1">GH₵{Math.round(stats.totalOutstanding).toLocaleString()}</div>
                </div>
              </div>
            </InteractiveCard>
            {/* Stream 2: Insurer Brokerage Commissions */}
            <InteractiveCard
              className="bg-white p-6 rounded-xl border border-slate-100 shadow-[0_4px_12px_rgba(15,23,42,0.02)] flex flex-col justify-between space-y-5"
              label="Open insurer brokerage commission details"
              onClick={() => openBrokerage()}
            >
              <div className="flex items-start justify-between gap-4">
                <div className="space-y-1">
                  <span className="text-micro font-normal text-amber-700 bg-amber-50 px-2.5 py-0.5 rounded-full uppercase tracking-wider">
                    Stream 2: Insurer Brokerage
                  </span>
                  <h3 className="font-normal text-slate-900 text-base mt-2">Insurer Brokerage Commissions</h3>
                  <p className="text-xs text-slate-400 font-medium">Commissions earned from insurers vs settled payouts</p>
                </div>
                <div className="text-right">
                  <span className="text-2xl font-normal text-amber-600">GH₵{Math.round(insurerBrokerageStats.totalInsurerPaidCommission).toLocaleString()}</span>
                  <span className="block text-micro text-slate-400 font-normal uppercase tracking-wider mt-0.5">Settled by Insurers</span>
                </div>
              </div>

              {/* Progress bar */}
              <div className="space-y-2.5 pt-2">
                {(() => {
                  const insurerRate = insurerBrokerageStats.totalEligibleCommission > 0
                    ? (insurerBrokerageStats.totalInsurerPaidCommission / insurerBrokerageStats.totalEligibleCommission) * 100
                    : 0;
                  return (
                    <>
                      <div className="flex justify-between text-xs font-normal text-slate-600">
                        <span>Insurer Payout Settlement Rate</span>
                        <span className="font-normal">{insurerRate.toFixed(1)}%</span>
                      </div>
                      <div className="w-full bg-slate-100 h-2 rounded-full overflow-hidden flex">
                        <div 
                          className="bg-amber-500 h-full transition-all duration-500" 
                          style={{ width: `${insurerRate}%` }}
                          title={`Insurer Paid: ${insurerRate.toFixed(1)}%`}
                        />
                      </div>
                      <div className="flex flex-wrap gap-4 text-xs font-medium text-slate-500 pt-1">
                        <span className="flex items-center gap-1.5"><span className="w-2 h-2 rounded-full bg-amber-500" /> Settled: GH₵{Math.round(insurerBrokerageStats.totalInsurerPaidCommission).toLocaleString()}</span>
                        <span className="flex items-center gap-1.5"><span className="w-2 h-2 rounded-full bg-rose-400" /> Outstanding: GH₵{Math.round(insurerBrokerageStats.totalInsurerOwedCommission).toLocaleString()}</span>
                      </div>
                    </>
                  );
                })()}
              </div>

              {/* Flattened Financial Summary Blocks (No Cards-inside-cards) */}
              <div className="grid grid-cols-3 gap-2.5 pt-4 border-t border-slate-100 text-center">
                <div>
                  <span className="text-micro font-medium text-slate-400 uppercase tracking-wider block">Total Commission</span>
                  <div className="text-sm font-normal text-slate-900 mt-1">GH₵{Math.round(insurerBrokerageStats.totalEligibleCommission + insurerBrokerageStats.totalUnrealizedCommission).toLocaleString()}</div>
                </div>
                <div className="border-l border-slate-100">
                  <span className="text-micro font-medium text-slate-400 uppercase tracking-wider block">Insurer Settled</span>
                  <div className="text-sm font-normal text-emerald-600 mt-1">GH₵{Math.round(insurerBrokerageStats.totalInsurerPaidCommission).toLocaleString()}</div>
                </div>
                <div className="border-l border-slate-100">
                  <span className="text-micro font-medium text-slate-400 uppercase tracking-wider block">Insurer Owed</span>
                  <div className="text-sm font-normal text-rose-500 mt-1">GH₵{Math.round(insurerBrokerageStats.totalInsurerOwedCommission).toLocaleString()}</div>
                </div>
              </div>
            </InteractiveCard>

          </div>

          {/* Visual Stream Comparison Chart */}
          {(() => {
            const streamData = [
              {
                name: 'Client Premiums Stream',
                'Gross / GWP Target': Math.round(stats.totalGWP),
                'Settled / Collected': Math.round(stats.totalPaid),
                'Outstanding Receivable': Math.round(stats.totalOutstanding),
              },
              {
                name: 'Insurer Brokerage Stream',
                'Gross / GWP Target': Math.round(insurerBrokerageStats.totalEligibleCommission + insurerBrokerageStats.totalUnrealizedCommission),
                'Settled / Collected': Math.round(insurerBrokerageStats.totalInsurerPaidCommission),
                'Outstanding Receivable': Math.round(insurerBrokerageStats.totalInsurerOwedCommission),
              }
            ];

            return (
              <div className="bg-white p-6 rounded-xl border border-slate-100 shadow-[0_4px_12px_rgba(15,23,42,0.02)] space-y-6">
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                  <div>
                    <h4 className="font-normal text-slate-900 text-sm flex items-center gap-2">
                      <Layers className="w-4 h-4 text-slate-500" />
                      Financial Stream Split: Client Premiums vs. Insurer Brokerage
                    </h4>
                    <p className="text-xs text-slate-400 font-medium mt-0.5">
                      Clear visual separation of premium payments (due from clients) versus brokerage commissions (due from insurance companies).
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-4 text-helper font-normal text-slate-500">
                    <span className="flex items-center gap-1.5">
                      <span className="w-2 h-2 rounded-full bg-slate-500" /> Target Gross Value
                    </span>
                    <span className="flex items-center gap-1.5">
                      <span className="w-2 h-2 rounded-full bg-emerald-500" /> Settled / Received
                    </span>
                    <span className="flex items-center gap-1.5">
                      <span className="w-2 h-2 rounded-full bg-rose-500" /> Outstanding Balance
                    </span>
                  </div>
                </div>

                <div className="h-64 pt-2">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={streamData} margin={{ top: 10, right: 10, left: 0, bottom: 5 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
                      <XAxis dataKey="name" stroke="#94a3b8" tick={{ fontSize: 'var(--type-chart-axis-size)', fontFamily: 'inherit' }} tickLine={false} />
                      <YAxis stroke="#94a3b8" tick={{ fontSize: 'var(--type-chart-axis-size)', fontFamily: 'inherit' }} tickLine={false} tickFormatter={(val) => `GH₵${val.toLocaleString()}`} />
                      <RechartsTooltip content={<CustomTooltip />} />
                      <Bar dataKey="Gross / GWP Target" fill="#64748b" radius={[4, 4, 0, 0]} barSize={28} />
                      <Bar dataKey="Settled / Collected" fill="#10b981" radius={[4, 4, 0, 0]} barSize={28} />
                      <Bar dataKey="Outstanding Receivable" fill="#f43f5e" radius={[4, 4, 0, 0]} barSize={28} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </div>
            );
          })()}

          {/* Table Control */}
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-4 pt-4 border-t border-slate-100">
            <div className="text-left text-xs text-slate-500 font-normal">
              Currently viewing <strong className="text-slate-800">Client Accounts Receivables</strong>
            </div>
            <button
              onClick={handleExportCSV}
              className="flex items-center gap-2 px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg text-xs font-normal transition-all border-0 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              Export to CSV
            </button>
          </div>

          {/* Filters Bar */}
          <SearchFilterCard
            value={searchTerm}
            onChange={setSearchTerm}
            placeholder="Search ledger by client, policy number, risk type, insurer..."
            ariaLabel="Search client accounts receivables"
            variant="slate"
            className="mb-4"
            searchClassName="lg:min-w-[320px] max-w-[40%]"
          >
            <div className="flex w-full flex-wrap items-center gap-2 lg:w-auto">
              <div className="w-40">
                <Combobox
                  options={[
                    { value: 'all', label: 'All Statuses' },
                    { value: 'Paid', label: 'Paid' },
                    { value: 'Part Payment', label: 'Part Payment' },
                    { value: 'Outstanding', label: 'Outstanding' }
                  ]}
                  value={statusFilter}
                  onChange={(val) => setStatusFilter(val)}
                  className="!h-[42px]"
                />
              </div>

              <div className="w-48">
                <Combobox
                  options={[
                    { value: 'all', label: 'All Insurers' },
                    ...uniqueInsurers.map((ins) => ({ value: ins, label: ins }))
                  ]}
                  value={insurerFilter}
                  onChange={(val) => setInsurerFilter(val)}
                  className="!h-[42px]"
                />
              </div>

              <div className="w-40">
                <Combobox
                  options={[
                    { value: 'all', label: 'All Currencies' },
                    ...currencies.map((curr) => ({
                      value: curr.code,
                      label: `${curr.code} (${curr.symbol})`
                    }))
                  ]}
                  value={currencyFilter}
                  onChange={(val) => setCurrencyFilter(val)}
                  className="!h-[42px]"
                />
              </div>

              {/* Date Range Picker */}
              <DateRangePicker value={dateRange} onChange={setDateRange} />

              {/* Reset filter button */}
              {(searchTerm !== '' || statusFilter !== 'all' || currencyFilter !== 'all' || insurerFilter !== 'all' || dateRange.preset !== 'all' || Boolean(dateRange.startDate || dateRange.endDate)) && (
                <button
                  onClick={() => {
                    setSearchTerm('');
                    setStatusFilter('all');
                    setCurrencyFilter('all');
                    setInsurerFilter('all');
                    setDateRange({ startDate: '', endDate: '', preset: 'all' });
                  }}
                  className="px-4 py-2 bg-teal-50 text-teal-700 rounded-xl font-normal text-xs hover:bg-teal-100 transition-colors flex items-center gap-1.5 border-0 cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" /> Clear Filters
                </button>
              )}
            </div>
          </SearchFilterCard>

          {/* Ledger Table */}
          <div className="bg-white rounded-xl border border-slate-100 shadow-[0_4px_12px_rgba(15,23,42,0.02)] overflow-hidden">
            <div className="overflow-x-auto">
              {/* CLIENTS TABLE */}
              <Table className="w-full text-left border-collapse">
                <TableHead>
                  <TableRow className="border-b border-slate-100 bg-slate-50/50">
                    <TableHeader className="p-4 text-micro font-normal text-slate-500 uppercase tracking-wider pl-6">Invoice & Policy</TableHeader>
                    <TableHeader className="p-4 text-micro font-normal text-slate-500 uppercase tracking-wider">Client Name</TableHeader>
                    <TableHeader className="p-4 text-micro font-normal text-slate-500 uppercase tracking-wider">Risk Category / Insurer</TableHeader>
                    <TableHeader className="p-4 text-micro font-normal text-slate-500 uppercase tracking-wider text-right">Annual Premium</TableHeader>
                    <TableHeader className="p-4 text-micro font-normal text-slate-500 uppercase tracking-wider text-right">Premium Paid</TableHeader>
                    <TableHeader className="p-4 text-micro font-normal text-slate-500 uppercase tracking-wider text-right">Balance Due</TableHeader>
                    <TableHeader className="p-4 text-micro font-normal text-slate-500 uppercase tracking-wider text-center">Status</TableHeader>
                    <TableHeader className="p-4 text-micro font-normal text-slate-500 uppercase tracking-wider text-right pr-6">Actions</TableHeader>
                  </TableRow>
                </TableHead>
                <TableBody className="divide-y divide-slate-100">
                  {filteredLedger.length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={8} className="p-12 text-center text-black/40 font-normal text-body">
                        No matching premium ledger invoices found.
                      </TableCell>
                    </TableRow>
                  ) : (
                    filteredLedger.map((pol) => {
                      const totalPrem = pol.annualPremium;
                      const currencySymbol = 'GH₵';
                      
                      // Calculate dynamic values for row display
                      const paidVal = getCollectedPremium(pol);
                      const balVal = getOutstandingPremium(pol);
                      const isPaid = balVal <= 0;
                      const isPartial = paidVal > 0 && balVal > 0;
                      const collectionPercentage = totalPrem > 0 ? Math.round((paidVal / totalPrem) * 100) : 0;

                      return (
                        <TableRow key={pol.id} className="hover:bg-slate-50/30 transition-colors">
                          {/* Invoice / Policy */}
                          <TableCell className="p-4 pl-6">
                            <div className="font-normal text-slate-900 text-body tracking-tight">
                              INV-2026-{pol.policyNumber.split('-').pop()}
                            </div>
                            <div className="text-micro font-normal text-slate-400 mt-0.5 uppercase tracking-wide">
                              POL: {pol.policyNumber}
                            </div>
                          </TableCell>

                          {/* Client */}
                          <TableCell className="p-4">
                            <div className="font-normal text-slate-800 text-body tracking-tight">
                              {pol.clientName}
                            </div>
                            <div className="text-micro font-medium text-slate-400 mt-0.5">
                              {pol.businessType || 'New Business'}
                            </div>
                          </TableCell>

                          {/* Risk & Insurer */}
                          <TableCell className="p-4">
                            <div className="font-normal text-slate-700 text-body tracking-tight">
                              {pol.riskType}
                            </div>
                            <div className="text-micro text-slate-400 font-medium mt-0.5 flex items-center gap-1">
                              <Building className="w-3 h-3 text-slate-400" /> {pol.insuranceCompany}
                            </div>
                          </TableCell>

                          {/* Annual Premium */}
                          <TableCell className="p-4 text-right font-normal text-slate-900 text-body font-mono">
                            {currencySymbol}{totalPrem.toLocaleString()}
                          </TableCell>

                          {/* Premium Paid */}
                          <TableCell className="p-4 text-right">
                            <span className={`font-mono font-normal text-body ${isPaid ? 'text-emerald-600' : isPartial ? 'text-amber-600' : 'text-slate-400'}`}>
                              {currencySymbol}{paidVal.toLocaleString()}
                            </span>
                            <div className="w-16 ml-auto mt-1 bg-slate-100 h-1 rounded-full overflow-hidden">
                              <div
                                className={`h-full rounded-full ${isPaid ? 'bg-emerald-500' : isPartial ? 'bg-amber-500' : 'bg-transparent'}`}
                                style={{ width: `${collectionPercentage}%` }}
                              />
                            </div>
                          </TableCell>

                          {/* Balance Due */}
                          <TableCell className="p-4 text-right font-normal text-body font-mono">
                            <span className={balVal > 0 ? 'text-rose-500' : 'text-slate-300'}>
                              {currencySymbol}{balVal.toLocaleString()}
                            </span>
                          </TableCell>

                          {/* Status Badge */}
                          <TableCell className="p-4 text-center">
                            <span
                              className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-micro font-normal uppercase tracking-wider ${
                                isPaid
                                  ? 'bg-emerald-50 text-emerald-700 border border-emerald-100/80'
                                  : isPartial
                                  ? 'bg-amber-50 text-amber-700 border border-amber-100/80'
                                  : 'bg-rose-50 text-rose-700 border border-rose-100/80'
                              }`}
                            >
                              <span className={`w-1 h-1 rounded-full ${isPaid ? 'bg-emerald-500' : isPartial ? 'bg-amber-500' : 'bg-rose-500'}`} />
                              {pol.paymentStatus}
                            </span>
                          </TableCell>

                          {/* Actions */}
                          <TableCell className="p-4 pr-6 text-right">
                            <div className="relative flex items-center justify-end">
                              <button type="button" aria-label={`Actions for policy ${pol.policyNumber}`} aria-haspopup="menu" aria-expanded={openReceivableActionsId === pol.id} onClick={() => setOpenReceivableActionsId((id) => id === pol.id ? null : pol.id)} className="rounded-lg p-2 text-slate-500 transition hover:bg-slate-100 hover:text-slate-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-700/30">
                                <MoreVertical className="h-5 w-5" />
                              </button>
                              {openReceivableActionsId === pol.id && (
                                <div role="menu" className="absolute right-0 top-full z-30 mt-1 min-w-44 rounded-xl border border-slate-200 bg-white p-1.5 text-left shadow-xl">
                                  {!isPaid && <button type="button" role="menuitem" onClick={() => { setOpenReceivableActionsId(null); handleOpenPaymentModal(pol); }} className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium text-slate-700 transition hover:bg-teal-50 hover:text-teal-800"><CreditCard className="h-4 w-4" />Make Payment</button>}
                                  <button type="button" role="menuitem" onClick={() => { setOpenReceivableActionsId(null); setSelectedReceipt(pol); }} className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium text-slate-700 transition hover:bg-slate-50"><Receipt className="h-4 w-4" />View Receipt</button>
                                </div>
                              )}
                            </div>
                          </TableCell>
                        </TableRow>
                      );
                    })
                  )}
                </TableBody>
              </Table>
            </div>
          </div>
        </div>
      )}

      {/* Transactions History Tab */}
      {activeSubTab === 'transactions' && (
        <div className="space-y-6">
          <div className="bg-white rounded-3xl border border-black/[0.05] shadow-sm overflow-hidden">
            <div className="p-6 border-b border-black/[0.04] bg-black/[0.01] flex items-center justify-between">
              <div>
                <h3 className="font-normal text-apple-dark text-sm">Broker Premium Collections Record</h3>
                <p className="text-helper text-black/40 font-medium mt-0.5">Persistent audit log of payments collected and stored securely.</p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  onClick={() => {
                    const dataStr = "data:text/json;charset=utf-8," + encodeURIComponent(JSON.stringify(transactions, null, 2));
                    const downloadAnchor = document.createElement('a');
                    downloadAnchor.setAttribute("href",     dataStr);
                    downloadAnchor.setAttribute("download", "Premium_Transactions.json");
                    document.body.appendChild(downloadAnchor);
                    downloadAnchor.click();
                    downloadAnchor.remove();
                  }}
                  className="px-3 py-1.5 bg-white border border-black/[0.08] hover:bg-black/[0.02] text-black/60 rounded-xl font-normal text-xs transition-colors flex items-center gap-1.5 cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" /> Export Log
                </button>
              </div>
            </div>
            
            <div className="overflow-x-auto">
              <Table className="w-full text-left border-collapse">
                <TableHead>
                  <TableRow className="border-b border-black/[0.04] bg-black/[0.01]">
                    <TableHeader className="p-4 text-helper font-normal text-black/40 uppercase tracking-widest pl-6">Transaction ID</TableHeader>
                    <TableHeader className="p-4 text-helper font-normal text-black/40 uppercase tracking-widest">Receipt Date</TableHeader>
                    <TableHeader className="p-4 text-helper font-normal text-black/40 uppercase tracking-widest">Client Account</TableHeader>
                    <TableHeader className="p-4 text-helper font-normal text-black/40 uppercase tracking-widest">Policy Association</TableHeader>
                    <TableHeader className="p-4 text-helper font-normal text-black/40 uppercase tracking-widest">Payment Method</TableHeader>
                    <TableHeader className="p-4 text-helper font-normal text-black/40 uppercase tracking-widest">Reference Code</TableHeader>
                    <TableHeader className="p-4 text-helper font-normal text-black/40 uppercase tracking-widest text-right pr-6">Amount Collected</TableHeader>
                  </TableRow>
                </TableHead>
                <TableBody className="divide-y divide-black/[0.03]">
                  {filteredTransactions.length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={7} className="p-12 text-center">
                        <Calendar className="w-8 h-8 text-black/20 mx-auto mb-2" />
                        <p className="font-normal text-apple-dark text-sm">No transactions match the selected filters</p>
                        <p className="text-xs text-black/40 mt-1">Try adjusting your search terms or date range filter.</p>
                      </TableCell>
                    </TableRow>
                  ) : (
                    filteredTransactions.map((txn) => {
                    const currencySymbol = 'GH₵';
                    return (
                      <TableRow key={txn.id} className="hover:bg-black/[0.01] transition-colors text-body">
                        <TableCell className="p-4 pl-6 font-normal text-apple-teal">{txn.id}</TableCell>
                        <TableCell className="p-4 font-normal text-black/60">
                          <span className="flex items-center gap-1.5">
                            <Calendar className="w-3.5 h-3.5 text-black/30" /> {txn.date}
                          </span>
                        </TableCell>
                        <TableCell className="p-4 font-normal text-apple-dark">{txn.clientName}</TableCell>
                        <TableCell className="p-4 text-black/40 font-normal uppercase">{txn.policyNumber}</TableCell>
                        <TableCell className="p-4">
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 bg-black/[0.04] rounded-lg text-xs font-normal text-black/60">
                            <CreditCard className="w-3 h-3 text-black/35" /> {txn.method}
                          </span>
                        </TableCell>
                        <TableCell className="p-4 font-mono font-normal text-black/50">{txn.reference}</TableCell>
                        <TableCell className="p-4 text-right font-normal text-emerald-600 pr-6">
                          +{currencySymbol}{txn.amount.toLocaleString()}
                        </TableCell>
                      </TableRow>
                    );
                  }))}
                </TableBody>
              </Table>
            </div>
          </div>
        </div>
      )}

      {/* Financial Analytics Tab */}
      {activeSubTab === 'analytics' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Withholding Tax & Commission Breakdown */}
          <div className="bg-white p-6 rounded-3xl border border-black/[0.05] shadow-sm lg:col-span-2 space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <h3 className="font-normal text-apple-dark text-sm">Withholding Tax (WHT) & Net Commission Analytics</h3>
                <p className="text-helper text-black/40 font-normal mt-0.5">Calculated based on active withholding tax rate configured in Settings.</p>
              </div>
              <div className="bg-amber-500/10 text-amber-600 px-3 py-1.5 rounded-full text-xs font-normal self-start sm:self-auto flex items-center gap-1.5">
                <Percent className="w-3.5 h-3.5" />
                <span>Active WHT Rate: {whtPct}%</span>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <InteractiveCard
                className="p-4 bg-slate-50 rounded-2xl border border-slate-100/70 flex flex-col justify-between"
                label="Open brokerage commission details"
                onClick={() => openBrokerage()}
              >
                <span className="text-micro font-normal text-slate-400 uppercase tracking-widest">Total Gross Commission</span>
                <div className="mt-3">
                  <div className="text-xl font-normal text-slate-900">
                    {formatAccounting(stats.totalCommissionsEarned, 'GH₵')}
                  </div>
                  <p className="text-micro text-slate-400 mt-1">Expected gross earnings</p>
                </div>
              </InteractiveCard>

              <InteractiveCard
                className="p-4 bg-amber-50/50 rounded-2xl border border-amber-100 flex flex-col justify-between"
                label="Open brokerage details for settled premiums"
                onClick={() => openBrokerage('fully')}
              >
                <span className="text-micro font-normal text-amber-700 uppercase tracking-widest">WHT Cleared / Realized</span>
                <div className="mt-3">
                  <div className="text-xl font-normal text-amber-800">
                    {formatAccounting(totalWhtEarned, 'GH₵')}
                  </div>
                  <p className="text-micro text-amber-600 mt-1">Tax on settled premium commissions</p>
                </div>
              </InteractiveCard>

              <InteractiveCard
                className="p-4 bg-emerald-50 rounded-2xl border border-emerald-100 flex flex-col justify-between"
                label="Open brokerage details for net realized commission"
                onClick={() => openBrokerage('fully')}
              >
                <span className="text-micro font-normal text-emerald-700 uppercase tracking-widest">Net Realized Commission</span>
                <div className="mt-3">
                  <div className="text-xl font-normal text-emerald-800">
                    {formatAccounting(totalNetCommissionsEarned, 'GH₵')}
                  </div>
                  <p className="text-micro text-emerald-600 mt-1">Net earnings on cleared premiums</p>
                </div>
              </InteractiveCard>

              <InteractiveCard
                className="p-4 bg-rose-50 rounded-2xl border border-rose-100 flex flex-col justify-between"
                label="Open the ledger filtered to outstanding receivables"
                onClick={() => openLedger('Outstanding')}
              >
                <span className="text-micro font-normal text-rose-700 uppercase tracking-widest">WHT Pending (Owed)</span>
                <div className="mt-3">
                  <div className="text-xl font-normal text-rose-800">
                    {formatAccounting(totalWhtOutstanding, 'GH₵')}
                  </div>
                  <p className="text-micro text-rose-600 mt-1">Tax on outstanding premiums</p>
                </div>
              </InteractiveCard>
            </div>
          </div>

          {/* Chart 1: Insurer Receivables Summary */}
          <div className="bg-white p-6 rounded-3xl border border-black/[0.05] shadow-sm space-y-4">
            <div>
              <h3 className="font-normal text-apple-dark text-sm">Insurer Settlement Analysis</h3>
              <p className="text-helper text-black/40 font-normal mt-0.5">Gross premiums collected vs outstanding balance due by insurer</p>
            </div>
            
            <div className="h-72">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={chartDataByInsurer}
                  margin={{ top: 20, right: 30, left: 10, bottom: 5 }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
                  <XAxis dataKey="name" stroke="#94a3b8" tick={{ fontSize: 'var(--type-chart-axis-size)', fontFamily: 'inherit' }} />
                  <YAxis stroke="#94a3b8" tick={{ fontSize: 'var(--type-chart-axis-size)', fontFamily: 'inherit' }} />
                  <RechartsTooltip />
                  <Bar dataKey="paid" name="Collected Premium" fill="#10b981" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="outstanding" name="Outstanding Premium" fill="#f59e0b" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* Chart 2: Collections Distribution by Status */}
          <div className="bg-white p-6 rounded-3xl border border-black/[0.05] shadow-sm space-y-4">
            <div>
              <h3 className="font-normal text-apple-dark text-sm">Accounts Receivable Distribution</h3>
              <p className="text-helper text-black/40 font-normal mt-0.5">Percentage breakdown of total policies by payment settlement status</p>
            </div>

            <div className="flex flex-col md:flex-row items-center justify-center gap-6">
              <div className="h-64 w-64">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={chartDataStatusSummary}
                      cx="50%"
                      cy="50%"
                      innerRadius={60}
                      outerRadius={80}
                      paddingAngle={5}
                      dataKey="value"
                    >
                      {chartDataStatusSummary.map((entry, index) => (
                        <Cell key={`cell-${index}`} fill={entry.color} />
                      ))}
                    </Pie>
                    <RechartsTooltip />
                  </PieChart>
                </ResponsiveContainer>
              </div>

              <div className="space-y-3">
                {chartDataStatusSummary.map((item, index) => (
                  <div key={index} className="flex items-center gap-3">
                    <span className="w-3 h-3 rounded-full" style={{ backgroundColor: item.color }} />
                    <div>
                      <div className="text-support font-normal text-apple-dark">{item.name}</div>
                      <div className="text-helper text-black/40 font-normal">{item.value} Policies</div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Aging Accounts Receivable List */}
          <div className="bg-white p-6 rounded-3xl border border-black/[0.05] shadow-sm lg:col-span-2 space-y-4">
            <div>
              <h3 className="font-normal text-apple-dark text-sm">Aging Accounts Receivable Ledger</h3>
              <p className="text-helper text-black/40 font-normal mt-0.5">Invoices categorized by payment overdue brackets to prioritize follow-ups</p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
              <div className="p-4 bg-emerald-50 rounded-2xl border border-emerald-100">
                <div className="text-micro font-normal text-emerald-700 uppercase tracking-widest">Settled / Paid</div>
                <div className="mt-2 text-xl font-normal text-emerald-800">
                  {policies.filter(p => p.paymentStatus === 'Paid').length} Invoice(s)
                </div>
                <div className="text-micro text-emerald-600 font-normal mt-1">Excellent liquidity rate</div>
              </div>

              <div className="p-4 bg-blue-50 rounded-2xl border border-blue-100">
                <div className="text-micro font-normal text-blue-700 uppercase tracking-widest">Current (1 - 30 Days)</div>
                <div className="mt-2 text-xl font-normal text-blue-800">
                  {policies.filter(p => p.paymentStatus === 'Part Payment').length} Invoice(s)
                </div>
                <div className="text-micro text-blue-600 font-normal mt-1">Due soon or partially paid</div>
              </div>

              <div className="p-4 bg-amber-50 rounded-2xl border border-amber-100">
                <div className="text-micro font-normal text-amber-700 uppercase tracking-widest">Overdue (31 - 60 Days)</div>
                <div className="mt-2 text-xl font-normal text-amber-800">
                  {policies.filter(p => p.paymentStatus === 'Outstanding' && p.autoRenewal).length} Invoice(s)
                </div>
                <div className="text-micro text-amber-600 font-normal mt-1">Send automatic reminder alerts</div>
              </div>

              <div className="p-4 bg-rose-50 rounded-2xl border border-rose-100">
                <div className="text-micro font-normal text-rose-700 uppercase tracking-widest">Critical (61+ Days)</div>
                <div className="mt-2 text-xl font-normal text-rose-800">
                  {policies.filter(p => p.paymentStatus === 'Outstanding' && !p.autoRenewal).length} Invoice(s)
                </div>
                <div className="text-micro text-rose-600 font-normal mt-1">Immediate intervention required</div>
              </div>
            </div>
          </div>
        </div>
      )}

      {activeSubTab === 'brokerage' && renderBrokerageManagement()}

      {editingPolicyBrokerage && (
        <AnimatePresence>
          <motion.div initial={{ opacity: 0, y: 14, scale: 0.99 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: 14, scale: 0.99 }} transition={{ duration: 0.4, ease: [0.22, 1, 0.36, 1] }} className="fixed inset-0 z-50 bg-slate-950/40 backdrop-blur-sm flex items-center justify-center p-4 animate-in fade-in duration-200">
          <div className="bg-white rounded-xl w-full max-w-sm p-6 space-y-4 shadow-xl border border-slate-100 animate-in zoom-in-95 duration-200 relative overflow-hidden">
            <div className="absolute top-0 left-0 right-0 h-1 bg-slate-800" />

            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div className="flex items-center gap-2 text-slate-800">
                <div className="w-8 h-8 rounded-lg bg-slate-100 text-slate-700 flex items-center justify-center font-normal">
                  <Percent className="w-4 h-4" />
                </div>
                <h3 className="font-normal text-sm text-slate-900 tracking-tight">Adjust Commission Rate</h3>
              </div>
              <button
                type="button"
                onClick={() => setEditingPolicyBrokerage(null)}
                className="w-7 h-7 rounded-full bg-slate-100 hover:bg-slate-200 flex items-center justify-center transition-all text-slate-500 hover:text-slate-900 cursor-pointer border-0"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>

            <div className="p-3 bg-slate-50 border border-slate-100 rounded-lg text-xs space-y-1 text-slate-500 font-medium">
              <div>Client: <strong className="text-slate-900 font-normal">{editingPolicyBrokerage.clientName}</strong></div>
              <div>Policy No: <strong className="text-slate-900 font-mono font-normal">{editingPolicyBrokerage.policyNumber}</strong></div>
              <div>Risk: <strong className="text-slate-900 font-normal">{editingPolicyBrokerage.riskType}</strong></div>
              <div>Premium: <strong className="text-slate-900 font-normal font-mono">{formatAccounting(editingPolicyBrokerage.annualPremium, 'GH₵')}</strong></div>
            </div>

            <form onSubmit={handleSaveBrokeragePercent} className="space-y-4 text-left">
              <div>
                <label className="block text-slate-500 font-normal mb-1 text-micro uppercase tracking-wider">Brokerage Fee Percentage (%)</label>
                <div className="relative">
                  <input
                    type="number"
                    min="0"
                    max="100"
                    required
                    value={customBrokeragePercent}
                    onChange={(e) => setCustomBrokeragePercent(Number(e.target.value))}
                    className="w-full bg-slate-50 border border-slate-200 rounded-lg pl-3 pr-8 py-2 text-xs text-slate-900 font-mono font-normal focus:outline-none focus:border-slate-800 focus:bg-white transition-all"
                  />
                  <span className="absolute right-3 top-2.5 text-xs text-slate-400 font-normal">%</span>
                </div>
              </div>

              <div className="pt-1 flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setEditingPolicyBrokerage(null)}
                  className="flex-1 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg font-normal text-xs transition-colors cursor-pointer border-0"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="flex-1 py-2 bg-slate-900 hover:bg-slate-800 text-white rounded-lg font-normal text-xs transition-all cursor-pointer border-0"
                >
                  Save Changes
                </button>
              </div>
            </form>
          </div>
        </motion.div>
        </AnimatePresence>
      )}

      {/* Record Payment Modal */}
      {isPaymentModalOpen && selectedPolicyForPayment && (
        <AnimatePresence>
          <motion.div initial={{ opacity: 0, y: 14, scale: 0.99 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: 14, scale: 0.99 }} transition={{ duration: 0.4, ease: [0.22, 1, 0.36, 1] }} className="fixed inset-0 z-50 bg-slate-950/40 backdrop-blur-sm flex items-center justify-center p-4 animate-in fade-in duration-200">
          <div className="bg-white rounded-xl w-full max-w-lg max-h-[90dvh] p-5 sm:p-6 flex flex-col shadow-xl border border-slate-100 animate-in zoom-in-95 duration-200 relative overflow-hidden text-left">
            <div className="absolute top-0 left-0 right-0 h-1 bg-slate-850" />

            <div className="flex items-center justify-between border-b border-slate-100 pb-3 shrink-0 mb-4">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-lg bg-emerald-50 text-emerald-600 flex items-center justify-center font-normal">
                  <Coins className="w-4.5 h-4.5" />
                </div>
                <div>
                  <h3 className="font-normal text-sm text-slate-900 tracking-tight">Record Premium Collection</h3>
                  <p className="text-micro text-slate-400 font-medium">Policyholder payment receipt</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setIsPaymentModalOpen(false)}
                className="w-7 h-7 rounded-full bg-slate-100 hover:bg-slate-200 flex items-center justify-center transition-all text-slate-500 hover:text-slate-900 cursor-pointer border-0"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>

            <form onSubmit={handleRecordPaymentSubmit} className="flex flex-1 flex-col min-h-0 overflow-hidden">
              <div className="flex-1 overflow-y-auto space-y-4 pr-1 pb-3 text-xs">
                <div className="bg-slate-50 border border-slate-100 p-3 rounded-lg space-y-1.5">
                  <div className="text-micro text-slate-400 font-normal uppercase tracking-wider">Account Details</div>
                  <div className="text-slate-700 font-medium">
                    Client: <span className="font-normal text-slate-900">{selectedPolicyForPayment.clientName}</span>
                  </div>
                  <div className="text-slate-700 font-medium">
                    Policy No: <span className="font-normal font-mono text-slate-900">{selectedPolicyForPayment.policyNumber}</span>
                  </div>
                  <div className="text-slate-700 font-medium">
                    Risk Type: <span className="font-normal text-slate-900">{selectedPolicyForPayment.riskType}</span>
                  </div>
                  <div className="text-slate-700 font-medium">
                    Total Premium: <span className="font-normal text-slate-900 font-mono">{formatAccounting(selectedPolicyForPayment.annualPremium, 'GH₵')}</span>
                  </div>
                </div>

                {/* Amount */}
                <div className="space-y-1">
                  <label className="block text-micro font-normal text-slate-500 uppercase tracking-wider">Collection Amount (GH₵) *</label>
                  <div className="relative">
                    <span className="absolute left-3 top-2.5 text-xs font-normal text-slate-400">
                      GH₵
                    </span>
                    <input
                      type="number"
                      value={paymentAmount}
                      onChange={(e) => setPaymentAmount(e.target.value)}
                      placeholder="Enter amount collected"
                      required
                      step="any"
                      className="w-full pl-14 pr-4 py-2 bg-slate-50 border border-slate-200 rounded-lg text-xs font-mono font-normal focus:outline-none focus:border-slate-800 focus:bg-white transition-all text-slate-950"
                    />
                  </div>
                  {Number(paymentAmount) > getOutstandingPremium(selectedPolicyForPayment) && (
                    <p role="alert" className="text-xs font-medium text-rose-600">
                      Amount exceeds the remaining premium balance by {formatAccounting(Number(paymentAmount) - getOutstandingPremium(selectedPolicyForPayment), 'GH₵')}.
                    </p>
                  )}
                </div>

                {/* Method & Date Row */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="space-y-1">
                    <Combobox
                      label="Method *"
                      options={[
                        { value: 'Bank Transfer', label: 'Bank Transfer' },
                        { value: 'Credit Card', label: 'Credit Card' },
                        { value: 'Cheque', label: 'Cheque' },
                        { value: 'Mobile Money', label: 'Mobile Money' },
                        { value: 'Cash Depot', label: 'Cash Depot' }
                      ]}
                      value={paymentMethod}
                      onChange={(val) => setPaymentMethod(val)}
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="block text-micro font-normal text-slate-500 uppercase tracking-wider">Value Date *</label>
                    <input
                      type="date"
                      value={paymentDate}
                      onChange={(e) => setPaymentDate(e.target.value)}
                      required
                      className="w-full px-2.5 py-2 bg-slate-50 border border-slate-200 rounded-lg text-xs font-normal focus:outline-none focus:border-slate-800 focus:bg-white transition-all text-slate-800 font-mono"
                    />
                  </div>
                </div>

                {/* Reference */}
                <div className="space-y-1">
                  <label className="block text-micro font-normal text-slate-500 uppercase tracking-wider">Transaction Ref Code *</label>
                  <input
                    type="text"
                    value={paymentReference}
                    onChange={(e) => setPaymentReference(e.target.value)}
                    placeholder="e.g. wire-88424, receipt-99"
                    required
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-xs font-normal focus:outline-none focus:border-slate-800 focus:bg-white transition-all text-slate-800 font-mono"
                  />
                </div>

                {/* Notes */}
                <div className="space-y-1">
                  <label className="block text-micro font-normal text-slate-500 uppercase tracking-wider">Memo / Narrative Notes</label>
                  <textarea
                    value={paymentNotes}
                    onChange={(e) => setPaymentNotes(e.target.value)}
                    placeholder="Optional billing remarks..."
                    rows={2}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-xs font-medium focus:outline-none focus:border-slate-800 focus:bg-white transition-all text-slate-800 min-h-[50px] resize-y"
                  />
                </div>
              </div>

              {/* Buttons */}
              <div className="pt-3 border-t border-slate-100 flex items-center justify-end gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => setIsPaymentModalOpen(false)}
                  className="px-4 py-2 text-xs font-normal text-slate-500 hover:text-slate-800 transition-colors bg-transparent border-0 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 bg-teal-700 hover:bg-teal-700 text-white text-xs font-normal rounded-lg transition-all flex items-center gap-1.5 cursor-pointer border-0"
                >
                  <Plus className="w-3.5 h-3.5" /> Submit Receipt
                </button>
              </div>
            </form>
          </div>
        </motion.div>
      </AnimatePresence>
      )}

      {/* Record Received Brokerage Modal */}
      {isBrokerageModalOpen && selectedPolicyForBrokerage && (
        <AnimatePresence>
          <motion.div initial={{ opacity: 0, y: 14, scale: 0.99 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: 14, scale: 0.99 }} transition={{ duration: 0.4, ease: [0.22, 1, 0.36, 1] }} className="fixed inset-0 z-50 bg-slate-950/40 backdrop-blur-sm flex items-center justify-center p-4 animate-in fade-in duration-200">
          <div className="bg-white rounded-xl w-full max-w-md max-h-[82vh] p-6 flex flex-col shadow-xl border border-slate-100 animate-in zoom-in-95 duration-200 text-left relative overflow-hidden">
            <div className="absolute top-0 left-0 right-0 h-1 bg-slate-800" />

            <button
              type="button"
              onClick={() => setIsBrokerageModalOpen(false)}
              className="absolute top-4 right-4 w-7 h-7 rounded-full bg-slate-100 hover:bg-slate-200 flex items-center justify-center transition-all text-slate-500 hover:text-slate-900 cursor-pointer border-0 z-10"
            >
              <X className="w-4 h-4" />
            </button>

            <div className="space-y-0.5 shrink-0 mb-4 pr-10">
              <span className="text-slate-500 font-normal text-micro tracking-wider uppercase">Reconcile Commission</span>
              <h3 className="font-normal text-slate-900 text-sm tracking-tight">Record Received Brokerage</h3>
              <p className="text-helper text-slate-400 font-medium">Enter the exact brokerage amount received from the insurer.</p>
            </div>

            <form onSubmit={handleRecordBrokerageSubmit} className="flex-1 flex flex-col min-h-0 text-xs">
              <div className="flex-1 overflow-y-auto space-y-4 pr-1 pb-3">
                {/* Policy Quick Details */}
                <div className="p-3.5 bg-slate-50 border border-slate-100 rounded-lg space-y-2 text-xs text-slate-700">
                  <div className="flex justify-between items-center">
                    <span className="text-slate-400 font-medium">Insurer / Company:</span>
                    <span className="font-normal flex items-center gap-1.5 bg-white border border-slate-200/50 px-2 py-0.5 rounded shadow-none">
                      <Building className="w-3 h-3 text-slate-500" /> {selectedPolicyForBrokerage.insuranceCompany}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-400 font-medium">Client Association:</span>
                    <span className="font-normal text-slate-900 text-right max-w-[200px] truncate">{selectedPolicyForBrokerage.clientName}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-400 font-medium">Policy Number:</span>
                    <span className="font-mono font-normal text-slate-900 uppercase">{selectedPolicyForBrokerage.policyNumber}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-400 font-medium">Premium Collected:</span>
                    <span className="font-normal text-slate-900 font-mono">{formatAccounting(brokeragePremPaid, currSymbol)} <span className="text-micro font-normal text-slate-400">({selectedPolicyForBrokerage.paymentStatus})</span></span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-400 font-medium">Commission Rate:</span>
                    <span className="font-mono font-normal bg-slate-100 text-slate-700 px-1.5 py-0.5 rounded text-micro">{(brokerageRate * 100).toFixed(0)}%</span>
                  </div>
                  <div className="flex justify-between border-t border-slate-100 pt-2 font-normal text-slate-900">
                    <span className="text-slate-500">Expected Brokerage Fee:</span>
                    <span className="text-emerald-600 font-mono">{formatAccounting(brokerageExpectedFee, currSymbol)}</span>
                  </div>
                </div>

                {/* Received Amount */}
                <div className="space-y-1">
                  <label className="block text-micro font-normal text-slate-500 uppercase tracking-wider">Received Brokerage Amount ({currSymbol}) *</label>
                  <div className="relative">
                    <span className="absolute left-3 top-2.5 text-xs font-normal text-slate-400">{currSymbol}</span>
                    <input
                      type="number"
                      step="0.01"
                      value={receivedBrokerageAmount}
                      onChange={(e) => setReceivedBrokerageAmount(e.target.value)}
                      required
                      placeholder="0.00"
                      className="w-full pl-6 pr-4 py-2 bg-slate-50 border border-slate-200 rounded-lg text-xs font-mono font-normal focus:outline-none focus:border-slate-800 focus:bg-white transition-all text-slate-900"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  {/* Method */}
                  <div className="space-y-1">
                    <Combobox
                      label="Settlement Method *"
                      options={[
                        { value: 'Bank Transfer', label: 'Bank Transfer' },
                        { value: 'Credit Card', label: 'Credit Card' },
                        { value: 'Cheque', label: 'Cheque' },
                        { value: 'Mobile Money', label: 'Mobile Money' },
                        { value: 'Cash Depot', label: 'Cash Depot' }
                      ]}
                      value={brokeragePaymentMethod}
                      onChange={(val) => setBrokeragePaymentMethod(val)}
                    />
                  </div>

                  {/* Value Date */}
                  <div className="space-y-1">
                    <label className="block text-micro font-normal text-slate-500 uppercase tracking-wider">Value Date *</label>
                    <input
                      type="date"
                      value={brokeragePaymentDate}
                      onChange={(e) => setBrokeragePaymentDate(e.target.value)}
                      required
                      className="w-full px-2 py-2 bg-slate-50 border border-slate-200 rounded-lg text-xs font-normal focus:outline-none focus:border-slate-800 focus:bg-white transition-all text-slate-800 font-mono"
                    />
                  </div>
                </div>

                {/* Reference */}
                <div className="space-y-1">
                  <label className="block text-micro font-normal text-slate-500 uppercase tracking-wider">Transaction Ref Code *</label>
                  <input
                    type="text"
                    value={brokeragePaymentReference}
                    onChange={(e) => setBrokeragePaymentReference(e.target.value)}
                    placeholder="e.g. brk-wire-10294"
                    required
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-xs font-normal focus:outline-none focus:border-slate-800 focus:bg-white transition-all text-slate-800 font-mono"
                  />
                </div>

                {/* Notes */}
                <div className="space-y-1">
                  <label className="block text-micro font-normal text-slate-500 uppercase tracking-wider">Memo / Narrative Notes</label>
                  <textarea
                    value={brokeragePaymentNotes}
                    onChange={(e) => setBrokeragePaymentNotes(e.target.value)}
                    placeholder="e.g. Brokerage commission received."
                    rows={2}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-xs font-medium focus:outline-none focus:border-slate-800 focus:bg-white transition-all text-slate-800 min-h-[50px] resize-y"
                  />
                </div>
              </div>

              {/* Buttons */}
              <div className="pt-3 border-t border-slate-100 flex items-center justify-end gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => setIsBrokerageModalOpen(false)}
                  className="px-4 py-2 text-xs font-normal text-slate-500 hover:text-slate-800 transition-colors bg-transparent border-0 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 bg-slate-900 hover:bg-slate-800 text-white text-xs font-normal rounded-lg transition-all flex items-center gap-1.5 cursor-pointer border-0"
                >
                  <Plus className="w-3.5 h-3.5" /> Submit Settlement
                </button>
              </div>
            </form>
          </div>
          </motion.div>
        </AnimatePresence>
      )}

      {/* View/Print Receipt Detail Modal */}
      {<AnimatePresence>{selectedReceipt && (
        <motion.div initial={{ opacity: 0, y: 14, scale: 0.99 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: 14, scale: 0.99 }} transition={{ duration: 0.4, ease: [0.22, 1, 0.36, 1] }} className="fixed inset-0 z-50 bg-slate-950/40 backdrop-blur-sm flex items-center justify-center p-4 animate-in fade-in duration-200">
          <div className="bg-white rounded-xl w-full max-w-sm max-h-[82vh] p-6 flex flex-col shadow-xl border border-slate-100 animate-in zoom-in-95 duration-200 text-left relative overflow-hidden">
            <div className="absolute top-0 left-0 right-0 h-1 bg-slate-800" />

            <button
              type="button"
              onClick={() => setSelectedReceipt(null)}
              className="absolute top-4 right-4 w-7 h-7 rounded-full bg-slate-100 hover:bg-slate-200 flex items-center justify-center transition-all text-slate-500 hover:text-slate-900 cursor-pointer border-0 z-10"
            >
              <X className="w-4 h-4" />
            </button>

            <div className="flex-1 overflow-y-auto pr-1 space-y-5 pb-2">
              {/* Receipt Watermark Icon */}
              <div className="flex flex-col items-center justify-center text-center space-y-1.5 pb-3 border-b border-slate-100">
                <div className="w-10 h-10 bg-slate-50 text-slate-600 rounded-xl flex items-center justify-center border border-slate-100">
                  <Receipt className="w-5 h-5" />
                </div>
                <h3 className="font-normal text-slate-900 text-sm tracking-tight">Premium Receipt</h3>
                <p className="text-micro text-slate-400 font-normal">InsurePhelo Accounting Ledger</p>
              </div>

              {/* Receipt Parameters */}
              <div className="space-y-2.5 text-xs text-slate-700">
                <div className="flex justify-between">
                  <span className="text-slate-400 font-medium">Receipt Number:</span>
                  <span className="font-mono font-normal text-slate-900">REC-2026-{selectedReceipt?.policyNumber?.split('-').pop()}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-400 font-medium">Value Date:</span>
                  <span className="font-normal font-mono text-slate-900">{new Date().toISOString().split('T')[0]}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-400 font-medium">Client Name:</span>
                  <span className="font-normal text-slate-900 text-right max-w-[180px] truncate">{selectedReceipt?.clientName}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-400 font-medium">Insurer:</span>
                  <span className="font-normal text-slate-900">{selectedReceipt?.insuranceCompany}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-400 font-medium">Policy Association:</span>
                  <span className="font-normal uppercase font-mono text-slate-900">{selectedReceipt?.policyNumber}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-400 font-medium">Risk Class Type:</span>
                  <span className="font-normal text-slate-900">{selectedReceipt?.riskType}</span>
                </div>
                
                <div className="pt-3 border-t border-dashed border-slate-200 space-y-1.5">
                  <div className="flex justify-between font-medium text-slate-500">
                    <span>Gross Policy Premium:</span>
                    <span className="font-mono">{formatAccounting(selectedReceipt?.annualPremium ?? 0, 'GH₵')}</span>
                  </div>
                  <div className="flex justify-between font-normal text-emerald-600">
                    <span>Total Settled to Date:</span>
                    <span className="font-mono">
                      {formatAccounting(getCollectedPremium(selectedReceipt!), 'GH₵')}
                    </span>
                  </div>
                  <div className="flex justify-between font-normal text-rose-500">
                    <span>Balance Due:</span>
                    <span className="font-mono">
                      {formatAccounting(getOutstandingPremium(selectedReceipt!), 'GH₵')}
                    </span>
                  </div>
                </div>
              </div>
            </div>

            {/* Print/Dismiss Buttons */}
            <div className="pt-3 border-t border-slate-100 flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => window.print()}
                className="flex-1 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg font-normal text-xs transition-colors flex items-center justify-center gap-1.5 cursor-pointer border-0"
              >
                <Download className="w-3.5 h-3.5" /> Print Copy
              </button>
              <button
                type="button"
                onClick={() => setSelectedReceipt(null)}
                className="flex-1 py-2 bg-slate-900 hover:bg-slate-800 text-white rounded-lg font-normal text-xs transition-all text-center cursor-pointer border-0"
              >
                Close Receipt
              </button>
            </div>
          </div>
        </motion.div>
      )}</AnimatePresence>}
    </div>
  );
};
