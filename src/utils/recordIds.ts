export function generateRecordId(prefix: string): string {
  if (!/^[a-z][a-z0-9-]*$/i.test(prefix)) {
    throw new Error('Record ID prefixes must use letters, digits, and hyphens.');
  }
  return `${prefix}-${globalThis.crypto.randomUUID()}`;
}
