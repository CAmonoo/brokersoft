export interface PremiumBreakdownInput {
  grossPremium: number;
  nicCharges: number;
  applyNic: boolean;
  applyVat: boolean;
  vatPercentage: number;
  brokeragePercentage: number;
  withholdingTaxPercentage: number;
}

export interface PremiumBreakdown {
  grossPremium: number;
  nicAmount: number;
  premiumBeforeVat: number;
  vatAmount: number;
  premiumAfterVat: number;
  grossBrokerageAmount: number;
  withholdingTaxAmount: number;
  netBrokerageAmount: number;
  netPremium: number;
}

/** Mirrors the existing policy-entry rules: NIC is removed before inclusive VAT,
 * then brokerage is calculated on the post-VAT premium and WHT on brokerage. */
export function calculatePremiumBreakdown(input: PremiumBreakdownInput): PremiumBreakdown {
  const nicAmount = input.applyNic ? input.nicCharges : 0;
  const premiumBeforeVat = input.grossPremium - nicAmount;
  const vatAmount = input.applyVat && input.vatPercentage > 0
    ? premiumBeforeVat * (input.vatPercentage / (100 + input.vatPercentage))
    : 0;
  const premiumAfterVat = premiumBeforeVat - vatAmount;
  const grossBrokerageAmount = premiumAfterVat * (input.brokeragePercentage / 100);
  const withholdingTaxAmount = grossBrokerageAmount * (input.withholdingTaxPercentage / 100);
  const netBrokerageAmount = grossBrokerageAmount - withholdingTaxAmount;

  return {
    grossPremium: input.grossPremium,
    nicAmount,
    premiumBeforeVat,
    vatAmount,
    premiumAfterVat,
    grossBrokerageAmount,
    withholdingTaxAmount,
    netBrokerageAmount,
    netPremium: input.grossPremium - vatAmount - grossBrokerageAmount - nicAmount,
  };
}
