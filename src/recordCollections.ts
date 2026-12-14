export const DATABASE_COLLECTIONS = [
  'clients',
  'policies',
  'claims',
  'roles',
  'role_audit_logs',
  'users',
  'insurance_companies',
  'risk_categories',
  'risk_types',
  'currencies',
  'branches',
  'tax_settings',
  'claim_statuses',
  'documents',
  'reminders',
  'notifications',
  // Marketing collections are temporarily disabled (existing DB rows are retained).
  // 'prospects',
  // 'campaigns',
  'transactions',
  // 'mail',
  // 'messages',
] as const;

export const DATABASE_IMPORT_BATCH_SIZE = 5;
