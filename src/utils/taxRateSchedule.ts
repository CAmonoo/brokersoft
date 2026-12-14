import type { TaxRatePeriodSetting } from '../types';

export function getScheduledTaxRate(
  fallbackRate: number,
  schedule: TaxRatePeriodSetting[] | undefined,
  effectiveDate: string = new Date().toISOString().slice(0, 10),
): number {
  if (!schedule?.length) return fallbackRate;
  const applicableRates = schedule
    .filter((entry) => entry.effectiveDate && entry.effectiveDate <= effectiveDate)
    .sort((a, b) => a.effectiveDate.localeCompare(b.effectiveDate));
  return applicableRates.length ? applicableRates[applicableRates.length - 1].percentage : fallbackRate;
}
