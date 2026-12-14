export interface PolicyEntryValidationInput {
  policyNumber: string;
  clientExists: boolean;
  insurerIsActive: boolean;
  annualPremium: number;
  coverageLimit: number;
  nicCharges: number;
  inceptionDate: string;
  expirationDate: string;
}

export function validatePolicyEntry(input: PolicyEntryValidationInput): Record<string, string> {
  const errors: Record<string, string> = {};
  if (!input.policyNumber.trim()) errors.policyNumber = 'Enter a policy number.';
  if (!input.clientExists) errors.clientId = 'Select a valid client.';
  if (!input.insurerIsActive) errors.insuranceCompany = 'Select an active insurance company.';
  if (!Number.isFinite(input.annualPremium) || input.annualPremium <= 0) errors.annualPremium = 'Premium must be greater than zero.';
  if (!Number.isFinite(input.coverageLimit) || input.coverageLimit <= 0) errors.coverageLimit = 'Coverage limit must be greater than zero.';
  if (!Number.isFinite(input.nicCharges) || input.nicCharges < 0) errors.nicCharges = 'NIC charges cannot be negative.';
  else if (input.nicCharges > input.annualPremium) errors.nicCharges = 'NIC charges cannot exceed the gross premium.';

  const inception = Date.parse(input.inceptionDate);
  const expiration = Date.parse(input.expirationDate);
  if (!input.inceptionDate || !input.expirationDate || !Number.isFinite(inception) || !Number.isFinite(expiration)) {
    errors.expirationDate = 'Enter valid policy inception and expiry dates.';
  } else if (expiration < inception) {
    errors.expirationDate = 'Expiry date cannot be before the inception date.';
  }
  return errors;
}

export interface ClaimEntryValidationInput {
  clientExists: boolean;
  policyExists: boolean;
  policyClientId?: string;
  clientId: string;
  policyIsPaid: boolean;
  lossDate: string;
  policyInceptionDate?: string;
  policyExpirationDate?: string;
  claimedAmount: number;
  coverageLimit: number;
}

export function validateClaimEntry(input: ClaimEntryValidationInput): string | null {
  if (!input.clientExists || !input.policyExists) return 'The selected client or policy is no longer available.';
  if (input.policyClientId !== input.clientId) return 'Select a policy belonging to the chosen client.';
  if (!input.policyIsPaid) return 'A claim can only be filed against a policy with a recorded payment.';

  const loss = Date.parse(input.lossDate);
  const inception = Date.parse(input.policyInceptionDate || '');
  const expiration = Date.parse(input.policyExpirationDate || '');
  if (![loss, inception, expiration].every(Number.isFinite)) return 'Enter valid loss and policy dates.';
  if (loss < inception || loss > expiration) {
    return `Incident Date must be between policy inception (${input.policyInceptionDate}) and expiry (${input.policyExpirationDate}).`;
  }

  if (!Number.isFinite(input.claimedAmount) || input.claimedAmount <= 0) return 'Loss Amount must be greater than zero.';
  if (!Number.isFinite(input.coverageLimit) || input.coverageLimit < 0) return 'The selected policy has an invalid coverage limit.';
  if (input.claimedAmount > input.coverageLimit) {
    return `Loss Amount cannot exceed the policy's sum insured (${input.coverageLimit}).`;
  }
  return null;
}
