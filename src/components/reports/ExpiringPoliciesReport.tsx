import React, { useState, useMemo } from 'react';
import { Table, TableHead, TableBody, TableRow, TableHeader, TableCell } from '../Table';
import { Download, Printer, RefreshCw, User } from 'lucide-react';
import { Combobox } from '../Combobox';
import { Policy } from '../../types';
import { exportToExcel, printReport } from '../../utils/exportUtils';
import { formatAccounting } from '../../utils/formatUtils';

interface ExpiringPoliciesReportProps {
  policies: Policy[];
}

export const ExpiringPoliciesReport: React.FC<ExpiringPoliciesReportProps> = ({ policies }) => {
  const [filters, setFilters] = useState({
    startDate: '',
    endDate: '',
    insuranceCompany: '',
    riskType: '',
    status: ''
  });
  const [appliedFilters, setAppliedFilters] = useState(filters);

  const filteredPolicies = useMemo(() => {
    return policies.filter(p => {
      const matchesCompany = !appliedFilters.insuranceCompany || p.insuranceCompany === appliedFilters.insuranceCompany;
      const matchesRiskType = !appliedFilters.riskType || p.riskType === appliedFilters.riskType;
      const matchesStatus = !appliedFilters.status || p.status === appliedFilters.status;
      
      const expDateStr = p.expirationDate || '';
      const matchesStartDate = !appliedFilters.startDate || expDateStr >= appliedFilters.startDate;
      const matchesEndDate = !appliedFilters.endDate || expDateStr <= appliedFilters.endDate;
      
      return matchesCompany && matchesRiskType && matchesStatus && matchesStartDate && matchesEndDate;
    });
  }, [policies, appliedFilters]);

  const uniqueCompanies = useMemo(() => Array.from(new Set(policies.map(p => p.insuranceCompany))), [policies]);
  const uniqueRiskTypes = useMemo(() => Array.from(new Set(policies.map(p => p.riskType))), [policies]);
  const uniqueStatuses = useMemo(() => Array.from(new Set(policies.map(p => p.status).filter(Boolean))), [policies]);

  const headers = ['Policy Number', 'Client Name', 'Insurer', 'Risk Type', 'Expiration Date', 'Premium', 'Status'];

  const reportRows = useMemo(() => {
    return filteredPolicies.map(pol => [
      pol.policyNumber,
      pol.clientName,
      pol.insuranceCompany,
      pol.riskType,
      pol.expirationDate,
      `GH₵${formatAccounting(pol.annualPremium)}`,
      pol.status
    ]);
  }, [filteredPolicies]);

  const totalPremium = useMemo(() => filteredPolicies.reduce((sum, p) => sum + p.annualPremium, 0), [filteredPolicies]);
  const footerRow = ['TOTAL', '-', '-', '-', '-', `GH₵${formatAccounting(totalPremium)}`, '-'];

  const handleExport = () => {
    exportToExcel('Expiring_Policies_Report', headers, [...reportRows, footerRow]);
  };

  const handlePrint = () => {
    printReport('Expiring Policies Report', headers, reportRows, footerRow);
  };

  return (
    <div className="space-y-6">
      {/* Filter Bar */}
      <div className="bg-white p-6 rounded-3xl border border-slate-100 shadow-sm space-y-4">
        <div className="grid grid-cols-1 md:grid-cols-3 lg:grid-cols-6 gap-4">
          <div className="flex flex-col gap-1 text-left">
            <span className="text-micro font-bold text-slate-400 uppercase tracking-wider ml-1">Expiry Date From</span>
            <input type="date" className="bg-slate-50 border border-slate-200 rounded-xl px-4 py-2.5 text-sm w-full" value={filters.startDate} onChange={(e) => setFilters({...filters, startDate: e.target.value})} />
          </div>
          <div className="flex flex-col gap-1 text-left">
            <span className="text-micro font-bold text-slate-400 uppercase tracking-wider ml-1">Expiry Date To</span>
            <input type="date" className="bg-slate-50 border border-slate-200 rounded-xl px-4 py-2.5 text-sm w-full" value={filters.endDate} onChange={(e) => setFilters({...filters, endDate: e.target.value})} />
          </div>
          <div className="flex flex-col gap-1 text-left">
            <Combobox
              label="Insurer"
              options={[
                { value: '', label: 'All Insurance Companies' },
                ...uniqueCompanies.map((c) => ({ value: c, label: c }))
              ]}
              value={filters.insuranceCompany}
              onChange={(val) => setFilters({ ...filters, insuranceCompany: val })}
              className="!h-[42px]"
            />
          </div>
          <div className="flex flex-col gap-1 text-left">
            <Combobox
              label="Risk Type"
              options={[
                { value: '', label: 'All Risk Types' },
                ...uniqueRiskTypes.map((r) => ({ value: r, label: r }))
              ]}
              value={filters.riskType}
              onChange={(val) => setFilters({ ...filters, riskType: val })}
              className="!h-[42px]"
            />
          </div>
          <div className="flex flex-col gap-1 text-left">
            <Combobox
              label="Status"
              options={[
                { value: '', label: 'All Statuses' },
                ...uniqueStatuses.map((s) => ({ value: s, label: s }))
              ]}
              value={filters.status}
              onChange={(val) => setFilters({ ...filters, status: val })}
              className="!h-[42px]"
            />
          </div>
          <div className="flex items-end">
            <button type="button" onClick={() => setAppliedFilters({ ...filters })} className="bg-teal-700 hover:bg-teal-700 text-white rounded-xl px-4 py-2.5 text-sm flex items-center justify-center gap-2 font-normal w-full h-[42px] transition-all cursor-pointer">
              <RefreshCw className="w-4 h-4" /> Generate Report
            </button>
          </div>
        </div>
      </div>

      {/* Table Actions */}
      <div className="flex flex-wrap justify-between items-center gap-3">
        <h3 className="text-lg font-normal text-slate-900">Expiring Policies Report</h3>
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
        <Table className="w-full min-w-[840px] text-left border-collapse">
          <TableHead>
            <TableRow className="bg-slate-50 border-b border-slate-100 text-slate-500 text-xs uppercase tracking-wider">
              <TableHeader className="px-6 py-4">Policy Number</TableHeader>
              <TableHeader className="px-6 py-4">Client Name</TableHeader>
              <TableHeader className="px-6 py-4">Insurer</TableHeader>
              <TableHeader className="px-6 py-4">Risk Type</TableHeader>
              <TableHeader className="px-6 py-4">Expiration Date</TableHeader>
              <TableHeader className="px-6 py-4 text-right">Premium</TableHeader>
              <TableHeader className="px-6 py-4">Status</TableHeader>
            </TableRow>
          </TableHead>
          <TableBody className="divide-y divide-slate-100">
            {filteredPolicies.map((pol) => (
              <TableRow key={pol.id} className="text-sm text-slate-700 hover:bg-slate-50">
                <TableCell className="px-6 py-4 font-mono font-normal">{pol.policyNumber}</TableCell>
                <TableCell className="px-6 py-4">{pol.clientName}</TableCell>
                <TableCell className="px-6 py-4">{pol.insuranceCompany}</TableCell>
                <TableCell className="px-6 py-4">{pol.riskType}</TableCell>
                <TableCell className="px-6 py-4 text-amber-600 font-normal">{pol.expirationDate}</TableCell>
                <TableCell className="px-6 py-4 text-right font-normal text-emerald-700">GH₵{formatAccounting(pol.annualPremium)}</TableCell>
                <TableCell className="px-6 py-4">
                  <span className={`px-2.5 py-1 text-xs font-normal rounded-full ${
                    pol.status === 'Active' ? 'bg-emerald-50 text-emerald-700' : 'bg-amber-50 text-amber-700'
                  }`}>
                    {pol.status}
                  </span>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
          <tfoot className="bg-slate-50 font-normal text-slate-900">
            <TableRow>
              <TableCell colSpan={5} className="px-6 py-4 text-right font-normal">TOTAL</TableCell>
              <TableCell className="px-6 py-4 text-right text-emerald-700">GH₵{formatAccounting(totalPremium)}</TableCell>
              <TableCell className="px-6 py-4">-</TableCell>
            </TableRow>
          </tfoot>
        </Table>
        </div>
      </div>
    </div>
  );
};
