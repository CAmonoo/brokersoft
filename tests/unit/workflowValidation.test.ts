import { describe, expect, it } from 'vitest';
import { validateClaimEntry, validatePolicyEntry } from '../../src/utils/workflowValidation';

const validPolicy = {
  policyNumber: 'POL-1', clientExists: true, insurerIsActive: true,
  annualPremium: 1000, coverageLimit: 100_000, nicCharges: 15,
  inceptionDate: '2026-01-01', expirationDate: '2027-01-01',
};

describe('policy entry validation', () => {
  it('accepts valid policy information', () => {
    expect(validatePolicyEntry(validPolicy)).toEqual({});
  });

  it('rejects missing references, nonpositive financials, excessive NIC, and invalid date ranges', () => {
    const errors = validatePolicyEntry({
      ...validPolicy, policyNumber: ' ', clientExists: false, insurerIsActive: false,
      annualPremium: -1, coverageLimit: 0, nicCharges: 1001,
      inceptionDate: '2027-01-01', expirationDate: '2026-01-01',
    });
    expect(errors).toMatchObject({
      policyNumber: expect.any(String), clientId: expect.any(String), insuranceCompany: expect.any(String),
      annualPremium: expect.any(String), coverageLimit: expect.any(String), nicCharges: expect.any(String),
      expirationDate: expect.any(String),
    });
  });
});

const validClaim = {
  clientExists: true, policyExists: true, policyClientId: 'client-1', clientId: 'client-1',
  policyIsPaid: true, lossDate: '2026-06-01', policyInceptionDate: '2026-01-01',
  policyExpirationDate: '2027-01-01', claimedAmount: 500, coverageLimit: 1000,
};

describe('claim entry validation', () => {
  it('accepts a paid policy claim within the covered period and limit', () => {
    expect(validateClaimEntry(validClaim)).toBeNull();
  });

  it('rejects a missing client or policy, and mismatched client-policy relationships', () => {
    expect(validateClaimEntry({ ...validClaim, policyExists: false })).toMatch(/no longer available/i);
    expect(validateClaimEntry({ ...validClaim, policyClientId: 'client-2' })).toMatch(/belonging to the chosen client/i);
  });

  it('rejects unpaid policies and losses outside the policy period', () => {
    expect(validateClaimEntry({ ...validClaim, policyIsPaid: false })).toMatch(/recorded payment/i);
    expect(validateClaimEntry({ ...validClaim, lossDate: '2025-12-31' })).toMatch(/between policy inception/i);
    expect(validateClaimEntry({ ...validClaim, lossDate: '' })).toMatch(/valid loss and policy dates/i);
  });

  it('rejects zero, negative, non-finite, and above-limit claim amounts', () => {
    expect(validateClaimEntry({ ...validClaim, claimedAmount: 0 })).toMatch(/greater than zero/i);
    expect(validateClaimEntry({ ...validClaim, claimedAmount: -1 })).toMatch(/greater than zero/i);
    expect(validateClaimEntry({ ...validClaim, claimedAmount: Number.NaN })).toMatch(/greater than zero/i);
    expect(validateClaimEntry({ ...validClaim, claimedAmount: 1001 })).toMatch(/sum insured/i);
  });
});
