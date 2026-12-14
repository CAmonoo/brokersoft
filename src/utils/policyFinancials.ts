import type { Policy } from '../types';
import type { PaymentStatus } from '../types';

/** Returns collected premium from the recorded amount, with legacy status fallbacks. */
export function getCollectedPremium(policy: Pick<Policy, 'annualPremium' | 'paymentStatus' | 'paidAmount'>): number {
  const premium = Number.isFinite(policy.annualPremium) ? Math.max(0, policy.annualPremium) : 0;
  const fallback = ['Paid', 'Fully Paid'].includes(policy.paymentStatus)
    ? premium
    : policy.paymentStatus === 'Part Payment'
      ? premium * 0.5
      : 0;
  const recorded = typeof policy.paidAmount === 'number' && Number.isFinite(policy.paidAmount)
    ? policy.paidAmount
    : fallback;
  return Math.min(premium, Math.max(0, recorded));
}

export function getOutstandingPremium(policy: Pick<Policy, 'annualPremium' | 'paymentStatus' | 'paidAmount'>): number {
  const premium = Number.isFinite(policy.annualPremium) ? Math.max(0, policy.annualPremium) : 0;
  return Math.max(0, premium - getCollectedPremium(policy));
}

export function getPaymentStatusFromAmount(amount: number, premium: number): PaymentStatus {
  if (!Number.isFinite(amount) || !Number.isFinite(premium) || amount <= 0 || premium <= 0) {
    return 'Outstanding';
  }
  return amount >= premium ? 'Paid' : 'Part Payment';
}

export function getPolicyPaymentStatus(policy: Pick<Policy, 'annualPremium' | 'paymentStatus' | 'paidAmount'>): PaymentStatus {
  return getPaymentStatusFromAmount(getCollectedPremium(policy), policy.annualPremium);
}

export function validatePaymentStatusAmount(status: PaymentStatus, amount: number, premium: number): string | null {
  if (!Number.isFinite(amount) || !Number.isFinite(premium) || premium <= 0 || amount < 0) {
    return 'Enter a valid payment amount.';
  }
  if (amount > premium) return 'Payment cannot exceed the policy premium.';
  if (status === 'Paid' && amount !== premium) return 'A paid policy must have its full premium recorded.';
  if (status === 'Part Payment' && (amount <= 0 || amount >= premium)) {
    return 'A part payment must be greater than zero and less than the full premium.';
  }
  if (status === 'Outstanding' && amount !== 0) return 'Outstanding policies cannot have a recorded payment amount.';
  return null;
}
