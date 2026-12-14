/** @jsxRuntime classic */
import React, { useState, useMemo } from 'react';
import { motion, type Variants } from 'motion/react';
import { Client, Policy, Claim, RiskTypeSetting, UserAccount } from '../types';
import { formatAccounting } from '../utils/formatUtils';
import { getCollectedPremium, getOutstandingPremium } from '../utils/policyFinancials';
import { 
  Users, 
  Shield, 
  ArrowUpRight, 
  ArrowDownRight, 
  PieChart as PieChartIcon,
  ShieldAlert,
  TrendingUp,
  RotateCcw,
  Calendar,
  Filter,
  UserPlus,
  AlertTriangle,
  CreditCard,
  ChevronRight,
  PlusCircle,
  Percent,
  Sparkles,
  Building2,
  FileText,
  Award
} from 'lucide-react';
import { 
  PieChart, 
  Pie, 
  Cell, 
  Tooltip as RechartsTooltip, 
  ResponsiveContainer,
  LineChart,
  Line,
  AreaChart,
  Area,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip
} from 'recharts';

// CSS styling helper for custom animations
const PulseStyle = () => (
  <style>{`
    @keyframes pulse {
      0%, 100% { transform: scale(1); opacity: 1; }
      50% { transform: scale(1.02); opacity: 0.8; }
    }
    .animate-pulse-subtle {
      animation: pulse 2s infinite ease-in-out;
    }
  `}</style>
);

const formatDashboardValue = (value: number | string | undefined | null): string => {
  const num = typeof value === 'string' ? parseFloat(value) : (value ?? 0);
  if (isNaN(num)) return '0.00';
  
  const absNum = Math.abs(num);
  const sign = num < 0 ? '-' : '';
  
  if (absNum >= 1.0e9) {
    return `${sign}${(absNum / 1.0e9).toFixed(2)}B`;
  }
  if (absNum >= 1.0e6) {
    return `${sign}${(absNum / 1.0e6).toFixed(2)}M`;
  }
  if (absNum >= 1.0e3) {
    return `${sign}${(absNum / 1.0e3).toFixed(2)}K`;
  }
  return `${sign}${absNum.toFixed(2)}`;
};

interface DashboardViewProps {
  clients: Client[];
  policies: Policy[];
  claims: Claim[];
  riskTypes?: RiskTypeSetting[];
  onNavigateTab?: (tab: string) => void;
  users?: UserAccount[];
}

