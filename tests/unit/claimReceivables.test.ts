import { describe, expect, it } from 'vitest';
import type { Claim, CurrencySetting, Policy } from '../../src/types';
import { calculateClaimReceivableRows, getClaimAgeingBucket, getRemainingClaimBalance } from '../../src/utils/claimReceivables';

const asOf = new Date('2026-12-10T00:00:00.000Z');
const filedDaysAgo = (days: number) => new Date(asOf.getTime() - days * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);

const claim = (overrides: Partial<Claim> = {}): Claim => ({
  id: 'claim-1',
  clientId: 'client-1',
  clientName: 'Example Client',
  policyId: 'policy-ghs',
  policyNumber: 'POL-1',
  riskType: 'Motor',
  claimNumber: 'CLM-1',
  title: 'Vehicle loss',
  lossDate: filedDaysAgo(10),
  filedDate: filedDaysAgo(10),
  status: 'Outstanding',
  claimedAmount: 1000,
  settledAmount: 0,
  lossDescription: '',
  location: '',
  claimantContact: '',
  adjusterName: '',
  notes: '',
  evidenceDocIds: [],
  activityLog: [],
  ...overrides,
});

const policy = (id: string, currency: string): Policy => ({
  id,
  clientId: 'client-1',
  clientName: 'Example Client',
  policyNumber: id.toUpperCase(),
  riskType: 'Motor',
  insuranceCompany: 'Example Insurer',
  effectiveDate: '2026-01-01',
  expirationDate: '2027-01-01',
  annualPremium: 1000,
  coverageLimit: '10000',
  status: 'Active',
  paymentStatus: 'Outstanding',
  autoRenewal: false,
  documentIds: [],
  currency,
});

const configuredCurrency = (code: string, name = code): CurrencySetting => ({
  id: `currency-${code.toLowerCase()}`,
  code,
  name,
  symbol: code,
  exchangeRateToBase: 1,
  status: 'Active',
  lastUpdated: '2026-01-01',
});

describe('claim receivable aging totals', () => {
  it('groups original currency balances by the existing age bands and totals their four buckets', () => {
    const claims = [
      claim({ id: '1', policyId: 'policy-ghs', filedDate: filedDaysAgo(10), claimedAmount: 5000 }),
      claim({ id: '2', policyId: 'policy-ghs', filedDate: filedDaysAgo(45), claimedAmount: 4000 }),
      claim({ id: '3', policyId: 'policy-ghs', filedDate: filedDaysAgo(75), claimedAmount: 3500 }),
      claim({ id: '4', policyId: 'policy-ghs', filedDate: filedDaysAgo(120), claimedAmount: 4000 }),
      claim({ id: '5', policyId: 'policy-usd', filedDate: filedDaysAgo(10), claimedAmount: 7000 }),
      claim({ id: '6', policyId: 'policy-usd', filedDate: filedDaysAgo(45), claimedAmount: 5000 }),
    ];

    const rows = calculateClaimReceivableRows(claims, [policy('policy-ghs', 'GHS'), policy('policy-usd', 'USD')], [configuredCurrency('GHS', 'Ghana Cedi'), configuredCurrency('USD', 'US Dollar')], asOf);
    const ghs = rows.find((row) => row.currency === 'GHS')!;
    const usd = rows.find((row) => row.currency === 'USD')!;

    expect([ghs.under30, ghs.days31to60, ghs.days61to90, ghs.over90]).toEqual([5000, 4000, 3500, 4000]);
    expect(ghs.totalOutstanding).toBe(ghs.under30 + ghs.days31to60 + ghs.days61to90 + ghs.over90);
    expect([usd.under30, usd.days31to60, usd.days61to90, usd.over90, usd.totalOutstanding]).toEqual([7000, 5000, 0, 0, 12000]);
  });

  it('counts only the unsettled balance and excludes fully settled and terminal claims', () => {
    const rows = calculateClaimReceivableRows([
      claim({ id: 'partial', claimedAmount: 1000, settledAmount: 250 }),
      claim({ id: 'fully-settled', claimedAmount: 500, settledAmount: 500 }),
      claim({ id: 'over-settled', claimedAmount: 500, settledAmount: 600 }),
      claim({ id: 'paid', claimedAmount: 700, settledAmount: 0, status: 'Paid' }),
      claim({ id: 'repudiated', claimedAmount: 700, settledAmount: 0, status: 'Repudiated' }),
    ], [policy('policy-ghs', 'GHS')], [configuredCurrency('GHS', 'Ghana Cedi')], asOf);
    const ghs = rows.find((row) => row.currency === 'GHS')!;

    expect(getRemainingClaimBalance(claim({ claimedAmount: 1000, settledAmount: 250 }))).toBe(750);
    expect(ghs.under30).toBe(750);
    expect(ghs.totalOutstanding).toBe(750);
  });

  it('shows configured currencies only and places invalid filed dates in Over 90 Days', () => {
    const rows = calculateClaimReceivableRows([
      claim({ id: 'eur', policyId: 'policy-eur', claimedAmount: 200, filedDate: '' }),
      claim({ id: 'unknown', policyId: 'missing-policy', claimedAmount: 300, filedDate: '' }),
    ], [policy('policy-eur', 'EUR')], [configuredCurrency('EUR', 'Euro')], asOf);
    const eur = rows.find((row) => row.currency === 'EUR')!;

    expect(eur.totalOutstanding).toBe(200);
    expect(eur.currencyName).toBe('Euro');
    expect(eur.over90).toBe(200);
    expect(rows).toHaveLength(1);
    expect(rows.some((row) => row.currency === 'UNSPECIFIED')).toBe(false);
    expect(getClaimAgeingBucket('invalid-date', asOf)).toBe('over90');
  });
});
