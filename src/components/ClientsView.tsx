import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion } from 'motion/react';
import { Table, TableHead, TableBody, TableRow, TableHeader, TableCell } from './Table';
import {
  ChevronLeft,
  FileText,
  MoreVertical,
  Plus,
  RotateCcw,
  Upload,
  User,
  X,
} from 'lucide-react';
import { unzipSync } from 'fflate';
import { FilterDropdown } from './FilterDropdown';
import { SearchFilterCard } from './SearchFilterCard';
import { Pagination } from './Pagination';
import { EditClientModal } from './EditClientModal';
import { Claim, Client, DocumentItem, Policy, UserAccount } from '../types';
import { formatAccounting } from '../utils/formatUtils';
import { getCollectedPremium, getPolicyPaymentStatus } from '../utils/policyFinancials';

interface ClientsViewProps {
  clients: Client[];
  policies: Policy[];
  documents?: DocumentItem[];
  claims: Claim[];
  users: UserAccount[];
  searchQuery?: string;
  sidebarExpanded?: boolean;
  onAddClient: (newClient: Client) => void | Promise<void>;
  onUpdateClient: (updatedClient: Client) => void;
  onNavigateTab: (tab: string) => void;
  onCreatePolicy?: (client: Client) => void;
  onCreateClaim?: (client: Client) => void;
}

type ClientDisplayStatus = 'Active' | 'Pending' | 'Inactive' | 'Suspended';
type ClientDetailTab = 'overview' | 'status' | 'policy-summary' | 'claim-summary' | 'policies' | 'claims';

const getClientDisplayStatus = (status: Client['status']): ClientDisplayStatus => {
  if (status === 'Active') return 'Active';
  if (status === 'Inactive') return 'Inactive';
  if (status === 'Suspended') return 'Suspended';
  return 'Pending';
};

const statusBadgeClasses: Record<ClientDisplayStatus, string> = {
  Active: 'border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100',
  Pending: 'border-amber-200 bg-amber-50 text-amber-700 hover:bg-amber-100',
  Inactive: 'border-slate-200 bg-slate-100 text-slate-600 hover:bg-slate-200',
  Suspended: 'border-rose-200 bg-rose-50 text-rose-700 hover:bg-rose-100',
};

const formatDate = (value?: string) => {
  if (!value) return 'Not recorded';
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? 'Not recorded'
    : date.toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' });
};

const parseCsv = (text: string): string[][] => {
  const rows: string[][] = [];
  let row: string[] = [];
  let value = '';
  let quoted = false;
  const input = text.replace(/^\uFEFF/, '');

  for (let i = 0; i < input.length; i += 1) {
    const char = input[i];
    if (char === '"' && quoted && input[i + 1] === '"') {
      value += '"';
      i += 1;
    } else if (char === '"') {
      quoted = !quoted;
    } else if (char === ',' && !quoted) {
      row.push(value.trim());
      value = '';
    } else if ((char === '\n' || char === '\r') && !quoted) {
      if (char === '\r' && input[i + 1] === '\n') i += 1;
      row.push(value.trim());
      if (row.some((cell) => cell.length > 0)) rows.push(row);
      row = [];
      value = '';
    } else {
      value += char;
    }
  }

  row.push(value.trim());
  if (row.some((cell) => cell.length > 0)) rows.push(row);
  return rows;
};

const normalizeCsvHeader = (header: string) => header.toLowerCase().replace(/[^a-z0-9]/g, '');

const parseXlsx = (buffer: ArrayBuffer): string[][] => {
  const files = unzipSync(new Uint8Array(buffer));
  const readXml = (path: string) => {
    const content = files[path];
    return content ? new TextDecoder().decode(content) : null;
  };
  const parseXml = (content: string) => {
    const xml = new DOMParser().parseFromString(content, 'application/xml');
    if (xml.querySelector('parsererror')) throw new Error('Invalid Excel workbook XML');
    return xml;
  };

  const workbookText = readXml('xl/workbook.xml');
  const relationshipsText = readXml('xl/_rels/workbook.xml.rels');
  const sharedStringsText = readXml('xl/sharedStrings.xml');
  const sharedStrings = sharedStringsText
    ? Array.from(parseXml(sharedStringsText).querySelectorAll('sst > si')).map((item) => item.textContent || '')
    : [];
  const columnIndex = (reference: string) => [...reference.replace(/[0-9]/g, '').toUpperCase()]
    .reduce((value, letter) => value * 26 + letter.charCodeAt(0) - 64, 0) - 1;
  const readWorksheet = (path: string) => {
    const worksheetText = readXml(path);
    if (!worksheetText) return null;
    return Array.from(parseXml(worksheetText).querySelectorAll('sheetData > row')).map((rowElement) => {
      const cells: string[] = [];
      Array.from(rowElement.children).forEach((cell) => {
        const index = columnIndex(cell.getAttribute('r') || 'A1');
        const raw = cell.querySelector('v')?.textContent || '';
        const type = cell.getAttribute('t');
        cells[index] = type === 's'
          ? (sharedStrings[Number(raw)] || '')
          : type === 'inlineStr'
            ? (cell.querySelector('is')?.textContent || '')
            : raw;
      });
      return cells;
    });
  };
  const normalizePath = (target: string) => {
    const path = target.startsWith('/') ? target.slice(1) : `xl/${target}`;
    const parts: string[] = [];
    path.split('/').forEach((part) => {
      if (!part || part === '.') return;
      if (part === '..') parts.pop();
      else parts.push(part);
    });
    return parts.join('/');
  };

  if (workbookText && relationshipsText) {
    const workbook = parseXml(workbookText);
    const relationships = parseXml(relationshipsText);
    const relationshipEntries = Array.from(relationships.querySelectorAll('Relationship'));
    const sheets = Array.from(workbook.querySelectorAll('sheets > sheet')).map((sheet) => {
      const relationshipId = sheet.getAttribute('r:id') || sheet.getAttributeNS(
        'http://schemas.openxmlformats.org/officeDocument/2006/relationships',
        'id',
      );
      const target = relationshipEntries.find((item) => item.getAttribute('Id') === relationshipId)?.getAttribute('Target');
      return target ? {
        name: normalizeCsvHeader(sheet.getAttribute('name') || ''),
        rows: readWorksheet(normalizePath(target)),
      } : null;
    }).filter((sheet): sheet is { name: string; rows: string[][] } => Boolean(sheet?.rows));

    const clientsSheet = sheets.find((sheet) => sheet.name === 'clients');
    if (clientsSheet) return clientsSheet.rows;
    const clientNameHeaders = ['companyname', 'companyclientname', 'clientname', 'name', 'company'];
    const tableSheet = sheets.find((sheet) =>
      sheet.rows[0]?.some((header) => clientNameHeaders.includes(normalizeCsvHeader(header || '')))
    );
    if (tableSheet) return tableSheet.rows;
    if (sheets[0]) return sheets[0].rows;
  }

  const worksheetPath = Object.keys(files).find((path) => /^xl\/worksheets\/sheet\d+\.xml$/.test(path));
  const fallbackRows = worksheetPath ? readWorksheet(worksheetPath) : null;
  if (fallbackRows) return fallbackRows;
  throw new Error('The Excel workbook does not contain a readable worksheet');
};

