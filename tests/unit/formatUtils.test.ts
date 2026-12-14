import { describe, expect, it } from 'vitest';
import { formatAccounting, parseAccounting } from '../../src/utils/formatUtils';

describe('accounting format helpers', () => {
  it('formats finite amounts with two decimals and an optional currency prefix', () => {
    const expected = (1234.5).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    expect(formatAccounting(1234.5, 'GH₵')).toBe(`GH₵${expected}`);
  });

  it('treats missing values as zero', () => {
    expect(formatAccounting(null)).toBe('0.00');
    expect(formatAccounting(undefined)).toBe('0.00');
  });

  it('does not parse a numeric prefix from malformed amounts', () => {
    expect(formatAccounting('12oops')).toBe('0.00');
    expect(parseAccounting('12oops')).toBe(0);
  });

  it('accepts valid grouped and ungrouped amounts', () => {
    expect(parseAccounting('1,234,567.89')).toBe(1234567.89);
    expect(parseAccounting('1234567.89')).toBe(1234567.89);
    expect(parseAccounting('.50')).toBe(0.5);
  });

  it('rejects invalid grouping and non-finite values', () => {
    expect(parseAccounting('1,23')).toBe(0);
    expect(formatAccounting(Number.POSITIVE_INFINITY)).toBe('0.00');
  });
});