export const DashboardView: React.FC<DashboardViewProps> = ({ 
  clients, 
  policies, 
  claims, 
  riskTypes, 
  onNavigateTab, 
  users = [] 
}) => {
  const today = new Date();
  const todayStr = today.toISOString().split('T')[0];
  const currentMonthStr = todayStr.slice(0, 7); // YYYY-MM
  const currentYearStr = todayStr.slice(0, 4); // YYYY

  const totalRevenueGoal = useMemo(() => {
    return users.reduce((sum, u) => sum + (u.targetAmount || 0), 0);
  }, [users]);

  const realizedGrossCommission = useMemo(() => {
    let totalCommissionsEarned = 0;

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

    (policies || []).forEach((p) => {
      totalCommissionsEarned += getCollectedPremium(p) * getPolicyBrokerageRate(p);
    });

    return totalCommissionsEarned;
  }, [policies, riskTypes]);

  // Dashboard Date Filter States
  const [filterType, setFilterType] = useState<'all' | 'day' | 'month' | 'year'>('all');
  const [selectedDate, setSelectedDate] = useState<string>(todayStr);
  const [selectedMonth, setSelectedMonth] = useState<string>(currentMonthStr);
  const [selectedYear, setSelectedYear] = useState<string>(currentYearStr);
  const [brokerageChartMode, setBrokerageChartMode] = useState<'donut' | 'trend'>('donut');
  const [sidebarTab, setSidebarTab] = useState<'claims' | 'renewals'>('claims');

  // Helper to match date against active filter
  const matchesFilter = (dateOrDates?: string | (string | undefined)[]) => {
    if (filterType === 'all') return true;
    const dates = Array.isArray(dateOrDates)
      ? (dateOrDates.filter(Boolean) as string[])
      : dateOrDates
      ? [dateOrDates]
      : [];
    if (dates.length === 0) return true;
    return dates.some((dateStr) => {
      const cleanDate = dateStr.slice(0, 10);
      if (filterType === 'day') {
        return cleanDate === selectedDate;
      }
      if (filterType === 'month') {
        return cleanDate.startsWith(selectedMonth);
      }
      if (filterType === 'year') {
        return cleanDate.startsWith(selectedYear);
      }
      return true;
    });
  };

  // Filtered Datasets
  const filteredPolicies = policies.filter((p) =>
    matchesFilter([p.inceptionDate, p.effectiveDate])
  );
  const filteredClients = clients.filter((c) =>
    matchesFilter([c.createdAt])
  );
  const filteredClaims = claims.filter((c) =>
    matchesFilter([c.filedDate, c.lossDate])
  );

  // Metric Calculations based on Filtered Datasets
  const activeClients = filteredClients.filter(c => c.status === 'Active');
  const activePolicies = filteredPolicies.filter(p => p.status === 'Active');
  
  // Temporarily disabled Marketing prospect metrics.

  // Helper to resolve specific risk type brokerage rate
  const getPolicyBrokerageRate = (policyRiskType: string) => {
    if (!riskTypes) return 0.15;
    const rt = riskTypes.find(r => r.name.toLowerCase().trim() === (policyRiskType || '').toLowerCase().trim());
    if (rt && typeof rt.brokeragePercentage === 'number') {
      return rt.brokeragePercentage / 100;
    }
    return 0.15;
  };
  
  const brokerageEarned = filteredPolicies.reduce((sum, p) => {
    const rate = getPolicyBrokerageRate(p.riskType);
    return sum + getCollectedPremium(p) * rate;
  }, 0);

  const commissionOutstanding = filteredPolicies.reduce((sum, p) => {
    const rate = getPolicyBrokerageRate(p.riskType);
    return sum + getOutstandingPremium(p) * rate;
  }, 0);

  const claimsSubmitted = filteredClaims.length;
  const claimsPaidCount = filteredClaims.filter(c => c.status === 'Paid' || c.status === 'Discharge Voucher').length;
  
  const thirtyDaysFromNow = new Date();
  thirtyDaysFromNow.setDate(thirtyDaysFromNow.getDate() + 30);
  const thirtyDaysStr = thirtyDaysFromNow.toISOString().split('T')[0];
  
  const renewalsDue = filteredPolicies.filter(p => p.expirationDate >= todayStr && p.expirationDate <= thirtyDaysStr).length;

  const upcomingRenewalsList = useMemo(() => {
    return filteredPolicies
      .filter(p => p.expirationDate >= todayStr && p.expirationDate <= thirtyDaysStr)
      .sort((a, b) => a.expirationDate.localeCompare(b.expirationDate))
      .slice(0, 5);
  }, [filteredPolicies, todayStr, thirtyDaysStr]);

  // Chart Data: Risk Distribution
  const riskMap = new Map<string, number>();
  filteredPolicies.forEach(p => {
    riskMap.set(p.riskType, (riskMap.get(p.riskType) || 0) + 1);
  });
  const riskData = Array.from(riskMap.entries()).map(([name, value]) => ({ name, value })).sort((a,b) => b.value - a.value).slice(0, 5);
  const COLORS = ['#6366f1', '#8b5cf6', '#a855f7', '#d946ef', '#ec4899'];

  // Top 5 Clients by GWP
  const clientPremiumMap = new Map<string, {name: string, premium: number, policies: number}>();
  filteredPolicies.forEach(p => {
    const existing = clientPremiumMap.get(p.clientId) || { name: p.clientName, premium: 0, policies: 0 };
    existing.premium += p.annualPremium;
    existing.policies += 1;
    clientPremiumMap.set(p.clientId, existing);
  });
  const topClients = Array.from(clientPremiumMap.values())
    .sort((a,b) => b.premium - a.premium)
    .slice(0, 5);

  const containerVariants = {
    hidden: { opacity: 0 },
    visible: { 
      opacity: 1, 
      transition: { staggerChildren: 0.05 } 
    }
  };

  const itemVariants: Variants = {
    hidden: { y: 15, opacity: 0 },
    visible: { 
      y: 0, 
      opacity: 1,
      transition: { type: 'spring', stiffness: 350, damping: 26 }
    }
  };

  const CompactMetricCard = ({ title, value, icon: Icon, color = "text-apple-dark", bgColor = "bg-black/[0.04]", target }: any) => (
    <motion.button
      type="button"
      variants={itemVariants}
      onClick={() => onNavigateTab?.(target)}
      aria-label={`Open ${title}`}
      className="dashboard-metric-card w-full text-left bg-white p-3.5 rounded-2xl border border-slate-100 shadow-sm hover:shadow-md transition-all duration-300 flex items-center justify-between gap-3 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-apple-blue"
    >
      <div className="min-w-0">
        <h3 className="type-card-title text-black/40 uppercase tracking-widest mb-1 truncate">{title}</h3>
        <div className="type-kpi-primary text-apple-dark truncate">{value}</div>
      </div>
      <div className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 ${bgColor}`}>
        <Icon className={`w-4 h-4 ${color}`} />
      </div>
    </motion.button>
  );

  return (
    <div className="dashboard-type-scale flex flex-col gap-4 p-2 sm:p-4 bg-slate-50 xl:h-[calc(100vh-125px)] min-h-0 xl:overflow-hidden">
      <PulseStyle />

      {/* 1. Header Row (Date Filters Only for Maximum Screen Space) */}
      {/*<div className="flex items-center justify-between gap-3 bg-white py-2 px-4 rounded-xl border border-slate-100/80 shadow-xs shrink-0">
        <div className="flex items-center gap-1.5 text-slate-500 font-semibold text-xs uppercase tracking-wider">
          <Filter className="w-3.5 h-3.5 text-slate-400" />
          
        </div>*/}
        
        {/* Date Filter Controls */}
        <div className="flex items-center gap-2">
          <div className="inline-flex bg-slate-100 p-0.5 rounded-lg text-helper font-medium border border-slate-200">
            {(['all', 'day', 'month', 'year'] as const).map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => setFilterType(t)}
                className={`px-3 py-1 rounded-md transition-all cursor-pointer capitalize ${
                  filterType === t 
                    ? 'bg-white text-slate-900 shadow-xs font-semibold' 
                    : 'text-slate-500 hover:text-slate-900'
                }`}
              >
                {t === 'all' ? 'All Time' : t}
              </button>
            ))}
          </div>

          {filterType === 'day' && (
            <input
              type="date"
              value={selectedDate}
              onChange={(e) => setSelectedDate(e.target.value)}
              className="px-2 py-1 text-helper bg-white border border-slate-200 rounded-lg text-slate-700 outline-none focus:border-apple-blue font-mono"
            />
          )}
          {filterType === 'month' && (
            <input
              type="month"
              value={selectedMonth}
              onChange={(e) => setSelectedMonth(e.target.value)}
              className="px-2 py-1 text-helper bg-white border border-slate-200 rounded-lg text-slate-700 outline-none focus:border-apple-blue font-mono"
            />
          )}
          {filterType === 'year' && (
            <select
              value={selectedYear}
              onChange={(e) => setSelectedYear(e.target.value)}
              className="px-2 py-1 text-helper bg-white border border-slate-200 rounded-lg text-slate-700 outline-none focus:border-apple-blue"
            >
              {['2024', '2025', '2026', '2027', '2028'].map((y) => (
                <option key={y} value={y}>{y}</option>
              ))}
            </select>
          )}
        </div>

      {/* 2. KPI Metrics Strip */}
      <motion.div 
        variants={containerVariants}
        initial="hidden"
        animate="visible"
        className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-3 gap-3 shrink-0"
      >
        <CompactMetricCard title="Active Clients" value={activeClients.length} icon={Users} color="text-sky-600" bgColor="bg-sky-50" target="clients" />
        <CompactMetricCard title="Active Policies" value={activePolicies.length} icon={Shield} color="text-emerald-600" bgColor="bg-emerald-50" target="policies" />
        <CompactMetricCard title="Claims Performance" value={`${claimsPaidCount} / ${claimsSubmitted} Paid`} icon={ShieldAlert} color="text-amber-600" bgColor="bg-amber-50" target="claims" />
        {/* Temporarily disabled Marketing metrics.
        <CompactMetricCard title="Sales Pipeline" value={activeProspectsCount} icon={Users} color="text-violet-600" bgColor="bg-violet-50" />
        <CompactMetricCard title="Pipeline Premium" value={`GH₵${formatDashboardValue(prospectingValue)}`} icon={DollarSign} color="text-indigo-600" bgColor="bg-indigo-50" />
        <CompactMetricCard title="Client Conversion" value={`${prospectingConversionRate}%`} icon={Zap} color="text-emerald-600" bgColor="bg-emerald-50" />
        */}
      </motion.div>

      {/* 3. Main Split Workspace (Left Content: Charts & Goals, Right Content: Actions & Sidebar) */}
      <div className="flex-1 flex flex-col xl:flex-row gap-4 min-h-0 h-full overflow-y-auto xl:overflow-hidden">
        
        {/* Left Column Area (8 Cols wide) */}
        <div className="flex-1 flex flex-col gap-4 min-h-0 h-full">
          
          {/* Top Half (Goal Tracker + Brokerage) */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 min-h-0 xl:h-1/2">
            
            {/* Team Revenue Goal Progress Card */}
            <button type="button" onClick={() => onNavigateTab?.('reports-production')} aria-label="Open production report" className="w-full text-left bg-white p-5 rounded-2xl border border-slate-100 shadow-sm hover:shadow-md transition-shadow duration-300 flex flex-col justify-between min-h-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-700">
              <div>
                <div className="flex items-center justify-between mb-2">
                  <h3 className="type-chart-title text-slate-800 flex items-center gap-1.5">
                    <TrendingUp className="w-4 h-4 text-apple-blue" />
                    Team Revenue Goal Progress
                  </h3>
                  {totalRevenueGoal > 0 && (
                    <span className={`px-2.5 py-0.5 rounded-full text-micro font-semibold ${
                      realizedGrossCommission >= totalRevenueGoal 
                        ? 'bg-emerald-100 text-emerald-800' 
                        : 'bg-amber-100 text-amber-800'
                     }`}>
                      {((realizedGrossCommission / totalRevenueGoal) * 100).toFixed(1)}% Achieved
                    </span>
                  )}
                </div>
                <p className="type-support text-slate-400">
                  Team's combined Gross Commission vs aggregated settings target
                </p>
              </div>

              {/* Progress visualizer block */}
              <div className="my-3 space-y-2">
                <div className="relative h-3 w-full bg-slate-100 rounded-full overflow-hidden border border-slate-200/50">
                  <div
                    className={`h-full rounded-full transition-all duration-700 ease-out ${
                      realizedGrossCommission >= totalRevenueGoal
                        ? 'bg-gradient-to-r from-emerald-400 to-emerald-600'
                        : realizedGrossCommission >= totalRevenueGoal * 0.5
                        ? 'bg-gradient-to-r from-amber-400 to-amber-500'
                        : 'bg-gradient-to-r from-apple-blue/70 to-apple-blue'
                    }`}
                    style={{
                      width: `${Math.min(
                        totalRevenueGoal > 0 ? (realizedGrossCommission / totalRevenueGoal) * 100 : 0,
                        100
                      )}%`,
                    }}
                  />
                </div>
                <div className="flex justify-between text-micro text-slate-400 font-mono">
                  <span>Commenced</span>
                  {totalRevenueGoal > 0 && realizedGrossCommission > totalRevenueGoal && (
                    <span className="text-emerald-600 font-semibold flex items-center gap-0.5">
                      <Sparkles className="w-3 h-3" />
                      Surpassed by GH₵{formatDashboardValue(realizedGrossCommission - totalRevenueGoal)}!
                    </span>
                  )}
                  <span>Goal Target</span>
                </div>
              </div>

              {/* Three Stat Cards inside (Consistent White Card Aesthetics) */}
              <div className="grid grid-cols-3 gap-2">
                <div className="p-2 bg-white rounded-xl border border-slate-100 shadow-2xs text-center flex flex-col justify-center">
                  <span className="text-micro font-semibold text-emerald-600 uppercase tracking-wider block">Realized</span>
                  <span className="type-kpi-secondary text-slate-800 font-mono mt-0.5 block truncate">
                    GH₵{formatDashboardValue(realizedGrossCommission)}
                  </span>
                </div>
                <div className="p-2 bg-white rounded-xl border border-slate-100 shadow-2xs text-center flex flex-col justify-center">
                  <span className="text-micro font-semibold text-slate-500 uppercase tracking-wider block">Target Goal</span>
                  <span className="type-kpi-secondary text-slate-800 font-mono mt-0.5 block truncate">
                    GH₵{formatDashboardValue(totalRevenueGoal)}
                  </span>
                </div>
                <div className="p-2 bg-white rounded-xl border border-slate-100 shadow-2xs text-center flex flex-col justify-center">
                  <span className="text-micro font-semibold text-rose-600 uppercase tracking-wider block">Remaining</span>
                  <span className="type-kpi-secondary text-rose-700 font-mono mt-0.5 block truncate">
                    {totalRevenueGoal - realizedGrossCommission > 0
                      ? `GH₵${formatDashboardValue(totalRevenueGoal - realizedGrossCommission)}`
                      : 'GH₵0 (Done)'}
                  </span>
                </div>
              </div>
            </button>

            {/* Brokerage Performance Chart */}
            <div className="bg-white p-5 rounded-2xl border border-slate-100 shadow-sm hover:shadow-md transition-shadow duration-300 flex flex-col justify-between min-h-0">
              <div className="flex items-center justify-between gap-2">
                <button type="button" onClick={() => onNavigateTab?.('reports-brokerage')} aria-label="Open brokerage report" className="group flex-1 text-left rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-700 cursor-pointer">
                  <span className="flex items-center justify-between gap-2">
                  <h3 className="type-chart-title text-slate-800">Brokerage Performance</h3>
                    <ChevronRight className="w-4 h-4 text-slate-300 group-hover:translate-x-0.5 transition-transform" />
                  </span>
                  <p className="type-chart-subtitle text-slate-400">Earned vs outstanding commission receivables</p>
                </button>
                <div className="inline-flex bg-slate-100 p-0.5 rounded-lg text-micro font-medium border border-slate-200">
                  <button
                    type="button"
                    onClick={() => setBrokerageChartMode('donut')}
                    className={`px-2 py-1 rounded-md transition-all cursor-pointer ${brokerageChartMode === 'donut' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-500 hover:text-slate-900'}`}
                  >
                    Ratio
                  </button>
                  <button
                    type="button"
                    onClick={() => setBrokerageChartMode('trend')}
                    className={`px-2 py-1 rounded-md transition-all cursor-pointer ${brokerageChartMode === 'trend' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-500 hover:text-slate-900'}`}
                  >
                    Trend
                  </button>
                </div>
              </div>

              {/* Chart Visualizer Area */}
              <div className="relative flex-1 h-32 my-2 min-h-0">
                {brokerageChartMode === 'donut' ? (
                  <div className="relative w-full h-full flex items-center justify-center">
                    <div className="w-28 h-28">
                      <ResponsiveContainer width="100%" height="100%">
                        <PieChart>
                          <Pie
                            data={[
                              { name: 'Earned', value: brokerageEarned },
                              { name: 'Receivable', value: commissionOutstanding }
                            ]}
                            cx="50%"
                            cy="50%"
                            innerRadius={24}
                            outerRadius={40}
                            cornerRadius={4}
                            paddingAngle={4}
                            dataKey="value"
                          >
                            <Cell fill="#10b981" />
                            <Cell fill="#f43f5e" />
                          </Pie>
                          <RechartsTooltip 
                            formatter={(value: any, name: any) => [`GH₵${formatDashboardValue(Number(value))}`, name]}
                            contentStyle={{ backgroundColor: '#ffffff', borderRadius: '8px', border: 'none', boxShadow: '0 4px 12px rgba(0,0,0,0.1)', padding: '6px 10px', fontSize: 'var(--type-chart-tooltip-size)', lineHeight: 'var(--type-chart-tooltip-line)', fontWeight: 600, fontFamily: 'inherit' }}
                          />
                        </PieChart>
                      </ResponsiveContainer>
                    </div>
                    <div className="absolute flex flex-col items-center justify-center pointer-events-none text-center">
                      <p className="text-xs font-semibold text-slate-900">
                        {Math.round((brokerageEarned / (brokerageEarned + commissionOutstanding || 1)) * 100)}%
                      </p>
                      <p className="text-micro text-slate-400 font-semibold uppercase tracking-wider">Settled</p>
                    </div>
                  </div>
                ) : (
                  <ResponsiveContainer width="100%" height="100%">
                    <AreaChart data={[
                      { month: 'Jan', earned: brokerageEarned * 0.35, outstanding: commissionOutstanding * 0.6 },
                      { month: 'Feb', earned: brokerageEarned * 0.5, outstanding: commissionOutstanding * 0.5 },
                      { month: 'Mar', earned: brokerageEarned * 0.68, outstanding: commissionOutstanding * 0.4 },
                      { month: 'Apr', earned: brokerageEarned * 0.82, outstanding: commissionOutstanding * 0.3 },
                      { month: 'May', earned: brokerageEarned * 0.95, outstanding: commissionOutstanding * 0.2 },
                      { month: 'Jun', earned: brokerageEarned, outstanding: commissionOutstanding }
                    ]} margin={{ top: 5, right: 5, left: -25, bottom: 0 }}>
                      <defs>
                        <linearGradient id="colorEarnedCompact" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="5%" stopColor="#10b981" stopOpacity={0.2}/>
                          <stop offset="95%" stopColor="#10b981" stopOpacity={0.0}/>
                        </linearGradient>
                      </defs>
                      <XAxis dataKey="month" stroke="#94a3b8" tick={{ fontSize: 'var(--type-chart-axis-size)', fontFamily: 'inherit' }} tickLine={false} axisLine={false} />
                      <YAxis stroke="#94a3b8" tick={{ fontSize: 'var(--type-chart-axis-size)', fontFamily: 'inherit' }} tickLine={false} axisLine={false} />
                      <RechartsTooltip contentStyle={{ backgroundColor: '#ffffff', borderRadius: '8px', border: 'none', boxShadow: '0 4px 12px rgba(0,0,0,0.1)', fontSize: 'var(--type-chart-tooltip-size)', lineHeight: 'var(--type-chart-tooltip-line)', fontWeight: 600, fontFamily: 'inherit' }} />
                      <Area type="monotone" dataKey="earned" stroke="#10b981" strokeWidth={1.5} fillOpacity={1} fill="url(#colorEarnedCompact)" name="Earned" />
                    </AreaChart>
                  </ResponsiveContainer>
                )}
              </div>

              {/* Legend Summary row */}
              <div className="flex justify-between border-t border-slate-100 pt-2 text-micro">
                <div className="flex items-center gap-1.5">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-500"></span>
                  <span className="text-slate-500">Earned:</span>
                  <span className="font-semibold text-slate-800 font-mono">GH₵{formatDashboardValue(brokerageEarned)}</span>
                </div>
                <div className="flex items-center gap-1.5">
                  <span className="w-1.5 h-1.5 rounded-full bg-rose-500"></span>
                  <span className="text-slate-500">Receivable:</span>
                  <span className="font-semibold text-slate-800 font-mono">GH₵{formatDashboardValue(commissionOutstanding)}</span>
                </div>
              </div>
            </div>

          </div>

          {/* Bottom Half (Top Clients + Risk Distribution) */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 min-h-0 xl:h-1/2">
            
            {/* Top 5 Clients by GWP */}
            <button type="button" onClick={() => onNavigateTab?.('clients')} aria-label="Open clients" className="w-full text-left bg-white p-5 rounded-2xl border border-slate-100 shadow-sm hover:shadow-md transition-shadow duration-300 flex flex-col justify-between min-h-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-700">
              <div>
                <h3 className="type-chart-title text-slate-800 flex items-center gap-1.5">
                  <Award className="w-4 h-4 text-orange-500" />
                  Top Clients by Annual Premium (GWP)
                </h3>
                <p className="text-helper text-slate-400 mt-0.5">Top contributors sorted by annual premium volume</p>
              </div>

              <div className="my-2 space-y-2.5 flex-1 overflow-y-auto pr-1">
                {topClients.length === 0 ? (
                  <p className="text-helper text-slate-400 text-center py-6">No premium records available</p>
                ) : (
                  topClients.map((client, index) => {
                    const width = (client.premium / Math.max(...topClients.map(c => c.premium), 1)) * 100;
                    const barColors = ['bg-orange-500', 'bg-blue-500', 'bg-emerald-500', 'bg-purple-500', 'bg-rose-500'];
                    return (
                      <div key={client.name} className="min-w-0">
                        <div className="flex justify-between items-center mb-1 gap-2 text-helper">
                          <span className="font-medium text-slate-700 truncate">{client.name}</span>
                          <span className="font-semibold text-slate-900 font-mono shrink-0">GH₵{formatDashboardValue(client.premium)}</span>
                        </div>
                        <div className="h-1.5 bg-slate-100 rounded-full w-full">
                          <div className={`h-full rounded-full ${barColors[index % barColors.length]} transition-all duration-500`} style={{ width: `${width}%` }} />
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            </button>

            {/* Policies by Risk Category */}
            <button type="button" onClick={() => onNavigateTab?.('policies')} aria-label="Open policies" className="w-full text-left bg-white p-5 rounded-2xl border border-slate-100 shadow-sm hover:shadow-md transition-shadow duration-300 flex flex-col justify-between min-h-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-700">
              <div>
                <h3 className="type-chart-title text-slate-800 flex items-center gap-1.5">
                  <PieChartIcon className="w-4 h-4 text-indigo-500" />
                  Policies by Risk Category
                </h3>
                <p className="text-helper text-slate-400 mt-0.5">Underwriting volume per category</p>
              </div>

              <div className="flex-1 relative h-32 min-h-0 my-1">
                {riskData.length === 0 ? (
                  <p className="text-helper text-slate-400 text-center py-6">No policy data matched</p>
                ) : (
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart 
                      data={riskData} 
                      layout="vertical" 
                      margin={{ top: 5, right: 10, left: -25, bottom: 5 }}
                    >
                      <XAxis type="number" hide />
                      <YAxis dataKey="name" type="category" width={80} tick={{ fontSize: 'var(--type-chart-axis-size)', fontFamily: 'inherit', fill: '#64748b' }} axisLine={false} tickLine={false} />
                      <Tooltip cursor={{fill: '#f8fafc'}} contentStyle={{borderRadius: '8px', border: 'none', boxShadow: '0 4px 12px rgba(0,0,0,0.1)', fontSize: 'var(--type-chart-tooltip-size)', lineHeight: 'var(--type-chart-tooltip-line)', fontWeight: 600, fontFamily: 'inherit'}} />
                      <Bar dataKey="value" fill="#6366f1" radius={[0, 4, 4, 0]} barSize={12} />
                    </BarChart>
                  </ResponsiveContainer>
                )}
              </div>
            </button>

          </div>

        </div>

        {/* Right Column / Sidebar Area (4 Cols / Fixed Width on Wide screens) */}
        <div className="w-full xl:w-80 shrink-0 flex flex-col gap-4 min-h-0 h-full">
          
          {/* Quick Actions (Consistent White Minimalist Design) */}
          <div className="bg-white p-5 rounded-2xl border border-slate-100 shadow-sm hover:shadow-md transition-shadow duration-300 shrink-0">
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-xs font-semibold text-slate-500 tracking-wider uppercase">Quick Actions</h3>
            </div>
            
            <div className="grid grid-cols-2 gap-2">
              <button
                onClick={() => onNavigateTab?.('policies-new')}
                className="bg-slate-50 hover:bg-slate-100 text-slate-800 p-2.5 rounded-xl flex flex-col justify-between items-start text-left transition-all hover:scale-[1.02] active:scale-[0.98] cursor-pointer group border border-slate-100/70 shadow-2xs"
              >
                <Shield className="w-4 h-4 text-apple-blue group-hover:scale-110 transition-transform mb-2" />
                <span className="text-helper font-semibold leading-tight">New Policy</span>
              </button>

              <button
                onClick={() => onNavigateTab?.('claims-new')}
                className="bg-slate-50 hover:bg-slate-100 text-slate-800 p-2.5 rounded-xl flex flex-col justify-between items-start text-left transition-all hover:scale-[1.02] active:scale-[0.98] cursor-pointer group border border-slate-100/70 shadow-2xs"
              >
                <AlertTriangle className="w-4 h-4 text-rose-500 group-hover:scale-110 transition-transform mb-2" />
                <span className="text-helper font-semibold leading-tight">New Claim</span>
              </button>

              <button
                onClick={() => onNavigateTab?.('clients-onboard')}
                className="bg-slate-50 hover:bg-slate-100 text-slate-800 p-2.5 rounded-xl flex flex-col justify-between items-start text-left transition-all hover:scale-[1.02] active:scale-[0.98] cursor-pointer group border border-slate-100/70 shadow-2xs"
              >
                <UserPlus className="w-4 h-4 text-emerald-500 group-hover:scale-110 transition-transform mb-2" />
                <span className="text-helper font-semibold leading-tight">Add Client</span>
              </button>
              
            </div>
          </div>

          {/* Interactive Tabbed Claims & Renewals Panel */}
          <div className="bg-white rounded-2xl border border-slate-100 shadow-sm hover:shadow-md transition-shadow duration-300 flex-1 flex flex-col min-h-0 overflow-hidden">
            {/* Tab switch buttons */}
            <div className="flex border-b border-slate-100 shrink-0">
              <button
                type="button"
                onClick={() => setSidebarTab('claims')}
                className={`flex-1 py-3 text-center text-xs font-semibold border-b-2 transition-colors cursor-pointer ${
                  sidebarTab === 'claims'
                    ? 'border-teal-700 text-teal-700 bg-teal-50/10'
                    : 'border-transparent text-slate-500 hover:text-slate-900 hover:bg-slate-50/50'
                }`}
              >
                Latest Claims ({filteredClaims.length})
              </button>
              <button
                type="button"
                onClick={() => setSidebarTab('renewals')}
                className={`flex-1 py-3 text-center text-xs font-semibold border-b-2 transition-colors cursor-pointer ${
                  sidebarTab === 'renewals'
                    ? 'border-teal-700 text-teal-700 bg-teal-50/10'
                    : 'border-transparent text-slate-500 hover:text-slate-900 hover:bg-slate-50/50'
                }`}
              >
                Renewals Due ({renewalsDue})
              </button>
            </div>

            {/* List area with scrolling built in */}
            <div className="flex-1 overflow-y-auto p-3.5 space-y-2.5 min-h-0">
              {sidebarTab === 'claims' ? (
                filteredClaims.length === 0 ? (
                  <div className="flex flex-col items-center justify-center py-10 text-center text-slate-400">
                    <FileText className="w-8 h-8 opacity-40 mb-2" />
                    <p className="text-helper">No recent claims recorded</p>
                  </div>
                ) : (
                  filteredClaims.slice(0, 5).map((claim) => (
                    <button type="button" onClick={() => onNavigateTab?.('claims')} aria-label={`Open claim ${claim.title}`}
                      key={claim.id} 
                      className="w-full text-left flex items-center gap-3 bg-slate-50 hover:bg-slate-100/70 p-3 rounded-xl border border-slate-100 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-700"
                    >
                      <div className="p-2 bg-white rounded-lg shadow-xs shrink-0">
                        <ShieldAlert className="w-4 h-4 text-sky-500"/>
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="font-medium text-slate-900 text-helper truncate">{claim.title}</p>
                        <p className="text-micro text-slate-400 mt-0.5 flex items-center justify-between">
                          <span>{claim.clientName}</span>
                          <span className={`px-1.5 py-0.5 rounded-full font-semibold ${
                            claim.status === 'Approved' || claim.status === 'Paid'
                              ? 'bg-emerald-100 text-emerald-800'
                              : claim.status === 'Repudiated'
                              ? 'bg-rose-100 text-rose-800'
                              : 'bg-amber-100 text-amber-800'
                          }`}>
                            {claim.status}
                          </span>
                        </p>
                      </div>
                    </button>
                  ))
                )
              ) : (
                upcomingRenewalsList.length === 0 ? (
                  <div className="flex flex-col items-center justify-center py-10 text-center text-slate-400">
                    <Calendar className="w-8 h-8 opacity-40 mb-2" />
                    <p className="text-helper">No renewals due in next 30 days</p>
                  </div>
                ) : (
                  upcomingRenewalsList.map((pol) => (
                    <button type="button" onClick={() => onNavigateTab?.('reminders')} aria-label={`Open renewal for policy ${pol.policyNumber}`}
                      key={pol.id} 
                      className="w-full text-left flex items-center gap-3 bg-slate-50 hover:bg-slate-100/70 p-3 rounded-xl border border-slate-100 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-700"
                    >
                      <div className="p-2 bg-white rounded-lg shadow-xs shrink-0">
                        <Calendar className="w-4 h-4 text-amber-500" />
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-1">
                          <p className="font-semibold text-slate-900 text-helper truncate">{pol.policyNumber}</p>
                          <span className="text-micro text-rose-500 font-medium">Due {pol.expirationDate.slice(5)}</span>
                        </div>
                        <p className="text-micro text-slate-400 mt-0.5 flex items-center justify-between">
                          <span className="truncate max-w-[120px]">{pol.clientName}</span>
                          <span className="font-mono text-slate-700">GH₵{formatDashboardValue(pol.annualPremium)}</span>
                        </p>
                      </div>
                    </button>
                  ))
                )
              )}
            </div>
          </div>

        </div>

      </div>
    </div>
  );
};
