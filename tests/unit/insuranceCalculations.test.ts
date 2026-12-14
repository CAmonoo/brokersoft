import { describe, expect, it } from 'vitest';
import { calculatePremiumBreakdown } from '../../src/utils/insuranceCalculations';

describe('policy premium calculations', () => {
  it('applies NIC before inclusive VAT, then brokerage and withholding tax', () => {
    const result = calculatePremiumBreakdown({
      grossPremium: 1150,
      nicCharges: 15,
      applyNic: true,
      applyVat: true,
      vatPercentage: 15,
      brokeragePercentage: 15,
      withholdingTaxPercentage: 7.5,
    });

    expect(result.nicAmount).toBe(15);
    expect(result.premiumBeforeVat).toBe(1135);
    expect(result.vatAmount).toBeCloseTo(148.0434782609);
    expect(result.premiumAfterVat).toBeCloseTo(986.9565217391);
    expect(result.grossBrokerageAmount).toBeCloseTo(148.0434782609);
    expect(result.withholdingTaxAmount).toBeCloseTo(11.1032608696);
    expect(result.netBrokerageAmount).toBeCloseTo(136.9402173913);
    expect(result.netPremium).toBeCloseTo(838.9130434783);
  });

  it('excludes disabled NIC and VAT and preserves zero tax rates', () => {
    const result = calculatePremiumBreakdown({
      grossPremium: 1000,
      nicCharges: 25,
      applyNic: false,
      applyVat: false,
      vatPercentage: 15,
      brokeragePercentage: 10,
      withholdingTaxPercentage: 0,
    });

    expect(result.nicAmount).toBe(0);
    expect(result.vatAmount).toBe(0);
    expect(result.grossBrokerageAmount).toBe(100);
    expect(result.netBrokerageAmount).toBe(100);
    expect(result.netPremium).toBe(900);
  });
});