const parseImportedDate = (value: string): string | null => {
  const raw = value.trim();
  if (!raw) return null;
  const serial = Number(raw);
  if (Number.isFinite(serial) && serial >= 20000 && serial <= 100000) {
    return new Date(Date.UTC(1899, 11, 30) + Math.round(serial * 86400000)).toISOString().slice(0, 10);
  }
  const parsed = new Date(raw);
  return Number.isNaN(parsed.getTime()) ? null : parsed.toISOString().slice(0, 10);
};

interface ClientDetailsPageProps {
  client: Client;
  view: ClientDetailTab;
  isFullPage?: boolean;
  policies: Policy[];
  claims: Claim[];
  users: UserAccount[];
  onClose: () => void;
  onChangeView: (view: ClientDetailTab) => void;
  onEdit: () => void;
  onCreatePolicy?: (client: Client) => void;
  onCreateClaim?: (client: Client) => void;
}

const ClientDetailsPage: React.FC<ClientDetailsPageProps> = ({
  client,
  view,
  isFullPage = false,
  policies,
  claims,
  users,
  onClose,
  onChangeView,
  onEdit,
  onCreatePolicy,
  onCreateClaim,
}) => {
  const clientPolicies = policies.filter((policy) => policy.clientId === client.id);
  const clientClaims = claims.filter((claim) => claim.clientId === client.id);
  const displayStatus = getClientDisplayStatus(client.status);
  const officer = users.find((user) => user.id === client.relationshipOfficerId);
  const canCreateClaim = clientPolicies.some((policy) => getCollectedPremium(policy) > 0);
  const sectionTabs: readonly [ClientDetailTab, string][] = isFullPage
    ? [['overview', 'Overview'], ['policies', 'Policies'], ['claims', 'Claims']]
    : [['overview', 'Overview'], ['status', 'Status'], ['policies', 'Policies'], ['claims', 'Claims']];
  const isRecordDetailsModal = !isFullPage && ['policy-summary', 'claim-summary'].includes(view);
  const isCategoryModal = !isFullPage && ['policy-summary', 'claim-summary', 'policies', 'claims'].includes(view);
  const categoryModalTitle = view === 'policy-summary'
    ? 'Policy summary'
    : view === 'claim-summary'
      ? 'Claims summary'
      : view === 'policies'
        ? 'Policies'
        : 'Claims';
  const activeSectionTab = (tab: ClientDetailTab) => view === tab
    || (tab === 'policies' && view === 'policy-summary')
    || (tab === 'claims' && view === 'claim-summary');

  useEffect(() => {
    if (isFullPage) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [isFullPage, onClose]);

  const renderPolicyDetails = (policy: Policy, inCard = false) => (
    <dl className={inCard
      ? 'mt-3 flex flex-nowrap gap-x-3 overflow-x-auto border-t border-slate-100 pt-3'
      : 'mt-4 grid grid-cols-1 gap-3 rounded-xl border border-slate-200 bg-slate-50 p-4 sm:grid-cols-2'}>
      <InfoItem compact={inCard} inline={inCard} label="Policy number" value={policy.policyNumber} />
      <InfoItem compact={inCard} inline={inCard} label="Policy type" value={policy.riskType} />
      <InfoItem compact={inCard} inline={inCard} label="Insurance provider" value={policy.insuranceCompany} />
      <InfoItem compact={inCard} inline={inCard} label="Policy status" value={policy.status} />
      <InfoItem compact={inCard} inline={inCard} label="Start date" value={formatDate(policy.effectiveDate)} />
      <InfoItem compact={inCard} inline={inCard} label="Expiry date" value={formatDate(policy.expirationDate)} />
      <InfoItem compact={inCard} inline={inCard} label="Premium amount" value={formatAccounting(policy.annualPremium, `${policy.currency || 'GHS'} `)} />
      <InfoItem compact={inCard} inline={inCard} label="Coverage limit" value={policy.coverageLimit || 'Not recorded'} />
    </dl>
  );

  const renderClaimDetails = (claim: Claim, inCard = false) => (
    <dl className={inCard
      ? 'mt-3 flex flex-nowrap gap-x-3 overflow-x-auto border-t border-slate-100 pt-3'
      : 'mt-4 grid grid-cols-1 gap-3 rounded-xl border border-slate-200 bg-slate-50 p-4 sm:grid-cols-2'}>
      <InfoItem compact={inCard} inline={inCard} label="Claim reference" value={claim.claimNumber} />
      <InfoItem compact={inCard} inline={inCard} label="Policy" value={claim.policyNumber || 'Not recorded'} />
      <InfoItem compact={inCard} inline={inCard} label="Claim type" value={claim.riskType} />
      <InfoItem compact={inCard} inline={inCard} label="Claim status" value={claim.status} />
      <InfoItem compact={inCard} inline={inCard} label="Date reported" value={formatDate(claim.filedDate)} />
      <InfoItem compact={inCard} inline={inCard} label="Claim amount" value={formatAccounting(claim.claimedAmount, 'GHS ')} />
      <div className={inCard ? 'w-max flex-none' : 'sm:col-span-2'}>
        <InfoItem compact={inCard} inline={inCard} label="Description" value={claim.lossDescription || claim.title || 'No description provided.'} />
      </div>
    </dl>
  );

  const DetailsContainer = isFullPage ? 'div' : motion.div;
  const detailsMotionProps = isFullPage ? {} : {
    initial: { x: '100%' },
    animate: { x: 0 },
    exit: { x: '100%' },
    transition: { duration: 0.4, ease: [0.22, 1, 0.36, 1] as const },
  };
  const detailsContent = (
    <DetailsContainer {...detailsMotionProps} className={isFullPage ? 'space-y-4' : 'fixed inset-0 z-[70] flex justify-end animate-in fade-in duration-200'}>
      {!isFullPage && (
        <button
          type="button"
          aria-label="Close client dialog"
          onClick={onClose}
          className="absolute inset-0 bg-slate-950/60 backdrop-blur-[2px]"
        />
      )}
      <section
        role={isFullPage ? undefined : 'dialog'}
        aria-modal={isFullPage ? undefined : 'true'}
        aria-labelledby="client-profile-title"
        className={isFullPage
          ? 'w-full'
          : isRecordDetailsModal
            ? ['claim-summary', 'policy-summary'].includes(view)
              ? 'relative flex h-full w-full max-w-[1100px] flex-col overflow-hidden bg-white shadow-2xl sm:w-[min(90vw,1100px)]'
              : 'relative flex h-full w-full max-w-[480px] flex-col overflow-hidden bg-white shadow-2xl sm:w-[min(42vw,480px)]'
            : 'relative h-full w-full max-w-[600px] overflow-y-auto bg-slate-50 p-4 shadow-2xl sm:w-[min(50vw,600px)] sm:p-6'}
      >
      <main className={isRecordDetailsModal ? 'flex min-h-0 flex-1 flex-col font-sans' : 'space-y-4 font-sans'}>
        {isRecordDetailsModal ? (
          <header className="flex shrink-0 items-center justify-between gap-4 border-b border-slate-100 px-5 py-5 sm:px-7">
            <div className="min-w-0">
              <p className="type-support font-medium uppercase tracking-wide text-slate-500">
                {view === 'policy-summary' ? 'Policy summary' : 'Claim summary'}
              </p>
              <h1 id="client-profile-title" className="type-modal-title mt-1 truncate text-slate-900">
                {view === 'policy-summary'
                  ? clientPolicies.length === 1 ? 'Policy summary' : `${clientPolicies.length} Policies`
                  : clientClaims.length === 1 ? clientClaims[0].claimNumber || 'Claim details' : `${clientClaims.length} Claims`}
              </h1>
              <p className="mt-1 truncate text-xs text-slate-500">{client.companyName || client.name}</p>
            </div>
            <button
              type="button"
              aria-label="Close client records"
              onClick={onClose}
              className="rounded-lg p-2 text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-700"
            >
              <X className="h-5 w-5" />
            </button>
          </header>
        ) : isCategoryModal ? (
          <header className="flex items-center justify-between gap-4 rounded-xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
            <div className="min-w-0">
              <p className="type-support font-medium uppercase tracking-wide text-slate-500">{categoryModalTitle}</p>
              <h1 id="client-profile-title" className="type-modal-title mt-1 truncate text-slate-900">{client.companyName || client.name}</h1>
              <p className="mt-1 text-xs text-slate-500">{client.clientType || 'Corporate'}</p>
            </div>
            <button
              type="button"
              aria-label="Close client records"
              onClick={onClose}
              className="rounded-lg p-2 text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-700"
            >
              <X className="h-5 w-5" />
            </button>
          </header>
        ) : (
          <header className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
          <button
            type="button"
            onClick={onClose}
            className="mb-3 inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs font-medium text-slate-600 transition hover:bg-slate-100 hover:text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-700"
          >
            <ChevronLeft className="h-4 w-4" />
            Back to clients
          </button>
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="min-w-0">
              <div className="mt-0.5 flex flex-wrap items-center gap-2">
              <h1 id="client-profile-title" className="type-page-title break-words text-slate-900">{client.companyName || client.name}</h1>
                <span className={`inline-flex rounded-full border px-2 py-0.5 text-[11px] font-semibold ${statusBadgeClasses[displayStatus]}`}>
                  {displayStatus}
                </span>
              </div>
            </div>
            <button
              type="button"
              onClick={onEdit}
              className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-700"
            >
              Edit client profile
            </button>
          </div>
          <dl className="mt-4 grid grid-cols-2 gap-x-4 gap-y-3 border-t border-slate-200 pt-4 sm:grid-cols-3 sm:gap-y-4 lg:grid-cols-4">
            <InfoItem compact label="Client type" value={client.clientType || 'Corporate'} />
            <InfoItem compact label="Client identifier" value={client.id} />
            <InfoItem compact label="Primary contact" value={client.primaryContact || 'Not recorded'} />
            <InfoItem compact label="Relationship officer" value={officer?.name || 'Not assigned'} />
            <InfoItem compact label="Industry" value={client.industry || 'Not recorded'} />
            <InfoItem compact label="Tax / registration ID" value={client.ein || 'Not recorded'} />
            <InfoItem compact label="Email" value={client.email || 'Not recorded'} />
            <InfoItem compact label="Phone" value={client.phone || 'Not recorded'} />
            <InfoItem compact label="Address" value={client.address || 'Not recorded'} />
            <InfoItem compact label="Location" value={client.location || 'Not recorded'} />
            <InfoItem compact label="Risk profile" value={client.riskProfile} />
            <InfoItem compact label="Preferred contact channel" value={client.preferredChannel} />
            <InfoItem compact label="Onboarding step" value={`${client.onboardingStep} of 5`} />
            <InfoItem compact label="Account created" value={formatDate(client.createdAt)} />
            <InfoItem
              compact
              label={client.statusUpdatedAt ? 'Status last updated' : 'Last recorded status date'}
              value={formatDate(client.statusUpdatedAt || client.createdAt)}
            />
            <InfoItem compact label="Annual revenue" value={formatAccounting(client.annualRevenue, 'GHS ')} />
            <InfoItem compact label="Employee count" value={String(client.employeeCount)} />
            <InfoItem compact label="Policies" value={String(clientPolicies.length)} />
            <InfoItem compact label="Claims" value={String(clientClaims.length)} />
            <InfoItem
              compact
              label="Total policy premium"
              value={formatAccounting(clientPolicies.reduce((total, policy) => total + policy.annualPremium, 0), 'GHS ')}
            />
            <div className="col-span-2 sm:col-span-3 lg:col-span-4">
              <InfoItem compact label="Account notes" value={client.notes || 'No notes recorded.'} />
            </div>
          </dl>
          <nav className="mt-4 flex flex-wrap gap-1 border-b border-slate-200" aria-label="Client sections">
            {sectionTabs.map(([tab, label]) => (
              <button
                key={tab}
                type="button"
                aria-current={activeSectionTab(tab) ? 'page' : undefined}
                onClick={() => onChangeView(tab)}
                className={`border-b-2 px-3 py-2 text-xs font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-700 ${
                  activeSectionTab(tab)
                    ? 'border-teal-700 text-teal-700'
                    : 'border-transparent text-slate-500 hover:border-slate-300 hover:text-slate-800'
                }`}
              >
                {label}
              </button>
            ))}
          </nav>
          </header>
        )}

        {isRecordDetailsModal ? (
          <div className="min-h-0 flex-1 overflow-y-auto p-5 sm:p-7">
            {view === 'policy-summary' && (clientPolicies.length === 0 ? (
              <EmptyState title="No policies found" description="This client does not have any policies on record." />
            ) : (
              <div className="overflow-x-auto rounded-xl border border-slate-200">
                <table className="w-full min-w-[640px] border-collapse text-left" aria-label={`Policy summary for ${client.companyName || client.name}`}>
                  <thead>
                    <tr className="border-b border-slate-200 bg-slate-50">
                      <th scope="col" className="whitespace-nowrap px-4 py-3 text-xs font-semibold text-slate-700">Policy number</th>
                      <th scope="col" className="whitespace-nowrap px-4 py-3 text-xs font-semibold text-slate-700">Policy type</th>
                      <th scope="col" className="whitespace-nowrap px-4 py-3 text-xs font-semibold text-slate-700">Insurance provider</th>
                      <th scope="col" className="whitespace-nowrap px-4 py-3 text-right text-xs font-semibold text-slate-700">Premium amount</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {clientPolicies.map((policy) => (
                      <tr key={policy.id} className="text-sm text-slate-800 hover:bg-slate-50/70">
                        <td className="whitespace-nowrap px-4 py-3 font-medium">{policy.policyNumber || 'Not recorded'}</td>
                        <td className="whitespace-nowrap px-4 py-3">{policy.riskType}</td>
                        <td className="whitespace-nowrap px-4 py-3">{policy.insuranceCompany}</td>
                        <td className="whitespace-nowrap px-4 py-3 text-right">{formatAccounting(policy.annualPremium, `${policy.currency || 'GHS'} `)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ))}
            {view === 'claim-summary' && (clientClaims.length === 0 ? (
              <EmptyState title="No claims found" description="This client does not have any claims on record." />
            ) : (
              <div className="overflow-x-auto rounded-xl border border-slate-200">
                <table className="w-full min-w-[640px] border-collapse text-left" aria-label={`Claims summary for ${client.companyName || client.name}`}>
                  <thead>
                    <tr className="border-b border-slate-200 bg-slate-50">
                      <th scope="col" className="whitespace-nowrap px-4 py-3 text-xs font-semibold text-slate-700">Claim reference</th>
                      <th scope="col" className="whitespace-nowrap px-4 py-3 text-xs font-semibold text-slate-700">Claim type</th>
                      <th scope="col" className="whitespace-nowrap px-4 py-3 text-xs font-semibold text-slate-700">Claim status</th>
                      <th scope="col" className="whitespace-nowrap px-4 py-3 text-xs font-semibold text-slate-700">Date reported</th>
                      <th scope="col" className="whitespace-nowrap px-4 py-3 text-right text-xs font-semibold text-slate-700">Claim amount</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {clientClaims.map((claim) => (
                      <tr key={claim.id} className="text-sm text-slate-800 hover:bg-slate-50/70">
                        <td className="whitespace-nowrap px-4 py-3 font-medium">{claim.claimNumber || 'Not recorded'}</td>
                        <td className="whitespace-nowrap px-4 py-3">{claim.riskType}</td>
                        <td className="whitespace-nowrap px-4 py-3">{claim.status}</td>
                        <td className="whitespace-nowrap px-4 py-3">{formatDate(claim.filedDate)}</td>
                        <td className="whitespace-nowrap px-4 py-3 text-right">{formatAccounting(claim.claimedAmount, 'GHS ')}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ))}
          </div>
        ) : (
        <section className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
          {view === 'overview' && (
            <section aria-label="Client overview">
              <h2 className="text-sm font-semibold text-slate-900">Account overview</h2>
              <p className="mt-1 text-sm text-slate-600">Summary of this client’s relationship and current portfolio.</p>
              <dl className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-3">
                <InfoItem label="Policies" value={String(clientPolicies.length)} />
                <InfoItem label="Claims" value={String(clientClaims.length)} />
                <InfoItem
                  label="Total policy premium"
                  value={formatAccounting(clientPolicies.reduce((total, policy) => total + policy.annualPremium, 0), 'GHS ')}
                />
              </dl>
              <div className="mt-3">
                <InfoItem label="Account notes" value={client.notes || 'No notes recorded.'} />
              </div>
            </section>
          )}
          {view === 'status' && (
            <section aria-label="Client status details">
              <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
                <p className="text-xs font-medium uppercase tracking-wide text-slate-500">Current relationship status</p>
                <span className={`mt-2 inline-flex items-center rounded-full border px-2.5 py-1 text-xs font-semibold ${statusBadgeClasses[displayStatus]}`}>
                  {displayStatus}
                </span>
                <p className="mt-3 text-sm leading-6 text-slate-600">
                  {displayStatus === 'Active' && 'This client account is active and available for ongoing policy and claims servicing.'}
                  {displayStatus === 'Pending' && 'This account is in onboarding or review and may require follow-up before servicing is complete.'}
                  {displayStatus === 'Inactive' && 'This client relationship is inactive. Review the account before initiating new business.'}
                  {displayStatus === 'Suspended' && 'This account is temporarily suspended. Contact the relationship officer before making changes.'}
                </p>
              </div>
              <dl className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
                <InfoItem label="Client type" value={client.clientType || 'Corporate'} />
                <InfoItem label="Relationship officer" value={officer?.name || 'Not assigned'} />
                <InfoItem label="Email" value={client.email || 'Not recorded'} />
                <InfoItem label="Phone" value={client.phone || 'Not recorded'} />
                <InfoItem label="Industry" value={client.industry || 'Not recorded'} />
                <InfoItem label="Location" value={client.location || 'Not recorded'} />
                <InfoItem label="Client identifier" value={client.ein || client.id} />
                <InfoItem
                  label={client.statusUpdatedAt ? 'Status last updated' : 'Account created (last recorded date)'}
                  value={formatDate(client.statusUpdatedAt || client.createdAt)}
                />
              </dl>
            </section>
          )}
          {view === 'policies' && (
            <section>
              {isCategoryModal && (
                <button
                  type="button"
                  onClick={() => onChangeView('policy-summary')}
                  className="mb-3 rounded-lg px-2 py-1 text-xs font-medium text-slate-600 transition hover:bg-slate-100 hover:text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-400"
                >
                  Back to policy summary
                </button>
              )}
              <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
                <p className="text-sm text-slate-600">
                  <strong className="font-semibold text-slate-900">{clientPolicies.length}</strong>
                  {' '}policy{clientPolicies.length === 1 ? '' : 'ies'} associated with this client.
                </p>
                {isFullPage && onCreatePolicy && (
                  <button
                    type="button"
                    onClick={() => onCreatePolicy(client)}
                    className="inline-flex items-center gap-2 rounded-xl bg-teal-700 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-teal-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-700 focus-visible:ring-offset-2"
                  >
                    <Plus className="h-4 w-4" />
                    New Policy
                  </button>
                )}
              </div>
              <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white">
                  <Table className="w-full min-w-[820px] border-collapse text-left" aria-label={`Policies for ${client.companyName || client.name}`}>
                    <TableHead>
                      <TableRow className="border-b border-slate-200 bg-slate-50">
                        <TableHeader scope="col" className="whitespace-nowrap px-4 py-3 text-xs font-semibold text-slate-700">Policy number</TableHeader>
                        <TableHeader scope="col" className="whitespace-nowrap px-4 py-3 text-xs font-semibold text-slate-700">Policy type</TableHeader>
                        <TableHeader scope="col" className="whitespace-nowrap px-4 py-3 text-xs font-semibold text-slate-700">Insurance provider</TableHeader>
                        <TableHeader scope="col" className="whitespace-nowrap px-4 py-3 text-right text-xs font-semibold text-slate-700">Premium</TableHeader>
                        <TableHeader scope="col" className="whitespace-nowrap px-4 py-3 text-xs font-semibold text-slate-700">Policy status</TableHeader>
                        <TableHeader scope="col" className="whitespace-nowrap px-4 py-3 text-xs font-semibold text-slate-700">Payment status</TableHeader>
                      </TableRow>
                    </TableHead>
                    <TableBody className="divide-y divide-slate-100">
                      {clientPolicies.length === 0 ? (
                        <TableRow><TableCell colSpan={6} className="px-4 py-8 text-center text-sm text-slate-500">No policies found for this client.</TableCell></TableRow>
                      ) : clientPolicies.map((policy) => (
                        <TableRow key={policy.id} className="text-sm text-slate-800 hover:bg-slate-50/70">
                          <TableCell className="whitespace-nowrap px-4 py-3 font-medium">{policy.policyNumber || 'Policy number unavailable'}</TableCell>
                          <TableCell className="whitespace-nowrap px-4 py-3">{policy.riskType}</TableCell>
                          <TableCell className="whitespace-nowrap px-4 py-3">{policy.insuranceCompany}</TableCell>
                          <TableCell className="whitespace-nowrap px-4 py-3 text-right">{formatAccounting(policy.annualPremium, `${policy.currency || 'GHS'} `)}</TableCell>
                          <TableCell className="whitespace-nowrap px-4 py-3">{policy.status}</TableCell>
                          <TableCell className="px-4 py-3">
                            <div className="flex flex-col items-start text-xs">
                              {getCollectedPremium(policy) > 0 && <span className="font-medium text-slate-800">{formatAccounting(getCollectedPremium(policy), `${policy.currency || 'GHS'} `)}</span>}
                              <span className="text-slate-600">{getPolicyPaymentStatus(policy) === 'Paid' ? 'Fully Paid' : getPolicyPaymentStatus(policy)}</span>
                            </div>
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
              </div>
            </section>
          )}

          {view === 'claims' && (
            <section>
              {isCategoryModal && (
                <button
                  type="button"
                  onClick={() => onChangeView('claim-summary')}
                  className="mb-3 rounded-lg px-2 py-1 text-xs font-medium text-slate-600 transition hover:bg-slate-100 hover:text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-400"
                >
                  Back to claims summary
                </button>
              )}
              <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
                <p className="text-sm text-slate-600">
                  <strong className="font-semibold text-slate-900">{clientClaims.length}</strong>
                  {' '}claim{clientClaims.length === 1 ? '' : 's'} associated with this client.
                </p>
                {isFullPage && onCreateClaim && (
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      disabled={!canCreateClaim}
                      title={canCreateClaim ? undefined : 'A paid policy is required to file a claim.'}
                      onClick={() => onCreateClaim(client)}
                      className="inline-flex items-center gap-2 rounded-xl bg-teal-700 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-teal-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-700 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:bg-slate-300 disabled:text-slate-600"
                    >
                      <Plus className="h-4 w-4" />
                      New Claim
                    </button>
                    {!canCreateClaim && <span className="text-xs text-slate-500">Requires a paid policy</span>}
                  </div>
                )}
              </div>
              <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white">
                  <Table className="w-full min-w-[820px] border-collapse text-left" aria-label={`Claims for ${client.companyName || client.name}`}>
                    <TableHead>
                      <TableRow className="border-b border-slate-200 bg-slate-50">
                        <TableHeader scope="col" className="whitespace-nowrap px-4 py-3 text-xs font-semibold text-slate-700">Claim reference</TableHeader>
                        <TableHeader scope="col" className="whitespace-nowrap px-4 py-3 text-xs font-semibold text-slate-700">Policy</TableHeader>
                        <TableHeader scope="col" className="whitespace-nowrap px-4 py-3 text-xs font-semibold text-slate-700">Claim type</TableHeader>
                        <TableHeader scope="col" className="whitespace-nowrap px-4 py-3 text-xs font-semibold text-slate-700">Claim status</TableHeader>
                        <TableHeader scope="col" className="whitespace-nowrap px-4 py-3 text-xs font-semibold text-slate-700">Date reported</TableHeader>
                        <TableHeader scope="col" className="whitespace-nowrap px-4 py-3 text-right text-xs font-semibold text-slate-700">Claim amount</TableHeader>
                        <TableHeader scope="col" className="whitespace-nowrap px-4 py-3 text-right text-xs font-semibold text-slate-700">Settled amount</TableHeader>
                      </TableRow>
                    </TableHead>
                    <TableBody className="divide-y divide-slate-100">
                      {clientClaims.length === 0 ? (
                        <TableRow><TableCell colSpan={7} className="px-4 py-8 text-center text-sm text-slate-500">No claims found for this client.</TableCell></TableRow>
                      ) : clientClaims.map((claim) => (
                        <TableRow key={claim.id} className="text-sm text-slate-800 hover:bg-slate-50/70">
                          <TableCell className="whitespace-nowrap px-4 py-3 font-medium">{claim.claimNumber || 'Claim reference unavailable'}</TableCell>
                          <TableCell className="whitespace-nowrap px-4 py-3">{claim.policyNumber || 'Not recorded'}</TableCell>
                          <TableCell className="whitespace-nowrap px-4 py-3">{claim.riskType}</TableCell>
                          <TableCell className="whitespace-nowrap px-4 py-3">{claim.status}</TableCell>
                          <TableCell className="whitespace-nowrap px-4 py-3">{formatDate(claim.filedDate)}</TableCell>
                          <TableCell className="whitespace-nowrap px-4 py-3 text-right">{formatAccounting(claim.claimedAmount, 'GHS ')}</TableCell>
                          <TableCell className="whitespace-nowrap px-4 py-3 text-right">{claim.settledAmount == null ? '—' : formatAccounting(claim.settledAmount, 'GHS ')}</TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
              </div>
            </section>
          )}
        </section>
        )}
      </main>
      </section>
    </DetailsContainer>
  );
  return isFullPage ? detailsContent : createPortal(detailsContent, document.body);
};

const InfoItem: React.FC<{ label: string; value: string; compact?: boolean; inline?: boolean }> = ({
  label,
  value,
  compact = false,
  inline = false,
}) => (
  <div className={`${compact ? inline ? 'flex w-max flex-none items-baseline justify-start gap-1.5 py-0.5' : 'min-w-0 py-1' : 'min-w-0 rounded-lg bg-slate-50 px-3 py-2.5'}`}>
    <dt className={`type-helper font-medium uppercase tracking-wide text-slate-500 ${compact ? 'text-[9px] leading-3' : ''} ${inline ? 'shrink-0 whitespace-nowrap' : ''}`}>{label}</dt>
    <dd title={inline ? value : undefined} className={`type-table-body break-words text-slate-800 ${compact ? 'mt-0.5 text-xs font-semibold leading-4' : 'mt-1'} ${inline ? 'mt-0 min-w-0 truncate text-left whitespace-nowrap' : ''}`}>{value}</dd>
  </div>
);

const EmptyState: React.FC<{ title: string; description: string }> = ({ title, description }) => (
  <div className="rounded-xl border border-dashed border-slate-300 bg-slate-50 px-5 py-10 text-center">
    <FileText className="mx-auto h-7 w-7 text-slate-400" aria-hidden="true" />
    <h3 className="type-subsection-heading mt-3 text-slate-800">{title}</h3>
    <p className="type-support mt-1 text-slate-500">{description}</p>
  </div>
);

export const ClientsView: React.FC<ClientsViewProps> = ({
  clients,
  policies,
  claims,
  users,
  searchQuery,
  sidebarExpanded = false,
  onAddClient,
  onUpdateClient,
  onNavigateTab,
  onCreatePolicy,
  onCreateClaim,
}) => {
  const [searchTerm, setSearchTerm] = useState(searchQuery || '');
  const [filterType, setFilterType] = useState('all');
  const [filterStatus, setFilterStatus] = useState('all');
  const [currentPage, setCurrentPage] = useState(1);
  const [itemsPerPage, setItemsPerPage] = useState(10);
  const importInputRef = useRef<HTMLInputElement>(null);
  const [importFeedback, setImportFeedback] = useState<string | null>(null);
  const [activeClientModal, setActiveClientModal] = useState<{
    client: Client;
    view: ClientDetailTab;
  } | null>(null);
  const [clientActionMenu, setClientActionMenu] = useState<{ client: Client; top: number; left: number } | null>(null);
  const [activeClientPage, setActiveClientPage] = useState<{
    client: Client;
    view: ClientDetailTab;
  } | null>(null);
  const [clientBeingEdited, setClientBeingEdited] = useState<Client | null>(null);
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);

  useEffect(() => {
    if (searchQuery !== undefined) setSearchTerm(searchQuery);
  }, [searchQuery]);

  const filteredClients = useMemo(() => {
    const query = searchTerm.trim().toLowerCase();
    return clients.filter((client) => {
      const searchableValues = [
        client.companyName || client.name,
        client.name,
        client.id,
        client.primaryContact,
        client.ein,
        client.email,
        client.phone,
        client.industry,
        client.location,
        client.address,
        client.clientType,
        client.notes,
      ];
      const matchesSearch = !query || searchableValues.some((value) => value?.toLowerCase().includes(query));
      const matchesStatus = filterStatus === 'all' || getClientDisplayStatus(client.status) === filterStatus;
      const matchesType = filterType === 'all' || client.clientType === filterType;
      return matchesSearch && matchesStatus && matchesType;
    }).sort((a, b) => {
      const aTime = Date.parse(a.createdAt || '') || 0;
      const bTime = Date.parse(b.createdAt || '') || 0;
      return bTime - aTime || (a.companyName || a.name).localeCompare(b.companyName || b.name);
    });
  }, [clients, searchTerm, filterStatus, filterType]);

  useEffect(() => {
    setCurrentPage(1);
  }, [searchTerm, filterStatus, filterType]);

  const totalPages = Math.ceil(filteredClients.length / itemsPerPage) || 1;
  useEffect(() => {
    if (currentPage > totalPages) setCurrentPage(totalPages);
  }, [currentPage, totalPages]);

  const paginatedClients = useMemo(() => {
    const start = (currentPage - 1) * itemsPerPage;
    return filteredClients.slice(start, start + itemsPerPage);
  }, [filteredClients, currentPage, itemsPerPage]);
  const hasActiveFilters = searchTerm !== '' || filterType !== 'all' || filterStatus !== 'all';

  const resetFilters = () => {
    setSearchTerm('');
    setFilterType('all');
    setFilterStatus('all');
    setCurrentPage(1);
  };

  const handleImportClients = async (file?: File) => {
    if (!file) return;
    setImportFeedback(null);
    try {
      const rows = file.name.toLowerCase().endsWith('.xlsx')
        ? parseXlsx(await file.arrayBuffer())
        : parseCsv(await file.text());
      if (rows.length < 2) {
        setImportFeedback('The selected sheet has no client rows to import.');
        return;
      }

      const headers = rows[0].map(normalizeCsvHeader);
      const clientNameHeaders = ['companyname', 'companyclientname', 'clientname', 'name', 'company'];
      const findColumn = (...names: string[]) => headers.findIndex((header) => names.includes(header));
      if (findColumn(...clientNameHeaders) < 0) {
        setImportFeedback('Add a Name or Company Name column to the client sheet, then try again.');
        return;
      }

      const read = (cells: string[], ...names: string[]) => {
        const index = findColumn(...names);
        return index >= 0 ? (cells[index] || '').trim() : '';
      };
      const existingEmails = new Set(clients.map((client) => client.email?.trim().toLowerCase()).filter(Boolean));
      const seenEmails = new Set(existingEmails);
      let imported = 0;
      let skipped = 0;
      let skippedLeads = 0;
      let failed = 0;

      for (const [index, cells] of rows.slice(1).entries()) {
        const companyName = read(cells, ...clientNameHeaders);
        const email = read(cells, 'email', 'emailaddress', 'contactemail').toLowerCase();
        if (!companyName || (email && seenEmails.has(email))) {
          skipped += 1;
          continue;
        }

        const statusValue = normalizeCsvHeader(read(cells, 'status', 'clientstatus'));
        if (statusValue === 'lead' || statusValue === 'prospect') {
          skippedLeads += 1;
          continue;
        }
        const clientTypeValue = normalizeCsvHeader(read(cells, 'clienttype', 'type'));
        const riskValue = normalizeCsvHeader(read(cells, 'riskprofile', 'risklevel'));
        const channelValue = normalizeCsvHeader(read(cells, 'preferredchannel', 'channel'));
        const numberValue = (...names: string[]) => {
          const value = Number(read(cells, ...names).replace(/[^0-9.-]/g, ''));
          return Number.isFinite(value) ? value : 0;
        };
        const importedStatus: Client['status'] = statusValue === 'inactive' || statusValue === 'formerclient'
          ? 'Inactive'
          : statusValue === 'suspended'
            ? 'Suspended'
            : statusValue === 'onboarding'
              ? 'Onboarding'
              : statusValue === 'pendingreview' || statusValue === 'pending'
                ? 'Pending Review'
                : 'Active';
        const createdAt = parseImportedDate(read(cells, 'createdat', 'dateadded')) || new Date(Date.now() + index).toISOString();
        const client: Client = {
          id: `cli-import-${Date.now()}-${index}`,
          name: companyName,
          companyName,
          clientType: clientTypeValue.includes('individual') ? 'Individual' : 'Corporate',
          industry: read(cells, 'industry') || 'Commercial Business',
          ein: read(cells, 'ein', 'taxid', 'taxnumber'),
          email,
          phone: read(cells, 'phone', 'phonenumber', 'mobile'),
          address: read(cells, 'address', 'streetaddress'),
          location: read(cells, 'location', 'city'),
          relationshipOfficerId: read(cells, 'relationshipofficerid', 'officerid'),
          status: importedStatus,
          statusUpdatedAt: parseImportedDate(read(cells, 'statusupdatedat', 'laststatusupdate')) || createdAt,
          riskProfile: riskValue === 'lowrisk' ? 'Low Risk' : riskValue === 'highrisk' ? 'High Risk' : 'Medium Risk',
          preferredChannel: channelValue === 'sms' ? 'SMS' : channelValue === 'phone' ? 'Phone' : channelValue.includes('both') ? 'Both' : 'Email',
          onboardingStep: 5,
          createdAt,
          primaryContact: read(cells, 'primarycontact', 'contactname', 'contactperson') || companyName,
          annualRevenue: numberValue('annualrevenue', 'revenue'),
          employeeCount: numberValue('employeecount', 'employees'),
          notes: read(cells, 'notes', 'comments'),
          activePolicyCount: 0,
          totalAnnualPremium: 0,
        };

        try {
          await onAddClient(client);
          imported += 1;
          if (email) seenEmails.add(email);
        } catch (error) {
          console.error('Failed to import client row:', error);
          failed += 1;
        }
      }

      setImportFeedback(`Imported ${imported} client${imported === 1 ? '' : 's'}${skipped ? `; skipped ${skipped} blank or duplicate row${skipped === 1 ? '' : 's'}` : ''}${skippedLeads ? `; skipped ${skippedLeads} lead row${skippedLeads === 1 ? '' : 's'} (leads aren’t client records)` : ''}${failed ? `; ${failed} row${failed === 1 ? '' : 's'} failed to save` : ''}.`);
    } catch (error) {
      console.error('Unable to read client CSV:', error);
      setImportFeedback('Could not read that file. Please choose a valid CSV or Excel .xlsx file.');
    }
  };

  const closeClientModal = useCallback(() => setActiveClientModal(null), []);
  const closeClientPage = useCallback(() => setActiveClientPage(null), []);
  const handleSaveEditedClient = (updatedClient: Client) => {
    onUpdateClient(updatedClient);
    setClientBeingEdited(updatedClient);
  };
  return (
    <div className="relative space-y-6 font-sans">
      <input
        ref={importInputRef}
        type="file"
        accept=".csv,.xlsx,text/csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
        className="hidden"
        onChange={(event) => {
          void handleImportClients(event.currentTarget.files?.[0]);
          event.currentTarget.value = '';
        }}
      />

      {!activeClientPage && (
        <>
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="type-page-title  text-slate-900">Clients</h1>
          <p className="type-support text-slate-500">Manage your clients, policies, and claims from one place.</p>
        </div>
      </header>

      {importFeedback && <p role="status" className="text-sm text-slate-600">{importFeedback}</p>}

      <SearchFilterCard
        value={searchTerm}
        onChange={setSearchTerm}
        placeholder="Search by client name, ID, email, phone, or tax number..."
        ariaLabel="Search clients"
        variant="slate"
        className=""
        searchClassName="lg:w-[360px] lg:flex-none"
      >
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:w-[390px]">
            <FilterDropdown
              aria-label="Filter clients by status"
              options={[
                { value: 'all', label: 'All Statuses' },
                { value: 'Active', label: 'Active' },
                { value: 'Inactive', label: 'Inactive' },
                { value: 'Pending', label: 'Pending' },
                { value: 'Suspended', label: 'Suspended' },
              ]}
              value={filterStatus}
              onChange={setFilterStatus}
              storageKey="smartbroker.clients.status"
              className="!h-[42px]"
            />
            <FilterDropdown
              aria-label="Filter clients by type"
              options={[
                { value: 'all', label: 'All Client Types' },
                { value: 'Individual', label: 'Individual' },
                { value: 'Corporate', label: 'Corporate' },
              ]}
              value={filterType}
              onChange={setFilterType}
              storageKey="smartbroker.clients.type"
              className="!h-[42px]"
            />
          </div>
          <div className="flex flex-wrap justify-end gap-2 lg:ml-auto">
            {hasActiveFilters && (
              <button type="button" onClick={resetFilters} className="inline-flex items-center gap-1.5 rounded-lg px-2 py-1 font-medium text-slate-600 hover:bg-slate-100 hover:text-slate-900">
                <RotateCcw className="h-3.5 w-3.5" />
                Reset filters
              </button>
            )}
            <button
              type="button"
              onClick={() => importInputRef.current?.click()}
              title="Import clients from CSV or Excel"
              className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 shadow-sm transition hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
            >
              <Upload className="h-4 w-4" />
              Import
            </button>
            <button
              type="button"
              onClick={() => onNavigateTab('clients-onboard')}
              className="inline-flex items-center gap-2 rounded-xl bg-teal-700 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-teal-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-700 focus-visible:ring-offset-2"
            >
              <Plus className="h-4 w-4" />
              Add Client
            </button>
          </div>
      </SearchFilterCard>

      <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm" aria-label="Client directory">
        {filteredClients.length === 0 ? (
          <div className="px-6 py-16 text-center">
            <User className="mx-auto h-9 w-9 text-slate-300" aria-hidden="true" />
            <h2 className="mt-3 text-base font-semibold text-slate-800">
              {clients.length === 0 ? 'No clients yet' : 'No clients match your filters'}
            </h2>
            <p className="mt-1 text-sm text-slate-500">
              {clients.length === 0 ? 'Add a client to get started.' : 'Try a different search or reset your filters.'}
            </p>
            {hasActiveFilters && (
              <button type="button" onClick={resetFilters} className="mt-4 text-sm font-semibold text-teal-700 hover:text-teal-700">
                Clear search and filters
              </button>
            )}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <Table className="w-full min-w-[1180px] table-fixed border-collapse text-left">
              <TableHead>
                <TableRow className="border-b border-slate-200 bg-slate-50/80">
                  <TableHeader scope="col" className="type-table-header w-[20%] px-5 py-3 uppercase text-slate-500 sm:px-6">Client</TableHeader>
                  <TableHeader scope="col" className="type-table-header w-[10%] px-4 py-3 uppercase text-slate-500">Type</TableHeader>
                  <TableHeader scope="col" className="type-table-header w-[21%] px-4 py-3 uppercase text-slate-500">Email</TableHeader>
                  <TableHeader scope="col" className="type-table-header w-[13%] px-4 py-3 uppercase text-slate-500">Phone</TableHeader>
                  <TableHeader scope="col" className="type-table-header w-[13%] px-4 py-3 uppercase text-slate-500">Status</TableHeader>
                  <TableHeader scope="col" className="type-table-header w-[8%] px-4 py-3 uppercase text-slate-500">Policies</TableHeader>
                  <TableHeader scope="col" className="type-table-header w-[8%] px-4 py-3 uppercase text-slate-500">Claims</TableHeader>
                  <TableHeader scope="col" className="type-table-header w-[7%] px-4 py-3 text-center uppercase text-slate-500">Actions</TableHeader>
                </TableRow>
              </TableHead>
              <TableBody className="divide-y divide-slate-100">
                {paginatedClients.map((client) => {
                  const clientName = client.companyName || client.name;
                  const status = getClientDisplayStatus(client.status);
                  const policyCount = policies.filter((policy) => policy.clientId === client.id).length;
                  const claimCount = claims.filter((claim) => claim.clientId === client.id).length;
                  return (
                    <TableRow
                      key={client.id}
                      tabIndex={0}
                      aria-label={`Open ${clientName} client details`}
                      onClick={() => setActiveClientPage({ client, view: 'overview' })}
                      onKeyDown={(event) => {
                        if (event.key === 'Enter' || event.key === ' ') {
                          event.preventDefault();
                          setActiveClientPage({ client, view: 'overview' });
                        }
                      }}
                      className="cursor-pointer transition-colors hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-slate-400"
                    >
                      <TableCell className="px-5 py-2 align-middle sm:px-6">
                        <button
                          type="button"
                          aria-label={`View ${clientName} client details`}
                          onClick={(event) => {
                            event.stopPropagation();
                            setActiveClientPage({ client, view: 'overview' });
                          }}
                          onKeyDown={(event) => event.stopPropagation()}
                          className="flex min-w-0 max-w-full cursor-pointer items-center gap-2 rounded-lg text-left transition-colors hover:bg-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-400"
                        >
                          <span className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-xs font-semibold ${client.clientType === 'Individual' ? 'bg-violet-100 text-violet-700' : 'bg-blue-100 text-blue-700'}`}>
                            {clientName.slice(0, 2).toUpperCase()}
                          </span>
                          <span className="type-table-body block min-w-0 truncate font-semibold text-slate-800">
                            {clientName}
                          </span>
                        </button>
                      </TableCell>
                      <TableCell className="px-4 py-2 align-middle">
                        <span className="block truncate text-xs text-slate-600">{client.clientType || 'Corporate'}</span>
                      </TableCell>
                      <TableCell className="px-4 py-2 align-middle">
                        <span className="block truncate text-xs text-slate-600" title={client.email || undefined}>{client.email || 'Not recorded'}</span>
                      </TableCell>
                      <TableCell className="px-4 py-2 align-middle">
                        <span className="block truncate text-xs text-slate-600">{client.phone || 'Not recorded'}</span>
                      </TableCell>
                      <TableCell className="px-4 py-2 align-middle">
                        <button
                          type="button"
                          aria-label={`View ${clientName} status details`}
                          onClick={(event) => {
                            event.stopPropagation();
                            setActiveClientModal({ client, view: 'status' });
                          }}
                          onKeyDown={(event) => event.stopPropagation()}
                          className={`type-table-body inline-flex cursor-pointer items-center rounded-full border px-2.5 py-1 font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-700 focus-visible:ring-offset-1 ${statusBadgeClasses[status]}`}
                        >
                          {status}
                        </button>
                      </TableCell>
                      <TableCell onClick={(event) => event.stopPropagation()} className="px-4 py-2 align-middle">
                        <span className="type-table-body px-2 py-1 font-medium text-slate-700">{policyCount}</span>
                      </TableCell>
                      <TableCell onClick={(event) => event.stopPropagation()} className="px-4 py-2 align-middle">
                        <span className="type-table-body px-2 py-1 font-medium text-slate-700">{claimCount}</span>
                      </TableCell>
                      <TableCell className="px-4 py-2 text-center align-middle">
                        <button
                          type="button"
                          aria-label={`More actions for ${clientName}`}
                          aria-haspopup="menu"
                          aria-expanded={clientActionMenu?.client.id === client.id}
                          onClick={(event) => {
                            event.stopPropagation();
                            if (clientActionMenu?.client.id === client.id) {
                              setClientActionMenu(null);
                              return;
                            }
                            const rect = event.currentTarget.getBoundingClientRect();
                            const menuWidth = 176;
                            setClientActionMenu({
                              client,
                              top: Math.min(rect.bottom + 4, window.innerHeight - 112),
                              left: Math.max(8, Math.min(rect.right - menuWidth, window.innerWidth - menuWidth - 8)),
                            });
                          }}
                          onKeyDown={(event) => event.stopPropagation()}
                          className="inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-lg text-slate-600 transition hover:bg-slate-100 hover:text-slate-950 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-400"
                        >
                          <MoreVertical className="h-4 w-4" aria-hidden="true" />
                        </button>
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </div>
        )}

        {filteredClients.length > 0 && (
          <Pagination
            currentPage={currentPage}
            totalPages={totalPages}
            totalItems={filteredClients.length}
            itemsPerPage={itemsPerPage}
            itemLabel="clients"
            pageSizeOptions={[5, 10, 15, 25, 50, 100]}
            onPageChange={setCurrentPage}
            onItemsPerPageChange={(count) => { setItemsPerPage(count); setCurrentPage(1); }}
            activePageClassName="bg-teal-700 text-white shadow-md shadow-teal-900/20"
          />
        )}
      </section>
        </>
      )}

      {clientActionMenu && createPortal(
        <>
          <button
            type="button"
            tabIndex={-1}
            aria-label="Close client actions menu"
            onClick={() => setClientActionMenu(null)}
            className="fixed inset-0 z-[80] cursor-default"
          />
          <div
            role="menu"
            aria-label={`Actions for ${clientActionMenu.client.companyName || clientActionMenu.client.name}`}
            className="fixed z-[81] w-44 overflow-hidden rounded-xl border border-slate-200 bg-white py-1 shadow-xl shadow-slate-900/10"
            style={{ top: clientActionMenu.top, left: clientActionMenu.left }}
          >
            <button
              type="button"
              role="menuitem"
              onClick={() => {
                setActiveClientModal({ client: clientActionMenu.client, view: 'policy-summary' });
                setClientActionMenu(null);
              }}
              className="block w-full px-4 py-2.5 text-left text-sm font-medium text-slate-700 transition-colors hover:bg-slate-50 hover:text-slate-950 focus-visible:bg-slate-50 focus-visible:outline-none"
            >
              View policy
            </button>
            <button
              type="button"
              role="menuitem"
              onClick={() => {
                setActiveClientModal({ client: clientActionMenu.client, view: 'claim-summary' });
                setClientActionMenu(null);
              }}
              className="block w-full px-4 py-2.5 text-left text-sm font-medium text-slate-700 transition-colors hover:bg-slate-50 hover:text-slate-950 focus-visible:bg-slate-50 focus-visible:outline-none"
            >
              View claim
            </button>
          </div>
        </>,
        document.body,
      )}

      {activeClientPage && (
        <ClientDetailsPage
          client={activeClientPage.client}
          view={activeClientPage.view}
          isFullPage
          policies={policies}
          claims={claims}
          users={users}
          onClose={closeClientPage}
          onChangeView={(view) => setActiveClientPage({ ...activeClientPage, view })}
          onCreatePolicy={onCreatePolicy}
          onCreateClaim={onCreateClaim}
          onEdit={() => {
            setClientBeingEdited(activeClientPage.client);
            setActiveClientPage(null);
            setIsEditModalOpen(true);
          }}
        />
      )}

      {<AnimatePresence>
        {activeClientModal && (
        <ClientDetailsPage
          client={activeClientModal.client}
          view={activeClientModal.view}
          policies={policies}
          claims={claims}
          users={users}
          onClose={closeClientModal}
          onChangeView={(view) => setActiveClientModal({ client: activeClientModal.client, view })}
          onCreatePolicy={onCreatePolicy}
          onCreateClaim={onCreateClaim}
          onEdit={() => {
            setClientBeingEdited(activeClientModal.client);
            setActiveClientModal(null);
            setIsEditModalOpen(true);
          }}
        />
        )}
      </AnimatePresence>}
      <EditClientModal
        isOpen={isEditModalOpen}
        client={clientBeingEdited}
        users={users}
        onClose={() => setIsEditModalOpen(false)}
        onSave={handleSaveEditedClient}
      />
    </div>
  );
};
