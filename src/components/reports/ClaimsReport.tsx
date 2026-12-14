import React, { useState, useMemo } from 'react';
import { Table, TableHead, TableBody, TableRow, TableHeader, TableCell } from '../Table';
import { Download, Printer, RefreshCw } from 'lucide-react';
import { Claim, Policy } from '../../types';
import { exportToExcel, printReport } from '../../utils/exportUtils';
import { formatAccounting } from '../../utils/formatUtils';

interface ClaimsReportProps {
  claims: Claim[];
  policies: Policy[];
}

export const ClaimsReport: React.FC<ClaimsReportProps> = ({ claims, policies }) => {
  const [filters, setFilters] = useState({
    startDate: '',
    endDate: '',
  });
  const [appliedFilters, setAppliedFilters] = useState(filters);

  const filteredClaims = useMemo(() => {
    let filtered = [...claims];
    if (appliedFilters.startDate) {
      filtered = filtered.filter(c => c.lossDate >= appliedFilters.startDate);
    }
    if (appliedFilters.endDate) {
      filtered = filtered.filter(c => c.lossDate <= appliedFilters.endDate);
    }
    return filtered;
  }, [claims, appliedFilters]);

  const headers = ['Loss Date', 'Claim Number', 'Policy', 'Client Name', 'Status', 'Loss Amount', 'Settled Amount'];

  const reportRows = useMemo(() => {
    return filteredClaims.map(claim => [
      claim.lossDate,
      claim.claimNumber,
      claim.policyNumber,
      claim.clientName,
      claim.status,
      formatAccounting(claim.claimedAmount),
      formatAccounting(claim.settledAmount || 0)
    ]);
  }, [filteredClaims]);

  const totalLossAmount = useMemo(() => filteredClaims.reduce((sum, c) => sum + (c.claimedAmount || 0), 0), [filteredClaims]);
  const totalSettledAmount = useMemo(() => filteredClaims.reduce((sum, c) => sum + (c.settledAmount || 0), 0), [filteredClaims]);

  const footerRow = [
    'TOTAL',
    '',
    '',
    '',
    '',
    formatAccounting(totalLossAmount),
    formatAccounting(totalSettledAmount)
  ];

  const handleExport = () => {
    exportToExcel('Claims_Report', headers, [...reportRows, footerRow]);
  };

  const handlePrint = () => {
    printReport('Claims Report', headers, reportRows, footerRow);
  };

  return (
    <div className="space-y-6">
      {/* Filter Bar */}
      <div className="bg-white p-6 rounded-3xl border border-slate-100 shadow-sm space-y-4">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <input type="date" className="bg-slate-50 border border-slate-200 rounded-xl px-4 py-2.5 text-sm" value={filters.startDate} onChange={(e) => setFilters({...filters, startDate: e.target.value})} placeholder="Start Date" />
          <input type="date" className="bg-slate-50 border border-slate-200 rounded-xl px-4 py-2.5 text-sm" value={filters.endDate} onChange={(e) => setFilters({...filters, endDate: e.target.value})} placeholder="End Date" />
          <button type="button" onClick={() => setAppliedFilters({ ...filters })} className="bg-teal-700 hover:bg-teal-700 text-white rounded-xl px-4 py-2.5 text-sm flex items-center justify-center gap-2 font-normal transition-all cursor-pointer">
            <RefreshCw className="w-4 h-4" /> Generate Report
          </button>
        </div>
      </div>

      {/* Table Actions */}
      <div className="flex flex-wrap justify-between items-center gap-3">
        <h3 className="text-lg font-normal text-slate-900">Claims Report</h3>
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
          <Table className="w-full text-left border-collapse">
            <TableHead>
              <TableRow className="bg-slate-50 border-b border-slate-100 text-slate-500 text-xs uppercase tracking-wider">
                <TableHeader className="px-6 py-4 whitespace-nowrap">Loss Date</TableHeader>
                <TableHeader className="px-6 py-4 whitespace-nowrap">Claim Number</TableHeader>
                <TableHeader className="px-6 py-4 whitespace-nowrap">Policy</TableHeader>
                <TableHeader className="px-6 py-4 whitespace-nowrap">Client Name</TableHeader>
                <TableHeader className="px-6 py-4 whitespace-nowrap">Status</TableHeader>
                <TableHeader className="px-6 py-4 text-right whitespace-nowrap">Loss Amount</TableHeader>
                <TableHeader className="px-6 py-4 text-right whitespace-nowrap">Settled Amount</TableHeader>
              </TableRow>
            </TableHead>
            <TableBody className="divide-y divide-slate-100">
              {filteredClaims.map((claim, i) => (
                <TableRow key={i} className="text-sm text-slate-700 hover:bg-slate-50">
                  <TableCell className="px-6 py-4 whitespace-nowrap">{claim.lossDate}</TableCell>
                  <TableCell className="px-6 py-4 font-normal whitespace-nowrap">{claim.claimNumber}</TableCell>
                  <TableCell className="px-6 py-4 text-slate-500 whitespace-nowrap">{claim.policyNumber}</TableCell>
                  <TableCell className="px-6 py-4 font-normal text-apple-dark whitespace-nowrap">{claim.clientName}</TableCell>
                  <TableCell className="px-6 py-4 whitespace-nowrap">
                    <span className={`inline-flex items-center px-2.5 py-1 rounded-full text-xs font-normal ${
                      claim.status === 'Paid' ? 'bg-emerald-100 text-emerald-800' :
                      claim.status === 'Under Review' ? 'bg-amber-100 text-amber-800' :
                      claim.status === 'Repudiated' ? 'bg-rose-100 text-rose-800' :
                      'bg-slate-100 text-slate-800'
                    }`}>
                      {claim.status}
                    </span>
                  </TableCell>
                  <TableCell className="px-6 py-4 text-right font-normal">GH₵{formatAccounting(claim.claimedAmount)}</TableCell>
                  <TableCell className="px-6 py-4 text-right font-normal text-emerald-600">GH₵{formatAccounting(claim.settledAmount || 0)}</TableCell>
                </TableRow>
              ))}
              {filteredClaims.length === 0 && (
                <TableRow>
                  <TableCell colSpan={7} className="px-6 py-8 text-center text-slate-500">
                    No claims found for the selected period.
                  </TableCell>
                </TableRow>
              )}
            </TableBody>
            <tfoot className="bg-slate-50 font-normal text-slate-900 border-t border-slate-200">
              <TableRow>
                <TableCell className="px-6 py-4 font-normal" colSpan={5}>TOTAL</TableCell>
                <TableCell className="px-6 py-4 text-right">GH₵{formatAccounting(totalLossAmount)}</TableCell>
                <TableCell className="px-6 py-4 text-right text-emerald-600">GH₵{formatAccounting(totalSettledAmount)}</TableCell>
              </TableRow>
            </tfoot>
          </Table>
        </div>
      </div>
    </div>
  );
};
