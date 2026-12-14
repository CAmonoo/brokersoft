import { describe, expect, it } from 'vitest';
import { generateRecordId } from '../../src/utils/recordIds';

describe('record ID generation', () => {
  it('generates prefixed UUIDs that are unique across rapid calls', () => {
    const ids = new Set(Array.from({ length: 1000 }, () => generateRecordId('pol')));
    expect(ids.size).toBe(1000);
    expect([...ids].every((id) => /^pol-[0-9a-f-]{36}$/i.test(id))).toBe(true);
  });

  it('rejects unsafe prefixes', () => {
    expect(() => generateRecordId('../users')).toThrow();
  });
});
