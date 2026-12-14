import { describe, expect, it } from 'vitest';
import {
  getCollectedPremium,
  getOutstandingPremium,
  getPaymentStatusFromAmount,
  getPolicyPaymentStatus,
  validatePaymentStatusAmount,
} from '../../src/utils/policyFinancials';

describe('policy premium balances', () => {
  it('uses an explicit recorded payment amount for partial collections', () => {
    const policy = { annualPremium: 1000, paymentStatus: 'Part Payment' as const, paidAmount: 275 };
    expect(getCollectedPremium(policy)).toBe(275);
    expect(getOutstandingPremium(policy)).toBe(725);
  });

  it('uses legacy status fallbacks only when the actual amount is absent', () => {
    expect(getCollectedPremium({ annualPremium: 1000, paymentStatus: 'Paid' })).toBe(1000);
    expect(getCollectedPremium({ annualPremium: 1000, paymentStatus: 'Part Payment' })).toBe(500);
    expect(getOutstandingPremium({ annualPremium: 1000, paymentStatus: 'Outstanding' })).toBe(1000);
  });

  it('clamps invalid or overpaid amounts to the premium balance', () => {
    expect(getCollectedPremium({ annualPremium: 1000, paymentStatus: 'Paid', paidAmount: -20 })).toBe(0);
    expect(getCollectedPremium({ annualPremium: 1000, paymentStatus: 'Paid', paidAmount: 1200 })).toBe(1000);
    expect(getOutstandingPremium({ annualPremium: Number.NaN, paymentStatus: 'Paid' })).toBe(0);
  });
});

describe('payment status validation', () => {
  it('derives receipt status from the amount received versus the full premium', () => {
    expect(getPaymentStatusFromAmount(0, 1000)).toBe('Outstanding');
    expect(getPaymentStatusFromAmount(250, 1000)).toBe('Part Payment');
    expect(getPaymentStatusFromAmount(1000, 1000)).toBe('Paid');
    expect(getPolicyPaymentStatus({ annualPremium: 1000, paymentStatus: 'Outstanding', paidAmount: 600 })).toBe('Part Payment');
  });

  it('keeps paid, partial and outstanding statuses consistent with recorded amounts', () => {
    expect(validatePaymentStatusAmount('Paid', 1000, 1000)).toBeNull();
    expect(validatePaymentStatusAmount('Part Payment', 250, 1000)).toBeNull();
    expect(validatePaymentStatusAmount('Outstanding', 0, 1000)).toBeNull();
    expect(validatePaymentStatusAmount('Paid', 250, 1000)).toMatch(/full premium/i);
    expect(validatePaymentStatusAmount('Part Payment', 1000, 1000)).toMatch(/less than/i);
    expect(validatePaymentStatusAmount('Outstanding', 1, 1000)).toMatch(/cannot have/i);
    expect(validatePaymentStatusAmount('Paid', 1001, 1000)).toMatch(/cannot exceed/i);
  });
});
