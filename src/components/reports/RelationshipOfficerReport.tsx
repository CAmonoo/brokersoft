import React, { useState, useMemo } from 'react';
import { Table, TableHead, TableBody, TableRow, TableHeader, TableCell } from '../Table';
import { Download, Printer, RefreshCw, User } from 'lucide-react';
import { Combobox } from '../Combobox';
import { UserAccount, Policy, RiskTypeSetting } from '../../types';
import { exportToExcel, printReport } from '../../utils/exportUtils';
import { formatAccounting } from '../../utils/formatUtils';

interface RelationshipOfficerReportProps {
  users: UserAccount[];
  policies: Policy[];
  riskTypes: RiskTypeSetting[];
  onOfficerClick?: (officerId: string) => void;
}

export const RelationshipOfficerReport: React.FC<RelationshipOfficerReportProps> = ({ users, policies, riskTypes, onOfficerClick }) => {
  const [filters, setFilters] = useState({
    startDate: '',
    endDate: '',
    targetYear: new Date().getFullYear().toString(),
    type: '',
    riskClass: '',
    riskType: ''
  });
  const [appliedFilters, setAppliedFilters] = useState(filters);

  const getBrokerageRate = (pol: Policy) => {
    if (pol.brokeragePercentage !== undefined) return pol.brokeragePercentage;
    const rt = riskTypes.find(r => r.name.toLowerCase().trim() === (pol.riskType || '').toLowerCase().trim());
    return rt?.brokeragePercentage ?? 15;
  };

  const officerStats = useMemo(() => {
    return users.map(user => {
      let officerPolicies = policies.filter(p => p.relationshipOfficerId === user.id);
      
      // Filter by Dates if provided
      if (appliedFilters.startDate || appliedFilters.endDate) {
        officerPolicies = officerPolicies.filter(p => {
          const pDate = p.effectiveDate || p.inceptionDate || '';
          const matchesStart = !appliedFilters.startDate || pDate >= appliedFilters.startDate;
          const matchesEnd = !appliedFilters.endDate || pDate <= appliedFilters.endDate;
          return matchesStart && matchesEnd;
        });
      } else if (appliedFilters.targetYear) {
        // If no explicit dates are set, default to filtering by the target year
        officerPolicies = officerPolicies.filter(p => {
          const pDate = p.effectiveDate || p.inceptionDate || '';
          return pDate.startsWith(appliedFilters.targetYear);
        });
      }
      
      // Calculate gross commission from all officer policies
      const newBusiness = officerPolicies
        .filter(p => p.businessType === 'New' || (!p.businessType))
        .reduce((sum, p) => sum + ((p.annualPremium * getBrokerageRate(p)) / 100), 0);
        
      const renewal = officerPolicies
        .filter(p => p.businessType === 'Renewal')
        .reduce((sum, p) => sum + ((p.annualPremium * getBrokerageRate(p)) / 100), 0);

      const total = newBusiness + renewal;
      
      let target = 0;
      if (!appliedFilters.targetYear || (user.targetYear === appliedFilters.targetYear)) {
        target = user.targetAmount || 0;
      }
      
      const variance = total - target;

      return {
        id: user.id,
        name: user.name,
        target,
        newBusiness,
        renewal,
        total,
        variance
      };
    });
  }, [users, policies, riskTypes, appliedFilters]);

  const totals = useMemo(() => officerStats.reduce((acc, curr) => ({
    target: acc.target + curr.target,
    newBusiness: acc.newBusiness + curr.newBusiness,
    renewal: acc.renewal + curr.renewal,
    total: acc.total + curr.total,
    variance: acc.variance + curr.variance
  }), { target: 0, newBusiness: 0, renewal: 0, total: 0, variance: 0 }), [officerStats]);

  const headers = ['Name', 'Target', 'New Business', 'Renewal', 'Total Commission', 'Variance'];

  const reportRows = useMemo(() => {
    return officerStats.map(stat => [
      stat.name,
      formatAccounting(stat.target),
      formatAccounting(stat.newBusiness),
      formatAccounting(stat.renewal),
      formatAccounting(stat.total),
      formatAccounting(stat.variance)
    ]);
  }, [officerStats]);

  const footerRow = [
    'TOTAL',
    formatAccounting(totals.target),
    formatAccounting(totals.newBusiness),
    formatAccounting(totals.renewal),
    formatAccounting(totals.total),
    formatAccounting(totals.variance)
  ];

  const handleExport = () => {
    exportToExcel('Relationship_Officers_Report', headers, [...reportRows, footerRow]);
  };

  const handlePrint = () => {
    printReport('Relationship Officers Report', headers, reportRows, footerRow);
  };

  return (
    <div className="space-y-6">
      {/* Filter Bar */}
      <div className="bg-white p-6 rounded-3xl border border-slate-100 shadow-sm space-y-4">
        <div className="grid grid-cols-1 md:grid-cols-3 lg:grid-cols-6 gap-4">
          <input type="date" className="bg-slate-50 border border-slate-200 rounded-xl px-4 py-2.5 text-sm" value={filters.startDate} onChange={(e) => setFilters({...filters, startDate: e.target.value})} placeholder="Start Date" />
          <input type="date" className="bg-slate-50 border border-slate-200 rounded-xl px-4 py-2.5 text-sm" value={filters.endDate} onChange={(e) => setFilters({...filters, endDate: e.target.value})} placeholder="End Date" />
          <div className="flex flex-col gap-1 text-left w-full">
            <Combobox
              label="Target Year"
              options={[
                { value: '', label: 'All Years' },
                ...Array.from({ length: 10 }, (_, i) => new Date().getFullYear() - 5 + i).map((year) => ({
                  value: year.toString(),
                  label: `Target Year: ${year}`
                }))
              ]}
              value={filters.targetYear}
              onChange={(val) => setFilters({ ...filters, targetYear: val })}
              className="!h-[42px]"
            />
          </div>
          <div className="flex flex-col gap-1 text-left w-full">
            <Combobox
              label="Type"
              options={[{ value: '', label: 'All Types' }]}
              value={filters.type}
              onChange={(val) => setFilters({ ...filters, type: val })}
              className="!h-[42px]"
            />
          </div>
          <div className="flex flex-col gap-1 text-left w-full">
            <Combobox
              label="Risk Class"
              options={[{ value: '', label: 'Risk Class' }]}
              value={filters.riskClass}
              onChange={(val) => setFilters({ ...filters, riskClass: val })}
              className="!h-[42px]"
            />
          </div>
          <button type="button" onClick={() => setAppliedFilters({ ...filters })} className="bg-teal-700 hover:bg-teal-700 text-white rounded-xl px-4 py-2.5 text-sm flex items-center justify-center gap-2 font-normal transition-all cursor-pointer">
            <RefreshCw className="w-4 h-4" /> Generate Report
          </button>
        </div>
      </div>

      {/* Table Actions */}
      <div className="flex flex-wrap justify-between items-center gap-3">
        <h3 className="text-lg font-normal text-slate-900">Relationship Officers Report</h3>
        <div className="flex gap-2">
          <button onClick={handleExport} className="flex items-center gap-2 px-4 py-2 text-sm text-slate-600 hover:bg-slate-100 rounded-lg transition-all cursor-pointer">
            <Download className="w-4 h-4" /> Export Excel
          </button>
          <button onClick={handlePrint} className="flex items-center gap-2 px-4 py-2 text-sm text-slate-600 hover:bg-slate-100 rounded-lg transition-all cursor-pointer">
            <Printer className="w-4 h-4" /> Print
          </button>
        </div>
      </div>

      {/* Table */}
      <div className="bg-white rounded-3xl border border-slate-100 shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
        <Table className="w-full min-w-[720px] text-left border-collapse">
          <TableHead>
            <TableRow className="bg-slate-50 border-b border-slate-100 text-slate-500 text-xs uppercase tracking-wider">
              <TableHeader className="px-6 py-4">Name</TableHeader>
              <TableHeader className="px-6 py-4 text-right">Target</TableHeader>
              <TableHeader className="px-6 py-4 text-right">New Business</TableHeader>
              <TableHeader className="px-6 py-4 text-right">Renewal</TableHeader>
              <TableHeader className="px-6 py-4 text-right">Total Commission</TableHeader>
              <TableHeader className="px-6 py-4 text-right">Variance</TableHeader>
            </TableRow>
          </TableHead>
          <TableBody className="divide-y divide-slate-100">
            {officerStats.map((stat, i) => (
              <TableRow 
                key={i} 
                className="text-sm text-slate-700 hover:bg-slate-50 cursor-pointer transition-colors"
                onClick={() => onOfficerClick && onOfficerClick(stat.id)}
              >
                <TableCell className="px-6 py-4 font-normal">{stat.name}</TableCell>
                <TableCell className="px-6 py-4 text-right">{formatAccounting(stat.target)}</TableCell>
                <TableCell className="px-6 py-4 text-right">{formatAccounting(stat.newBusiness)}</TableCell>
                <TableCell className="px-6 py-4 text-right">{formatAccounting(stat.renewal)}</TableCell>
                <TableCell className="px-6 py-4 text-right font-normal">{formatAccounting(stat.total)}</TableCell>
                <TableCell className="px-6 py-4 text-right">{formatAccounting(stat.variance)}</TableCell>
              </TableRow>
            ))}
            <TableRow className="bg-slate-50/50 font-normal text-slate-900">
              <TableCell className="px-6 py-4">TOTAL</TableCell>
              <TableCell className="px-6 py-4 text-right">{formatAccounting(totals.target)}</TableCell>
              <TableCell className="px-6 py-4 text-right">{formatAccounting(totals.newBusiness)}</TableCell>
              <TableCell className="px-6 py-4 text-right">{formatAccounting(totals.renewal)}</TableCell>
              <TableCell className="px-6 py-4 text-right">{formatAccounting(totals.total)}</TableCell>
              <TableCell className="px-6 py-4 text-right">{formatAccounting(totals.variance)}</TableCell>
            </TableRow>
          </TableBody>
        </Table>
        </div>
      </div>
    </div>
  );
};
