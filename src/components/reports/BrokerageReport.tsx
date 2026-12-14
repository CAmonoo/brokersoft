import React, { useState, useMemo } from 'react';
import { Table, TableHead, TableBody, TableRow, TableHeader, TableCell } from '../Table';
import { Download, Printer, RefreshCw, User } from 'lucide-react';
import { Combobox } from '../Combobox';
import { Policy, RiskTypeSetting } from '../../types';
import { exportToExcel, printReport } from '../../utils/exportUtils';
import { formatAccounting } from '../../utils/formatUtils';

interface BrokerageReportProps {
  policies: Policy[];
  riskTypes: RiskTypeSetting[];
}

export const BrokerageReport: React.FC<BrokerageReportProps> = ({ policies, riskTypes }) => {
  const [filters, setFilters] = useState({
    startDate: '',
    endDate: '',
    insuranceCompany: '',
    brokerageStatus: ''
  });
  const [appliedFilters, setAppliedFilters] = useState(filters);

  const getBrokerageRate = (pol: Policy) => {
    if (pol.brokeragePercentage !== undefined) return pol.brokeragePercentage;
    const rt = riskTypes.find(r => r.name.toLowerCase().trim() === (pol.riskType || '').toLowerCase().trim());
    return rt?.brokeragePercentage ?? 15;
  };

  const reportData = useMemo(() => {
    const data: Record<string, { totalPremium: number; totalBrokerage: number; totalPaid: number }> = {};

    policies.forEach(p => {
      const pDateStr = p.effectiveDate || p.inceptionDate || '';
      const matchesStartDate = !appliedFilters.startDate || pDateStr >= appliedFilters.startDate;
      const matchesEndDate = !appliedFilters.endDate || pDateStr <= appliedFilters.endDate;
      const matchesCompany = appliedFilters.insuranceCompany === '' || p.insuranceCompany === appliedFilters.insuranceCompany;
      
      const matchesBrokerageStatus = appliedFilters.brokerageStatus === '' || 
        (appliedFilters.brokerageStatus === 'paid' && p.brokeragePaidByCompany === true) ||
        (appliedFilters.brokerageStatus === 'outstanding' && p.brokeragePaidByCompany !== true);

      if (!matchesStartDate || !matchesEndDate || !matchesCompany || !matchesBrokerageStatus) return;

      const pDate = new Date(pDateStr || new Date().toISOString());
      const insurer = p.insuranceCompany;
      const month = pDate.toLocaleString('default', { month: 'long', year: 'numeric' });
      const key = `${insurer}-${month}`;

      if (!data[key]) {
        data[key] = { totalPremium: 0, totalBrokerage: 0, totalPaid: 0 };
      }

      const brokerageRate = getBrokerageRate(p);
      const brokerage = (p.annualPremium * brokerageRate) / 100;
      
      data[key].totalPremium += p.annualPremium;
      data[key].totalBrokerage += brokerage;
      data[key].totalPaid += (p.paidAmount || 0);
    });

    return Object.entries(data).map(([key, vals]) => {
      const [insurer, month] = key.split('-');
      return {
        insurer,
        month,
        ...vals
      };
    });
  }, [policies, appliedFilters, riskTypes]);

  const uniqueCompanies = useMemo(() => Array.from(new Set(policies.map(p => p.insuranceCompany))), [policies]);

  const headers = ['Insurer', 'Month', 'Premium', 'Gross Commission'];

  const reportRows = useMemo(() => {
    return reportData.map(row => [
      row.insurer,
      row.month,
      `GH₵${formatAccounting(row.totalPremium)}`,
      `GH₵${formatAccounting(row.totalBrokerage)}`
    ]);
  }, [reportData]);

  const totals = useMemo(() => reportData.reduce((acc, r) => ({
    premium: acc.premium + r.totalPremium,
    brokerage: acc.brokerage + r.totalBrokerage
  }), { premium: 0, brokerage: 0 }), [reportData]);

  const footerRow = [
    'TOTAL',
    '-',
    `GH₵${formatAccounting(totals.premium)}`,
    `GH₵${formatAccounting(totals.brokerage)}`
  ];

  const handleExport = () => {
    exportToExcel('Brokerage_Report', headers, [...reportRows, footerRow]);
  };

  const handlePrint = () => {
    printReport('Brokerage Report', headers, reportRows, footerRow);
  };

  return (
    <div className="space-y-6">
      {/* Filter Bar */}
      <div className="bg-white p-6 rounded-3xl border border-slate-100 shadow-sm space-y-4">
        <div className="grid grid-cols-1 md:grid-cols-5 gap-4">
          <input type="date" className="bg-slate-50 border border-slate-200 rounded-xl px-4 py-2.5 text-sm" value={filters.startDate} onChange={(e) => setFilters({...filters, startDate: e.target.value})} placeholder="Start Date" />
          <input type="date" className="bg-slate-50 border border-slate-200 rounded-xl px-4 py-2.5 text-sm" value={filters.endDate} onChange={(e) => setFilters({...filters, endDate: e.target.value})} placeholder="End Date" />
          <div className="flex flex-col gap-1 text-left w-full">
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
          <div className="flex flex-col gap-1 text-left w-full">
            <Combobox
              label="Commission Status"
              options={[
                { value: '', label: 'All Statuses' },
                { value: 'paid', label: 'Paid / Settled' },
                { value: 'outstanding', label: 'Outstanding' }
              ]}
              value={filters.brokerageStatus}
              onChange={(val) => setFilters({ ...filters, brokerageStatus: val })}
              className="!h-[42px]"
            />
          </div>
          <button type="button" onClick={() => setAppliedFilters({ ...filters })} className="bg-teal-700 hover:bg-teal-700 text-white rounded-xl px-4 py-2.5 text-sm flex items-center justify-center gap-2 font-normal transition-all">
            <RefreshCw className="w-4 h-4" /> Generate Report
          </button>
        </div>
      </div>

      {/* Table Actions */}
      <div className="flex flex-wrap justify-between items-center gap-3">
        <h3 className="text-lg font-normal text-slate-900">Brokerage Report</h3>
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
        <Table className="w-full min-w-[640px] text-left border-collapse">
          <TableHead>
            <TableRow className="bg-slate-50 border-b border-slate-100 text-slate-500 text-xs uppercase tracking-wider">
              <TableHeader className="px-6 py-4">Insurer</TableHeader>
              <TableHeader className="px-6 py-4">Month</TableHeader>
              <TableHeader className="px-6 py-4 text-right">Premium</TableHeader>
              <TableHeader className="px-6 py-4 text-right">Gross Commission</TableHeader>
            </TableRow>
          </TableHead>
          <TableBody className="divide-y divide-slate-100">
            {reportData.map((row, i) => (
              <TableRow key={i} className="text-sm text-slate-700 hover:bg-slate-50">
                <TableCell className="px-6 py-4 font-normal">{row.insurer}</TableCell>
                <TableCell className="px-6 py-4">{row.month}</TableCell>
                <TableCell className="px-6 py-4 text-right">GH₵{formatAccounting(row.totalPremium)}</TableCell>
                <TableCell className="px-6 py-4 text-right font-normal text-emerald-700">GH₵{formatAccounting(row.totalBrokerage)}</TableCell>
              </TableRow>
            ))}
          </TableBody>
          <tfoot className="bg-slate-50 font-normal text-slate-900">
            <TableRow>
              <TableCell className="px-6 py-4 font-normal">TOTAL</TableCell>
              <TableCell className="px-6 py-4">-</TableCell>
              <TableCell className="px-6 py-4 text-right">GH₵{formatAccounting(totals.premium)}</TableCell>
              <TableCell className="px-6 py-4 text-right text-emerald-700">GH₵{formatAccounting(totals.brokerage)}</TableCell>
            </TableRow>
          </tfoot>
        </Table>
        </div>
      </div>
    </div>
  );
};
