import React, { useState, useMemo } from 'react';
import { Table, TableHead, TableBody, TableRow, TableHeader, TableCell } from '../Table';
import { Search, Filter, Download, Printer, RefreshCw, User } from 'lucide-react';
import { Combobox } from '../Combobox';
import { Policy, RiskTypeSetting, TaxSettings } from '../../types';
import { exportToExcel, printReport } from '../../utils/exportUtils';
import { formatAccounting } from '../../utils/formatUtils';
import { getScheduledTaxRate } from '../../utils/taxRateSchedule';

interface ProductionReportProps {
  policies: Policy[];
  riskTypes: RiskTypeSetting[];
  taxSettings?: TaxSettings;
}

export const ProductionReport: React.FC<ProductionReportProps> = ({ policies, riskTypes, taxSettings }) => {
  const [filters, setFilters] = useState({
    startDate: '',
    endDate: '',
    insuranceCompany: '',
    type: '',
    officer: '',
    riskClass: '',
    riskType: '',
    currency: '',
    brokerageStatus: '' // '', 'paid', 'outstanding'
  });
  const [appliedFilters, setAppliedFilters] = useState(filters);

  const filteredPolicies = useMemo(() => {
    return policies.filter(p => {
      const pDateStr = p.effectiveDate || p.inceptionDate || '';
      const matchesStartDate = !appliedFilters.startDate || pDateStr >= appliedFilters.startDate;
      const matchesEndDate = !appliedFilters.endDate || pDateStr <= appliedFilters.endDate;
      const matchesCompany = appliedFilters.insuranceCompany === '' || p.insuranceCompany === appliedFilters.insuranceCompany;
      const matchesRiskType = appliedFilters.riskType === '' || p.riskType === appliedFilters.riskType;
      
      const matchesBrokerageStatus = appliedFilters.brokerageStatus === '' || 
        (appliedFilters.brokerageStatus === 'paid' && p.brokeragePaidByCompany === true) ||
        (appliedFilters.brokerageStatus === 'outstanding' && p.brokeragePaidByCompany !== true);

      return matchesStartDate && matchesEndDate && matchesCompany && matchesRiskType && matchesBrokerageStatus;
    });
  }, [policies, appliedFilters]);

  const uniqueCompanies = useMemo(() => Array.from(new Set(policies.map(p => p.insuranceCompany))), [policies]);
  const uniqueRiskTypes = useMemo(() => Array.from(new Set(policies.map(p => p.riskType))), [policies]);

  const getBrokerageRate = (pol: Policy) => {
    if (pol.brokeragePercentage !== undefined) return pol.brokeragePercentage;
    const rt = riskTypes.find(r => r.name.toLowerCase().trim() === (pol.riskType || '').toLowerCase().trim());
    return rt?.brokeragePercentage ?? 15;
  };

  const headers = ['Date', 'Policy Number', 'Customer', 'Insurer', 'Risk Type', 'Inception Date', 'Expiry Date', 'Currency', 'Sum Insured', 'Premium', 'Gross Commission', 'WHT', 'Net Commission', 'Commission Status'];
  
  const reportRows = useMemo(() => {
    return filteredPolicies.map(pol => {
      const brokerageRate = getBrokerageRate(pol);
      const grossComm = (pol.annualPremium * brokerageRate) / 100;
      const whtPct = getScheduledTaxRate(taxSettings?.withholdingTaxPercentage ?? 7.5, taxSettings?.withholdingTaxSchedule, pol.effectiveDate || pol.inceptionDate);
      const whtAmt = grossComm * (whtPct / 100);
      const netComm = grossComm - whtAmt;

      return [
        pol.effectiveDate || pol.inceptionDate || pol.expirationDate,
        pol.policyNumber,
        pol.clientName,
        pol.insuranceCompany,
        pol.riskType,
        pol.inceptionDate || pol.effectiveDate || '-',
        pol.expirationDate || '-',
        pol.currency || 'GH₵',
        pol.coverageLimit,
        `GH₵${formatAccounting(pol.annualPremium)}`,
        `GH₵${formatAccounting(grossComm)}`,
        `GH₵${formatAccounting(whtAmt)}`,
        `GH₵${formatAccounting(netComm)}`,
        pol.brokeragePaidByCompany === true ? 'Paid / Settled' : 'Outstanding'
      ];
    });
  }, [filteredPolicies, riskTypes, taxSettings]);

  const totalPremium = useMemo(() => filteredPolicies.reduce((sum, p) => sum + p.annualPremium, 0), [filteredPolicies]);
  const totalGrossCommission = useMemo(() => filteredPolicies.reduce((sum, p) => {
    const brokerageRate = getBrokerageRate(p);
    return sum + ((p.annualPremium * brokerageRate) / 100);
  }, 0), [filteredPolicies, riskTypes]);
  const totalWht = useMemo(() => filteredPolicies.reduce((sum, pol) => {
    const brokerageRate = getBrokerageRate(pol);
    const grossComm = (pol.annualPremium * brokerageRate) / 100;
    const whtPct = getScheduledTaxRate(taxSettings?.withholdingTaxPercentage ?? 7.5, taxSettings?.withholdingTaxSchedule, pol.effectiveDate || pol.inceptionDate);
    return sum + grossComm * (whtPct / 100);
  }, 0), [filteredPolicies, riskTypes, taxSettings]);
  const totalNetCommission = useMemo(() => totalGrossCommission - totalWht, [totalGrossCommission, totalWht]);

  const footerRow = ['', '', '', '', '', '', '', '', 'Totals', `GH₵${formatAccounting(totalPremium)}`, `GH₵${formatAccounting(totalGrossCommission)}`, `GH₵${formatAccounting(totalWht)}`, `GH₵${formatAccounting(totalNetCommission)}`, ''];

  const handleExport = () => {
    exportToExcel('Production_Report', headers, [...reportRows, footerRow]);
  };

  const handlePrint = () => {
    printReport('Production Report', headers, reportRows, footerRow);
  };

  return (
    <div className="space-y-6">
      {/* Filter Bar */}
      <div className="bg-white p-6 rounded-3xl border border-slate-100 shadow-sm space-y-4">
        <div className="grid grid-cols-1 md:grid-cols-3 lg:grid-cols-6 gap-4">
          <div className="flex flex-col gap-1 text-left">
            <span className="text-micro font-bold text-slate-400 uppercase tracking-wider ml-1">Start Date</span>
            <input 
              type="date" 
              className="bg-slate-50 border border-slate-200 rounded-xl px-4 py-2.5 text-sm w-full" 
              value={filters.startDate}
              onChange={(e) => setFilters({...filters, startDate: e.target.value})} 
            />
          </div>
          <div className="flex flex-col gap-1 text-left">
            <span className="text-micro font-bold text-slate-400 uppercase tracking-wider ml-1">End Date</span>
            <input 
              type="date" 
              className="bg-slate-50 border border-slate-200 rounded-xl px-4 py-2.5 text-sm w-full" 
              value={filters.endDate}
              onChange={(e) => setFilters({...filters, endDate: e.target.value})} 
            />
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
          <div className="flex items-end">
            <button type="button" onClick={() => setAppliedFilters({ ...filters })} className="bg-teal-700 hover:bg-teal-700 text-white rounded-xl px-4 py-2.5 text-sm flex items-center justify-center gap-2 font-normal w-full h-[42px] transition-all cursor-pointer">
              <RefreshCw className="w-4 h-4" /> Generate Report
            </button>
          </div>
        </div>
      </div>

      {/* Table Actions */}
      <div className="flex flex-wrap justify-between items-center gap-3">
        <h3 className="text-lg font-normal text-slate-900">Production Report</h3>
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
        <div className="overflow-x-auto w-full">
          <Table className="w-full text-left border-collapse whitespace-nowrap">
            <TableHead>
              <TableRow className="bg-slate-50 border-b border-slate-100 text-slate-500 text-helper uppercase tracking-wider">
                <TableHeader className="px-4 py-3.5">Date</TableHeader>
                <TableHeader className="px-4 py-3.5">Policy Number</TableHeader>
                <TableHeader className="px-4 py-3.5">Customer</TableHeader>
                <TableHeader className="px-4 py-3.5">Insurer</TableHeader>
                <TableHeader className="px-4 py-3.5">Risk Type</TableHeader>
                <TableHeader className="px-4 py-3.5">Inception</TableHeader>
                <TableHeader className="px-4 py-3.5">Expiry</TableHeader>
                <TableHeader className="px-4 py-3.5">Curr</TableHeader>
                <TableHeader className="px-4 py-3.5 text-right">Sum Insured</TableHeader>
                <TableHeader className="px-4 py-3.5 text-right">Premium</TableHeader>
                <TableHeader className="px-4 py-3.5 text-right">Gross Comm</TableHeader>
                <TableHeader className="px-4 py-3.5 text-right">WHT</TableHeader>
                <TableHeader className="px-4 py-3.5 text-right">Net Comm</TableHeader>
              </TableRow>
            </TableHead>
            <TableBody className="divide-y divide-slate-100">
              {filteredPolicies.map((pol) => {
                const brokerageRate = getBrokerageRate(pol);
                const grossComm = (pol.annualPremium * brokerageRate) / 100;
                const whtPct = getScheduledTaxRate(taxSettings?.withholdingTaxPercentage ?? 7.5, taxSettings?.withholdingTaxSchedule, pol.effectiveDate || pol.inceptionDate);
                const whtAmt = grossComm * (whtPct / 100);
                const netComm = grossComm - whtAmt;

                return (
                  <TableRow key={pol.id} className="text-xs text-slate-700 hover:bg-slate-50">
                    <TableCell className="px-4 py-3">{pol.effectiveDate || pol.inceptionDate || pol.expirationDate}</TableCell>
                    <TableCell className="px-4 py-3 font-mono">{pol.policyNumber}</TableCell>
                    <TableCell className="px-4 py-3 font-medium text-slate-900">{pol.clientName}</TableCell>
                    <TableCell className="px-4 py-3">{pol.insuranceCompany}</TableCell>
                    <TableCell className="px-4 py-3 text-slate-500">{pol.riskType}</TableCell>
                    <TableCell className="px-4 py-3 text-slate-500">{pol.inceptionDate || pol.effectiveDate || '-'}</TableCell>
                    <TableCell className="px-4 py-3 text-slate-500">{pol.expirationDate || '-'}</TableCell>
                    <TableCell className="px-4 py-3">{pol.currency || 'GH₵'}</TableCell>
                    <TableCell className="px-4 py-3 text-right">{pol.coverageLimit}</TableCell>
                    <TableCell className="px-4 py-3 text-right font-normal text-emerald-700">GH₵{formatAccounting(pol.annualPremium)}</TableCell>
                    <TableCell className="px-4 py-3 text-right font-normal text-slate-900">GH₵{formatAccounting(grossComm)}</TableCell>
                    <TableCell className="px-4 py-3 text-right font-normal text-slate-500">GH₵{formatAccounting(whtAmt)}</TableCell>
                    <TableCell className="px-4 py-3 text-right">
                      <span className="text-emerald-600 font-normal block">GH₵{formatAccounting(netComm)}</span>
                      <span className={`inline-block text-micro px-1.5 py-0.5 rounded font-normal mt-0.5 ${
                        pol.brokeragePaidByCompany === true 
                          ? 'bg-emerald-50 text-emerald-700 border border-emerald-100' 
                          : 'bg-amber-50 text-amber-700 border border-amber-100'
                      }`}>
                        {pol.brokeragePaidByCompany === true ? 'Paid' : 'Outstanding'}
                      </span>
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
            <tfoot className="bg-slate-50 font-normal text-slate-900 text-xs">
              <TableRow>
                <TableCell colSpan={9} className="px-4 py-3.5 text-right font-normal">Totals</TableCell>
                <TableCell className="px-4 py-3.5 text-right font-normal text-emerald-700">GH₵{formatAccounting(totalPremium)}</TableCell>
                <TableCell className="px-4 py-3.5 text-right font-normal text-slate-900">GH₵{formatAccounting(totalGrossCommission)}</TableCell>
                <TableCell className="px-4 py-3.5 text-right font-normal text-slate-500">GH₵{formatAccounting(totalWht)}</TableCell>
                <TableCell className="px-4 py-3.5 text-right font-normal text-emerald-700">GH₵{formatAccounting(totalNetCommission)}</TableCell>
              </TableRow>
            </tfoot>
          </Table>
        </div>
      </div>
    </div>
  );
};
