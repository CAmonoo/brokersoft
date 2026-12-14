import type { Claim, CurrencySetting, Policy } from '../types';

export type ClaimAgeingBucket = 'under30' | '31to60' | '61to90' | 'over90';

export interface ClaimReceivableCurrencyRow {
  currency: string;
  currencyName: string;
  under30: number;
  days31to60: number;
  days61to90: number;
  over90: number;
  totalOutstanding: number;
}

const terminalClaimStatuses = new Set(['Paid', 'Discharge Voucher', 'Repudiated']);
const millisecondsPerDay = 24 * 60 * 60 * 1000;

export const getRemainingClaimBalance = (claim: Claim): number => {
  const claimedAmount = Number(claim.claimedAmount);
  const settledAmount = Number(claim.settledAmount ?? 0);
  if (!Number.isFinite(claimedAmount) || claimedAmount <= 0) return 0;
  return Math.max(0, claimedAmount - (Number.isFinite(settledAmount) ? settledAmount : 0));
};

export const isOutstandingClaim = (claim: Claim): boolean =>
  !terminalClaimStatuses.has(claim.status) && getRemainingClaimBalance(claim) > 0;

export const getClaimAgeingBucket = (filedDate: string, asOf: Date = new Date()): ClaimAgeingBucket => {
  // Keep the Claims page's established aging basis and boundaries: elapsed days since filedDate.
  // Invalid or missing dates produce NaN and continue to the existing Over 90 Days fallback.
  const ageDays = Math.floor((asOf.getTime() - new Date(filedDate).getTime()) / millisecondsPerDay);
  if (ageDays <= 30) return 'under30';
  if (ageDays <= 60) return '31to60';
  if (ageDays <= 90) return '61to90';
  return 'over90';
};

export const calculateClaimReceivableRows = (
  claims: Claim[],
  policies: Policy[],
  currencies: CurrencySetting[],
  asOf: Date = new Date(),
): ClaimReceivableCurrencyRow[] => {
  const rows = new Map<string, ClaimReceivableCurrencyRow>();
  for (const configuredCurrency of currencies) {
    const currency = configuredCurrency.code.trim().toUpperCase();
    if (!currency) continue;
    rows.set(currency, { currency, currencyName: configuredCurrency.name, under30: 0, days31to60: 0, days61to90: 0, over90: 0, totalOutstanding: 0 });
  }

  const policiesById = new Map(policies.map((policy) => [policy.id, policy]));
  for (const claim of claims) {
    if (!isOutstandingClaim(claim)) continue;

    const currency = (policiesById.get(claim.policyId)?.currency || '').trim().toUpperCase();
    let row = rows.get(currency);
    if (!row) continue;

    const balance = getRemainingClaimBalance(claim);
    const bucket = getClaimAgeingBucket(claim.filedDate, asOf);
    if (bucket === 'under30') row.under30 += balance;
    else if (bucket === '31to60') row.days31to60 += balance;
    else if (bucket === '61to90') row.days61to90 += balance;
    else row.over90 += balance;
    row.totalOutstanding += balance;
  }

  return [...rows.values()];
};
