import { AnimatePresence, motion } from 'motion/react';
import React, { useState, useEffect, useMemo } from 'react';
import { createPortal } from 'react-dom';
import { Table, TableHead, TableBody, TableRow, TableHeader, TableCell } from './Table';
import {
  Plus,
  UserCheck,
  Building2,
  X,
  Shield,
  User,
  MoreVertical,
  Upload,
} from 'lucide-react';
import { Combobox } from './Combobox';
import { FilterDropdown } from './FilterDropdown';
import { SearchFilterCard } from './SearchFilterCard';
import { Pagination } from './Pagination';
import { Claim, Client, Policy, ClaimStatus, ClaimStatusSetting, CurrencySetting } from '../types';
import { formatAccounting } from '../utils/formatUtils';
import { INITIAL_CLAIM_STATUSES } from '../mockData';
import { calculateClaimReceivableRows, isOutstandingClaim } from '../utils/claimReceivables';
import { BulkImportModal } from './BulkImportModal';
import { normalizeImportHeader, parseImportDate, readImportFile } from '../utils/importRows';

interface ClaimsViewProps {
  claims: Claim[];
  clients: Client[];
  policies: Policy[];
  currencies: CurrencySetting[];
  onAddClaim: (claim: Claim) => void;
  onUpdateClaimStatus: (claimId: string, newStatus: ClaimStatus, note: string, settledAmount?: number) => void | Promise<void>;
  onEditClaim: (claim: Claim) => void | Promise<void>;
  onFinalizeClaim: (claimId: string) => void | Promise<void>;
  onNavigateTab: (tab: string) => void;
  selectedClaimFilter?: Claim | null;
  claimStatuses?: ClaimStatusSetting[];
}

