
/**
 * Formats a number in "Accounting format":
 * - Thousands separators (commas)
 * - Fixed 2 decimal places
 * - Optional currency prefix
 */
export const formatAccounting = (value: number | string | undefined | null, currency?: string): string => {
  const num = typeof value === 'string' ? parseAccounting(value) : (value ?? 0);
  
  if (!Number.isFinite(num)) return '0.00';

  const formatted = num.toLocaleString(undefined, {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });

  return currency ? `${currency}${formatted}` : formatted;
};

/**
 * Strips formatting for numeric inputs
 */
export const parseAccounting = (value: string): number => {
  const normalized = value.trim();
  if (!normalized) return 0;
  const validNumber = /^[+-]?(?:(?:\d{1,3}(?:,\d{3})+|\d+)(?:\.\d*)?|\.\d+)$/;
  if (!validNumber.test(normalized)) return 0;
  const parsed = Number(normalized.replace(/,/g, ''));
  return Number.isFinite(parsed) ? parsed : 0;
};