export const ClaimsView: React.FC<ClaimsViewProps> = ({
  claims,
  clients,
  policies,
  currencies,
  onAddClaim,
  onUpdateClaimStatus,
  onEditClaim,
  onFinalizeClaim,
  onNavigateTab,
  selectedClaimFilter,
  claimStatuses = INITIAL_CLAIM_STATUSES,
}) => {
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [currentPage, setCurrentPage] = useState<number>(1);
  const [itemsPerPage, setItemsPerPage] = useState<number>(10);
  const [activeClaimModal, setActiveClaimModal] = useState<Claim | null>(selectedClaimFilter || null);
  const [updatingClaim, setUpdatingClaim] = useState<Claim | null>(null);
  const [editingClaim, setEditingClaim] = useState<Claim | null>(null);
  const [editClaimError, setEditClaimError] = useState('');
  const [updateStatus, setUpdateStatus] = useState<ClaimStatus>('Notification');
  const [updateNote, setUpdateNote] = useState('');
  const [settledAmount, setSettledAmount] = useState('');
  const [updateStageError, setUpdateStageError] = useState('');
  const [activeActionMenu, setActiveActionMenu] = useState<string | null>(null);
  const [actionMenuPosition, setActionMenuPosition] = useState<{ top: number; left: number } | null>(null);
  const [isImportOpen, setIsImportOpen] = useState(false);

  const handleImportClaims = async (file: File) => {
    const rows = await readImportFile(file);
    if (rows.length < 2) return 'The selected file has no claim rows.';
    const headers = rows[0].map(normalizeImportHeader);
    const get = (cells: string[], ...keys: string[]) => { const index = headers.findIndex((header) => keys.includes(header)); return index >= 0 ? (cells[index] || '').trim() : ''; };
    const seenNumbers = new Set(claims.map((claim) => claim.claimNumber.trim().toLowerCase()));
    let imported = 0; let skipped = 0;
    for (const [index, cells] of rows.slice(1).entries()) {
      const policyNumber = get(cells, 'policynumber', 'policy');
      const policy = policies.find((item) => item.policyNumber.toLowerCase() === policyNumber.toLowerCase());
      const claimNumber = get(cells, 'claimnumber', 'claimno', 'number');
      const title = get(cells, 'title', 'claimtitle') || claimNumber;
      const claimedAmount = Number(get(cells, 'claimedamount', 'lossamount', 'amount').replace(/[^0-9.-]/g, ''));
      const lossDate = parseImportDate(get(cells, 'lossdate', 'dateofloss'));
      const filedDate = parseImportDate(get(cells, 'fileddate', 'notificationdate')) || new Date().toISOString().slice(0, 10);
      if (!policy || !claimNumber || seenNumbers.has(claimNumber.toLowerCase()) || !title || !lossDate || !Number.isFinite(claimedAmount) || claimedAmount < 0) { skipped += 1; continue; }
      const claim: Claim = {
        id: `clm-import-${Date.now()}-${index}`, clientId: policy.clientId, clientName: policy.clientName,
        policyId: policy.id, policyNumber: policy.policyNumber, riskType: policy.riskType, claimNumber, title,
        lossDate, filedDate, status: get(cells, 'status', 'claimstatus') || 'Notification', claimedAmount,
        approvedAmount: Number(get(cells, 'approvedamount').replace(/[^0-9.-]/g, '')) || undefined,
        settledAmount: Number(get(cells, 'settledamount', 'paidamount').replace(/[^0-9.-]/g, '')) || undefined,
        lossDescription: get(cells, 'lossdescription', 'description'), location: get(cells, 'location'),
        claimantContact: get(cells, 'claimantcontact', 'contact'), adjusterName: get(cells, 'adjustername', 'adjuster'),
        notes: get(cells, 'notes'), evidenceDocIds: [], activityLog: [],
      };
      try { await onAddClaim(claim); imported += 1; seenNumbers.add(claimNumber.toLowerCase()); } catch { skipped += 1; }
    }
    return `Imported ${imported} claim${imported === 1 ? '' : 's'}${skipped ? `; skipped ${skipped} invalid, unlinked, or duplicate row${skipped === 1 ? '' : 's'}` : ''}.`;
  };
  useEffect(() => {
    setCurrentPage(1);
  }, [search, statusFilter]);

  useEffect(() => {
    if (!activeActionMenu) return;
    const closeMenu = (event: PointerEvent) => {
      if (!(event.target instanceof Element) || !event.target.closest('[data-claim-action-menu]')) {
        setActiveActionMenu(null);
        setActionMenuPosition(null);
      }
    };
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setActiveActionMenu(null);
        setActionMenuPosition(null);
      }
    };
    document.addEventListener('pointerdown', closeMenu);
    document.addEventListener('keydown', closeOnEscape);
    return () => {
      document.removeEventListener('pointerdown', closeMenu);
      document.removeEventListener('keydown', closeOnEscape);
    };
  }, [activeActionMenu]);

  const filteredClaims = claims.filter((c) => {
    const matchesSearch =
      c.claimNumber.toLowerCase().includes(search.toLowerCase()) ||
      c.clientName.toLowerCase().includes(search.toLowerCase()) ||
      c.title.toLowerCase().includes(search.toLowerCase());
    const matchesStatus = statusFilter === 'all' || c.status === statusFilter;
    return matchesSearch && matchesStatus;
  });

  const totalPages = Math.ceil(filteredClaims.length / itemsPerPage) || 1;

  const paginatedClaims = useMemo(() => {
    const start = (currentPage - 1) * itemsPerPage;
    return filteredClaims.slice(start, start + itemsPerPage);
  }, [filteredClaims, currentPage, itemsPerPage]);

  const receivableRows = useMemo(() => calculateClaimReceivableRows(claims, policies, currencies), [claims, policies, currencies]);
  const hasOutstandingClaims = claims.some(isOutstandingClaim);
  const activeActionClaim = claims.find((claim) => claim.id === activeActionMenu);

  const handleSaveClaimEdits = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!editingClaim) return;
    const claimedAmount = Number(editingClaim.claimedAmount);
    if (!Number.isFinite(claimedAmount) || claimedAmount < 0) {
      setEditClaimError('Enter a valid loss amount.');
      return;
    }
    if (Number(editingClaim.settledAmount || 0) > claimedAmount) {
      setEditClaimError('Settled amount cannot be greater than the loss amount.');
      return;
    }
    try {
      await onEditClaim({ ...editingClaim, claimedAmount });
      setEditingClaim(null);
      setEditClaimError('');
    } catch (error) {
      setEditClaimError(error instanceof Error ? error.message : 'Could not save claim changes. Please try again.');
    }
  };

  return (
    <div className="min-h-full space-y-8 bg-[#F2F4F8] animate-in fade-in slide-in-from-bottom-4 duration-700">
      <header>
      <h2 className="mt-1 text-3xl font-semibold tracking-tight text-slate-900">Claims</h2>
      <p>Manage your claims and track their status.</p>
    </header>
      {/* Outstanding receivables */}
      <section aria-labelledby="outstanding-receivables-heading" className="space-y-2">
        <div>
          <h3 id="outstanding-receivables-heading" className="text-xl font-semibold text-[#1E2A4A]">Outstanding Receivables</h3>
          <p className="mt-1 text-sm text-slate-500">Aging summary by currency</p>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white px-4 py-2 shadow-[0_4px_18px_rgba(15,23,42,0.04)] sm:px-6 sm:py-3">
          <div className="w-full overflow-x-auto overscroll-x-contain">
            <Table aria-label="Outstanding claims aging summary by currency" className="w-full min-w-[760px] border-collapse text-sm">
              <TableHead>
                <TableRow className="border-b border-slate-200">
                  <TableHeader scope="col" className="px-4 py-2 text-left text-xs font-medium text-slate-500">Currency</TableHeader>
                  <TableHeader scope="col" className="px-4 py-2 text-right text-xs font-medium text-slate-500">Under 30 Days</TableHeader>
                  <TableHeader scope="col" className="px-4 py-2 text-right text-xs font-medium text-slate-500">31–60 Days</TableHeader>
                  <TableHeader scope="col" className="px-4 py-2 text-right text-xs font-medium text-slate-500">61–90 Days</TableHeader>
                  <TableHeader scope="col" className="px-4 py-2 text-right text-xs font-medium text-slate-500">Over 90 Days</TableHeader>
                  <TableHeader scope="col" className="px-4 py-2 text-right text-xs font-semibold text-slate-600">Total Outstanding</TableHeader>
                </TableRow>
              </TableHead>
              <TableBody className="divide-y divide-slate-100">
                {receivableRows.map((row) => (
                  <TableRow key={row.currency} className="border-b border-slate-100 last:border-0">
                    <TableHeader scope="row" className="whitespace-nowrap px-4 py-2 text-left">
                      <span className="block font-semibold text-[#1E2A4A]">{row.currency}</span>
                      <span className="block text-xs font-normal text-slate-500">{row.currencyName}</span>
                    </TableHeader>
                    <TableCell className="whitespace-nowrap px-4 py-2 text-right tabular-nums text-[#1E2A4A]">{formatAccounting(row.under30)}</TableCell>
                    <TableCell className="whitespace-nowrap px-4 py-2 text-right tabular-nums text-[#1E2A4A]">{formatAccounting(row.days31to60)}</TableCell>
                    <TableCell className="whitespace-nowrap px-4 py-2 text-right tabular-nums text-[#1E2A4A]">{formatAccounting(row.days61to90)}</TableCell>
                    <TableCell className="whitespace-nowrap px-4 py-2 text-right tabular-nums text-[#1E2A4A]">{formatAccounting(row.over90)}</TableCell>
                    <TableCell className="whitespace-nowrap px-4 py-2 text-right font-semibold tabular-nums text-[#1E2A4A]">{formatAccounting(row.totalOutstanding)}</TableCell>
                  </TableRow>
                ))}
                {hasOutstandingClaims && receivableRows.length === 0 && (
                  <TableRow>
                    <TableCell colSpan={6} className="px-4 py-5 text-center text-sm text-slate-500">No configured currencies to display</TableCell>
                  </TableRow>
                )}
              </TableBody>
            </Table>
          </div>
        </div>
      </section>

      {/* Filter Bar */}
      <SearchFilterCard
        value={search}
        onChange={setSearch}
        placeholder="Search claim #, client, title..."
        ariaLabel="Search claims"
      >
        <div className="w-full sm:w-60">
          <FilterDropdown
            options={[
              { value: 'all', label: 'All Stages' },
              ...claimStatuses.map(({ name, percentage }) => ({
                value: name,
                label: `${name} (${percentage}%)`,
              })),
            ]}
            value={statusFilter}
            onChange={(val) => setStatusFilter(val)}
            storageKey="smartbroker.claims.status"
            className="!h-[42px]"
          />
        </div>
        <button type="button" onClick={() => setIsImportOpen(true)} className="inline-flex items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 shadow-sm transition hover:bg-slate-50"><Upload className="h-4 w-4" />Import Claims</button>
        <button
          type="button"
          onClick={() => onNavigateTab('claims-new')}
          className="inline-flex items-center justify-center gap-2 rounded-xl bg-teal-700 px-5 py-3 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-teal-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-600 focus-visible:ring-offset-2 sm:ml-auto"
        >
          <Plus className="h-4 w-4" />
          New Claim
        </button>
      </SearchFilterCard>

      {/* Claims List */}
      <div className="space-y-6">
        {filteredClaims.length === 0 ? (
          <div className="apple-card p-24 text-center">
            <h3 className="text-xl font-normal text-apple-dark">No Claims Found</h3>
            <p className="text-sm font-medium text-black/40 mt-2">
              No claims match your current filters.
            </p>
          </div>
        ) : (
          <div className="bg-white rounded-[24px] border border-black/[0.05] shadow-sm overflow-hidden">
            <div className="overflow-x-auto">
              <Table className="w-full text-left border-collapse">
                <TableHead>
                  <TableRow className="bg-black/[0.02] border-b border-black/[0.05]">
                    <TableHeader className="px-6 py-4 text-micro font-normal text-black uppercase tracking-widest whitespace-nowrap">#</TableHeader>
                    <TableHeader className="px-6 py-4 text-micro font-normal text-black uppercase tracking-widest whitespace-nowrap">Loss Date</TableHeader>
                    <TableHeader className="px-6 py-4 text-micro font-normal text-black uppercase tracking-widest whitespace-nowrap">Claim Number</TableHeader>
                    <TableHeader className="px-6 py-4 text-micro font-normal text-black uppercase tracking-widest whitespace-nowrap">Policy Number</TableHeader>
                    <TableHeader className="px-6 py-4 text-micro font-normal text-black uppercase tracking-widest whitespace-nowrap">Client Name</TableHeader>
                    <TableHeader className="px-6 py-4 text-micro font-normal text-black uppercase tracking-widest whitespace-nowrap">Status</TableHeader>
                    <TableHeader className="px-6 py-4 text-micro font-normal text-black uppercase tracking-widest whitespace-nowrap text-right">Loss Amount</TableHeader>
                    <TableHeader className="px-6 py-4 text-micro font-normal text-black uppercase tracking-widest whitespace-nowrap text-right">Settled Amount</TableHeader>
                    <TableHeader className="px-6 py-4 text-micro font-normal text-black uppercase tracking-widest whitespace-nowrap text-center">Action</TableHeader>
                  </TableRow>
                </TableHead>
                <TableBody className="divide-y divide-black/[0.05]">
                  {paginatedClaims.map((claim, index) => (
                    <TableRow 
                      key={claim.id} 
                      className={`relative transition-colors group ${activeActionMenu === claim.id ? 'z-40' : ''} ${claim.status === 'Paid' || claim.status === 'Discharge Voucher' || claim.status === 'Repudiated' ? 'bg-black/[0.01] opacity-75' : 'hover:bg-black/[0.02]'}`}
                    >
                      <TableCell className="px-6 py-4 text-sm font-normal text-black">{(currentPage - 1) * itemsPerPage + index + 1}</TableCell>
                      <TableCell className="px-6 py-4 text-sm font-medium text-black whitespace-nowrap">{claim.lossDate}</TableCell>
                      <TableCell className="px-6 py-4">
                        <span className="font-normal text-black text-helper uppercase tracking-widest">
                          {claim.claimNumber}
                        </span>
                      </TableCell>
                      <TableCell className="px-6 py-4 text-sm font-medium text-black whitespace-nowrap">{claim.policyNumber}</TableCell>
                      <TableCell className="px-6 py-4 text-sm font-normal text-black">{claim.clientName}</TableCell>
                      <TableCell className="px-6 py-4 whitespace-nowrap">
                        <span className="px-2.5 py-1 bg-apple-blue/10 text-black text-micro font-normal rounded-full uppercase tracking-widest">
                          {claim.status}
                          {claimStatuses.find((status) => status.name === claim.status) && (
                            <span className="ml-1 opacity-70">
                              {claimStatuses.find((status) => status.name === claim.status)?.percentage}%
                            </span>
                          )}
                        </span>
                      </TableCell>
                      <TableCell className="px-6 py-4 text-sm font-normal text-rose-600 text-right whitespace-nowrap">
                        {formatAccounting(claim.claimedAmount, 'GH₵')}
                      </TableCell>
                      <TableCell className="px-6 py-4 text-sm font-normal text-black text-right whitespace-nowrap">
                        {claim.settledAmount ? formatAccounting(claim.settledAmount, 'GH₵') : '-'}
                      </TableCell>
                      <TableCell className={`relative px-6 py-4 text-center ${activeActionMenu === claim.id ? 'z-50' : ''}`}>
                        {claim.finalized ? (
                          <span className="text-xs font-medium text-slate-500">Finalized</span>
                        ) : (
                          <div className="relative inline-block text-left" data-claim-action-menu>
                            <button
                              type="button"
                              aria-label={`Claim actions for ${claim.claimNumber}`}
                              aria-haspopup="menu"
                              aria-expanded={activeActionMenu === claim.id}
                              onClick={(event) => {
                                if (activeActionMenu === claim.id) {
                                  setActiveActionMenu(null);
                                  setActionMenuPosition(null);
                                  return;
                                }
                                const rect = event.currentTarget.getBoundingClientRect();
                                const menuWidth = 192;
                                const menuHeight = 132;
                                const top = rect.bottom + menuHeight + 8 <= window.innerHeight
                                  ? rect.bottom + 4
                                  : Math.max(8, rect.top - menuHeight - 4);
                                const left = Math.max(8, Math.min(rect.right - menuWidth, window.innerWidth - menuWidth - 8));
                                setActionMenuPosition({ top, left });
                                setActiveActionMenu(claim.id);
                              }}
                              className="rounded-full p-2 text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-900"
                            >
                              <MoreVertical className="h-5 w-5" />
                            </button>
                          </div>
                        )}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
            <Pagination
              currentPage={currentPage}
              totalPages={totalPages}
              totalItems={filteredClaims.length}
              itemsPerPage={itemsPerPage}
              itemLabel="claims"
              onPageChange={setCurrentPage}
              onItemsPerPageChange={(count) => { setItemsPerPage(count); setCurrentPage(1); }}
              activePageClassName="bg-teal-700 text-white shadow-md shadow-teal-700/20"
            />
          </div>
        )}
      </div>

      {activeActionClaim && actionMenuPosition && createPortal(
        <div
          data-claim-action-menu
          role="menu"
          style={{ position: 'fixed', top: actionMenuPosition.top, left: actionMenuPosition.left, zIndex: 1000 }}
          className="flex w-48 flex-col overflow-hidden rounded-xl border border-slate-200 bg-white py-1 text-left shadow-xl"
        >
          <button role="menuitem" type="button" onClick={() => { setActiveActionMenu(null); setActionMenuPosition(null); setUpdatingClaim(activeActionClaim); setUpdateStatus(activeActionClaim.status); setSettledAmount(activeActionClaim.settledAmount?.toString() || ''); setUpdateNote(''); setUpdateStageError(''); }} className="w-full px-4 py-2.5 text-left text-sm text-slate-700 hover:bg-teal-50 hover:text-teal-800">Update Stage</button>
          <button role="menuitem" type="button" onClick={() => { setActiveActionMenu(null); setActionMenuPosition(null); setEditingClaim({ ...activeActionClaim }); setEditClaimError(''); }} className="w-full px-4 py-2.5 text-left text-sm text-slate-700 hover:bg-teal-50 hover:text-teal-800">Edit Claim</button>
          <button
            role="menuitem"
            type="button"
            disabled={activeActionClaim.status !== 'Paid'}
            title={activeActionClaim.status === 'Paid' ? undefined : 'The claim must be marked Paid before it can be finalized.'}
            onClick={() => { setActiveActionMenu(null); setActionMenuPosition(null); void onFinalizeClaim(activeActionClaim.id); }}
            className="w-full px-4 py-2.5 text-left text-sm font-medium text-slate-700 hover:bg-slate-100 disabled:cursor-not-allowed disabled:text-slate-400 disabled:hover:bg-white"
          >
            Finalize Claim
          </button>
        </div>,
        document.body,
      )}

      {/* Update Claim Modal */}
      {<AnimatePresence>{updatingClaim && (
        <motion.div initial={{ opacity: 0, y: 14, scale: 0.99 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: 14, scale: 0.99 }} transition={{ duration: 0.4, ease: [0.22, 1, 0.36, 1] }} className="fixed inset-0 bg-slate-950/60 backdrop-blur-md z-50 flex items-center justify-center p-4 sm:p-6 animate-in fade-in duration-200">
          <div className="bg-white rounded-[32px] shadow-2xl shadow-slate-900/25 w-full max-w-lg overflow-hidden flex flex-col border border-white/60 animate-in zoom-in-95 duration-200 relative">
            {/* Top subtle ambient gradient bar */}
            <div className="absolute top-0 left-0 right-0 h-1.5 bg-gradient-to-r" />
            
            <div className="px-8 pt-7 pb-5 border-b border-black/[0.06] flex items-center justify-between bg-slate-50/50">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-2xl bg-apple-teal/10 text-apple-teal flex items-center justify-center font-normal">
                  <Shield className="w-5 h-5" />
                </div>
                <div>
                  <h2 className="text-xl font-normal text-apple-dark tracking-tight">Update Claim Stage</h2>
                  <p className="text-xs font-normal text-black/40 mt-0.5">
                    Claim Ref: <span className="font-mono text-apple-dark font-normal">{updatingClaim.claimNumber}</span> • {updatingClaim.clientName}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setUpdatingClaim(null)}
                className="w-9 h-9 flex items-center justify-center rounded-full bg-black/5 hover:bg-black/10 text-black/40 hover:text-black transition-all active:scale-90"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-8 space-y-6">
              <div className="space-y-2">
                <Combobox
                  label="New Claim Stage"
                  options={claimStatuses.map(({ name, percentage }) => ({
                    value: name,
                    label: `${name} (${percentage}%)`,
                  }))}
                  value={updateStatus}
                  onChange={(val) => {
                    const nextStatus = val as ClaimStatus;
                    setUpdateStatus(nextStatus);
                    if (nextStatus === 'Paid') setSettledAmount('');
                  }}
                />
              </div>

              {updateStatus === 'Paid' && (
                <div className="space-y-2 animate-in fade-in slide-in-from-top-2 duration-200">
                  <label className="ml-1 flex items-center justify-between gap-3 text-helper font-normal text-black/40 uppercase tracking-widest">
                    <span>Final Settled Amount (GH₵)</span>
                    <span className="normal-case tracking-normal text-slate-400">Loss: {formatAccounting(updatingClaim.claimedAmount, 'GH₵')}</span>
                  </label>
                  <input
                    type="number"
                    min="0"
                    max={updatingClaim.claimedAmount}
                    step="0.01"
                    value={settledAmount}
                    onChange={(e) => setSettledAmount(e.target.value)}
                    placeholder="Enter final settled amount"
                    className="w-full bg-black/[0.02] border border-black/[0.08] rounded-2xl px-4 py-3 text-sm text-apple-dark focus:outline-none focus:ring-2 focus:ring-apple-teal/20 focus:border-apple-teal focus:bg-white transition-all font-mono font-semibold"
                  />
                  {Number(settledAmount) > updatingClaim.claimedAmount && (
                    <p role="alert" className="ml-1 text-xs font-medium text-rose-600">
                      Settled amount cannot exceed the loss amount of {formatAccounting(updatingClaim.claimedAmount, 'GH₵')}.
                    </p>
                  )}
                </div>
              )}

              <div className="space-y-2">
                <label className="text-helper font-normal text-black/40 uppercase tracking-widest ml-1">Audit / Progress Note</label>
                <textarea
                  value={updateNote}
                  onChange={(e) => setUpdateNote(e.target.value)}
                  placeholder="Record adjuster notes, workflow comments, or status updates..."
                  className="w-full bg-black/[0.02] border border-black/[0.08] rounded-2xl px-4 py-3 text-sm text-apple-dark focus:outline-none focus:ring-2 focus:ring-apple-teal/20 focus:border-apple-teal focus:bg-white transition-all min-h-[100px] resize-y font-medium"
                />
              </div>
              {updateStageError && <p role="alert" className="text-sm font-medium text-rose-600">{updateStageError}</p>}
            </div>

            <div className="px-8 py-5 border-t border-black/[0.06] flex items-center justify-end gap-3 bg-slate-50/80">
              <button
                type="button"
                onClick={() => setUpdatingClaim(null)}
                className="px-6 py-2.5 text-xs font-normal text-black/50 hover:text-black transition-colors rounded-full"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={async () => {
                  if (updateStatus === 'Paid' && Number(settledAmount) > updatingClaim.claimedAmount) {
                    setUpdateStageError('Settled amount cannot be greater than the loss amount.');
                    return;
                  }
                  try {
                    await onUpdateClaimStatus(
                      updatingClaim.id,
                      updateStatus,
                      updateNote,
                      updateStatus === 'Paid' ? Number(settledAmount) : undefined
                    );
                    setUpdatingClaim(null);
                  } catch (error) {
                    setUpdateStageError(error instanceof Error ? error.message : 'Could not update the claim. Please try again.');
                  }
                }}
                disabled={updateStatus === 'Paid' && (settledAmount.trim() === '' || !Number.isFinite(Number(settledAmount)) || Number(settledAmount) < 0 || Number(settledAmount) > updatingClaim.claimedAmount)}
                className="px-6 py-2.5 bg-teal-700 hover:bg-teal-700 text-white text-xs font-normal rounded-full transition-all shadow-lg shadow-teal-900/20 active:scale-95 disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
              >
                Confirm Update Stage
              </button>
            </div>
          </div>
        </motion.div>
      )}</AnimatePresence>}

      {/* Edit Claim Modal */}
      {<AnimatePresence>{editingClaim && (
        <motion.div initial={{ opacity: 0, y: 14, scale: 0.99 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: 14, scale: 0.99 }} transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }} className="fixed inset-0 z-[60] flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-md sm:p-6">
          <form onSubmit={handleSaveClaimEdits} className="flex max-h-[92vh] w-full max-w-2xl flex-col overflow-hidden rounded-[28px] border border-white/60 bg-white shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-100 px-6 py-5 sm:px-8">
              <div>
                <h2 className="text-xl font-semibold text-slate-900">Edit Claim</h2>
                <p className="mt-1 text-sm text-slate-500">{editingClaim.claimNumber} · {editingClaim.clientName}</p>
              </div>
              <button type="button" onClick={() => setEditingClaim(null)} className="rounded-full p-2 text-slate-500 hover:bg-slate-100" aria-label="Close edit claim form">
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="grid gap-4 overflow-y-auto p-6 sm:grid-cols-2 sm:px-8">
              <label className="space-y-1.5 text-sm font-medium text-slate-600">
                Claim Number
                <input value={editingClaim.claimNumber} onChange={(e) => setEditingClaim({ ...editingClaim, claimNumber: e.target.value })} required className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-slate-900 focus:border-teal-700 focus:outline-none" />
              </label>
              <label className="space-y-1.5 text-sm font-medium text-slate-600">
                Incident Title
                <input value={editingClaim.title} onChange={(e) => setEditingClaim({ ...editingClaim, title: e.target.value })} required className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-slate-900 focus:border-teal-700 focus:outline-none" />
              </label>
              <label className="space-y-1.5 text-sm font-medium text-slate-600">
                Loss Date
                <input type="date" value={editingClaim.lossDate} onChange={(e) => setEditingClaim({ ...editingClaim, lossDate: e.target.value })} required className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-slate-900 focus:border-teal-700 focus:outline-none" />
              </label>
              <label className="space-y-1.5 text-sm font-medium text-slate-600">
                Loss Amount (GH₵)
                <input type="number" min="0" step="0.01" value={editingClaim.claimedAmount} onChange={(e) => { setEditingClaim({ ...editingClaim, claimedAmount: Number(e.target.value) }); setEditClaimError(''); }} required className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-slate-900 focus:border-teal-700 focus:outline-none" />
              </label>
              <label className="space-y-1.5 text-sm font-medium text-slate-600">
                Settled Amount (GH₵)
                <input
                  type="number"
                  min="0"
                  max={editingClaim.claimedAmount}
                  step="0.01"
                  value={editingClaim.settledAmount ?? ''}
                  onChange={(e) => {
                    const value = e.target.value;
                    setEditingClaim({ ...editingClaim, settledAmount: value === '' ? undefined : Number(value) });
                    setEditClaimError('');
                  }}
                  className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-slate-900 focus:border-teal-700 focus:outline-none"
                />
              </label>
              <label className="space-y-1.5 text-sm font-medium text-slate-600 sm:col-span-2">
                Loss Description
                <textarea value={editingClaim.lossDescription} onChange={(e) => setEditingClaim({ ...editingClaim, lossDescription: e.target.value })} rows={3} className="w-full resize-y rounded-xl border border-slate-200 px-3.5 py-2.5 text-slate-900 focus:border-teal-700 focus:outline-none" />
              </label>
              <label className="space-y-1.5 text-sm font-medium text-slate-600">
                Location
                <input value={editingClaim.location} onChange={(e) => setEditingClaim({ ...editingClaim, location: e.target.value })} className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-slate-900 focus:border-teal-700 focus:outline-none" />
              </label>
              <label className="space-y-1.5 text-sm font-medium text-slate-600">
                Claimant Contact
                <input value={editingClaim.claimantContact} onChange={(e) => setEditingClaim({ ...editingClaim, claimantContact: e.target.value })} className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-slate-900 focus:border-teal-700 focus:outline-none" />
              </label>
              <label className="space-y-1.5 text-sm font-medium text-slate-600 sm:col-span-2">
                Adjuster Name
                <input value={editingClaim.adjusterName} onChange={(e) => setEditingClaim({ ...editingClaim, adjusterName: e.target.value })} className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-slate-900 focus:border-teal-700 focus:outline-none" />
              </label>
              {Number(editingClaim.settledAmount || 0) > Number(editingClaim.claimedAmount) && (
                <p role="alert" className="text-sm font-medium text-rose-600 sm:col-span-2">Settled amount cannot exceed the loss amount.</p>
              )}
              {editClaimError && <p role="alert" className="text-sm font-medium text-rose-600 sm:col-span-2">{editClaimError}</p>}
            </div>
            <div className="flex justify-end gap-3 border-t border-slate-100 bg-slate-50/70 px-6 py-4 sm:px-8">
              <button type="button" onClick={() => setEditingClaim(null)} className="rounded-xl px-4 py-2.5 text-sm font-medium text-slate-600 hover:bg-slate-200/60">Cancel</button>
              <button type="submit" className="rounded-xl bg-teal-700 px-5 py-2.5 text-sm font-semibold text-white hover:bg-teal-800">Save Changes</button>
            </div>
          </form>
        </motion.div>
      )}</AnimatePresence>}

      {/* Claim Detail Modal */}
      {<AnimatePresence>{activeClaimModal && (
        <motion.div initial={{ opacity: 0, y: 14, scale: 0.99 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: 14, scale: 0.99 }} transition={{ duration: 0.4, ease: [0.22, 1, 0.36, 1] }} className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-md flex items-center justify-center p-4 sm:p-6 animate-in fade-in duration-200">
          <div className="bg-white rounded-[32px] max-w-lg w-full p-8 shadow-2xl shadow-slate-900/25 space-y-6 border border-white/60 animate-in zoom-in-95 duration-200 relative overflow-hidden max-h-[90vh] overflow-y-auto">
            <div className="absolute top-0 left-0 right-0 h-1.5 bg-gradient-to-r from-rose-500 via-amber-500 to-indigo-500" />
            
            <div className="flex items-center justify-between border-b border-black/[0.06] pb-5">
              <div>
                <span className="text-micro font-mono font-normal px-2.5 py-1 bg-rose-500/10 text-rose-600 rounded-full uppercase tracking-widest border border-rose-500/20">
                  {activeClaimModal.claimNumber}
                </span>
                <h3 className="text-2xl font-normal text-apple-dark mt-2 tracking-tight">{activeClaimModal.title}</h3>
              </div>
              <button
                type="button"
                onClick={() => setActiveClaimModal(null)}
                className="w-9 h-9 rounded-full bg-black/5 flex items-center justify-center text-black/40 hover:text-black hover:bg-black/10 transition-all active:scale-90 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-4 text-xs">
              <div className="bg-black/[0.02] p-4 rounded-2xl border border-black/[0.04]">
                <span className="text-black/40 block font-normal uppercase tracking-widest text-micro">Client</span>
                <span className="font-normal text-apple-dark">{activeClaimModal.clientName}</span>
              </div>
              <div className="bg-black/[0.02] p-4 rounded-2xl border border-black/[0.04]">
                <span className="text-black/40 block font-normal uppercase tracking-widest text-micro">Policy #</span>
                <span className="font-normal text-apple-dark font-mono">{activeClaimModal.policyNumber}</span>
              </div>
              <div className="bg-black/[0.02] p-4 rounded-2xl border border-black/[0.04]">
                <span className="text-black/40 block font-normal uppercase tracking-widest text-micro">Loss Date</span>
                <span className="font-normal text-apple-dark font-mono">{activeClaimModal.lossDate}</span>
              </div>
              <div className="bg-black/[0.02] p-4 rounded-2xl border border-black/[0.04]">
                <span className="text-black/40 block font-normal uppercase tracking-widest text-micro">Claimed Amount</span>
                <span className="font-normal text-rose-600 text-lg font-mono">{formatAccounting(activeClaimModal.claimedAmount, 'GH₵')}</span>
              </div>
            </div>

            <div className="flex items-center justify-end pt-5 border-t border-black/[0.06] gap-3">
              <button
                type="button"
                onClick={() => setActiveClaimModal(null)}
                className="px-6 py-2.5 bg-black/5 hover:bg-black/10 text-black/60 text-xs font-normal rounded-full transition-colors cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>
        </motion.div>
      )}</AnimatePresence>}

      <BulkImportModal type="claims" open={isImportOpen} onClose={() => setIsImportOpen(false)} onImport={handleImportClaims} />
    </div>
  );
};

