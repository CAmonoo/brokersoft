import {
  Client,
  Policy,
  DocumentItem,
  Claim,
  RenewalReminder,
  NotificationLog,
  InsuranceCompanySetting,
  RiskCategorySetting,
  RiskTypeSetting,
  UserRole,
  UserAccount,
  PermissionKey,
  CurrencySetting,
  BranchSetting,
  ClaimStatusSetting,
  TaxSettings,
} from './types';

export const INITIAL_BRANCHES: BranchSetting[] = [];

export const INITIAL_CLIENTS: Client[] = [];

export const INITIAL_POLICIES: Policy[] = [];

export const INITIAL_DOCUMENTS: DocumentItem[] = [];

export const INITIAL_CLAIMS: Claim[] = [];

export const INITIAL_CLAIM_STATUSES: ClaimStatusSetting[] = [
  { id: 'claim-status-notification', name: 'Notification', percentage: 0 },
  { id: 'claim-status-pending-client-docs', name: 'Pending Client Docs', percentage: 0 },
  { id: 'claim-status-under-review', name: 'Under Review', percentage: 0 },
  { id: 'claim-status-approved', name: 'Approved', percentage: 0 },
  { id: 'claim-status-outstanding', name: 'Outstanding', percentage: 0 },
  { id: 'claim-status-discharge-voucher', name: 'Discharge Voucher', percentage: 0 },
  { id: 'claim-status-paid', name: 'Paid', percentage: 0 },
  { id: 'claim-status-repudiated', name: 'Repudiated', percentage: 0 },
];

export const INITIAL_RENEWAL_REMINDERS: RenewalReminder[] = [];

export const INITIAL_NOTIFICATIONS: NotificationLog[] = [];

export const PERMISSIONS_LIST: { key: PermissionKey; label: string; description: string }[] = [
  // Dashboard
  { key: 'create_dashboard', label: 'Create Dashboard', description: 'Configure custom analytics dashboards and widgets' },
  { key: 'read_dashboard', label: 'Read Dashboard', description: 'Access financial loss ratios and portfolio metrics' },
  { key: 'update_dashboard', label: 'Update Dashboard', description: 'Edit dashboard layout, goals, and metrics' },
  { key: 'delete_dashboard', label: 'Delete Dashboard', description: 'Remove custom dashboard templates' },

  /* Temporarily disabled Marketing permissions.
  { key: 'create_marketing', label: 'Create Marketing', description: 'Create and launch campaigns or discovery prospects' },
  { key: 'read_marketing', label: 'Read Marketing', description: 'View campaigns, prospecting pipelines and marketing stats' },
  { key: 'update_marketing', label: 'Update Marketing', description: 'Edit marketing campaigns and prospective client scores' },
  { key: 'delete_marketing', label: 'Delete Marketing', description: 'Remove prospecting entries and marketing campaigns' },
  */

  // Clients
  { key: 'create_clients', label: 'Create Clients', description: 'Onboard new client accounts and corporate profiles' },
  { key: 'read_clients', label: 'Read Clients', description: 'View client details, contact info, and risk assessments' },
  { key: 'update_clients', label: 'Update Clients', description: 'Edit existing client profiles and relationship details' },
  { key: 'delete_clients', label: 'Delete Clients', description: 'Archive or permanently delete client accounts' },

  // Policies
  { key: 'create_policies', label: 'Create Policies', description: 'Issue and bind new corporate insurance policies' },
  { key: 'read_policies', label: 'Read Policies', description: 'Browse and inspect full policy lists and details' },
  { key: 'update_policies', label: 'Update Policies', description: 'Endorse, edit, or renew active policies and coverages' },
  { key: 'delete_policies', label: 'Delete Policies', description: 'Cancel or delete registered policies and binders' },

  // Claims
  { key: 'create_claims', label: 'Create Claims', description: 'Register first notice of loss (FNOL) and file new claims' },
  { key: 'read_claims', label: 'Read Claims', description: 'Track claims, view documents, and check status history' },
  { key: 'update_claims', label: 'Update Claims', description: 'Update claim status, add adjuster logs, and loss valuations' },
  { key: 'delete_claims', label: 'Delete Claims', description: 'Cancel, delete, or reject invalid claims' },

  /* Temporarily disabled Accounts permissions.
  { key: 'create_accounts', label: 'Create Accounts', description: 'Record invoice logs and ledger entries' },
  { key: 'read_accounts', label: 'Read Accounts', description: 'Inspect relationship officer commission and brokerage shares' },
  { key: 'update_accounts', label: 'Update Accounts', description: 'Edit commission splits or update ledger status' },
  { key: 'delete_accounts', label: 'Delete Accounts', description: 'Void invoices or delete erroneous ledger logs' },
  */

  // Reports
  { key: 'create_reports', label: 'Create Reports', description: 'Configure custom reports or filter parameters' },
  { key: 'read_reports', label: 'Read Reports', description: 'Access and download production, expiring, and relationship reports' },
  { key: 'update_reports', label: 'Update Reports', description: 'Modify reporting fields, intervals or layouts' },
  { key: 'delete_reports', label: 'Delete Reports', description: 'Delete or clear generated reports' },

  // Settings
  { key: 'create_settings', label: 'Create Settings', description: 'Provision new system rules, taxes, risk types and roles' },
  { key: 'read_settings', label: 'Read Settings', description: 'View system taxonomy, currencies, branches and permissions matrix' },
  { key: 'update_settings', label: 'Update Settings', description: 'Edit VAT settings, risk types, user accounts, and credentials' },
  { key: 'delete_settings', label: 'Delete Settings', description: 'Remove branches, currencies, categories, or custom roles' },
];

export const INITIAL_INSURANCE_COMPANIES: InsuranceCompanySetting[] = [];

export const INITIAL_RISK_CATEGORIES: RiskCategorySetting[] = [];

export const INITIAL_RISK_TYPES: RiskTypeSetting[] = [];

export const INITIAL_ROLES: UserRole[] = [
  {
    id: 'role-admin',
    name: 'Broker Admin',
    description: 'Full system authorization including settings, security rules, user provisioning, and financial reports.',
    permissions: [
      'create_dashboard', 'read_dashboard', 'update_dashboard', 'delete_dashboard',
      // Temporarily disabled: 'create_marketing', 'read_marketing', 'update_marketing', 'delete_marketing',
      'create_clients', 'read_clients', 'update_clients', 'delete_clients',
      'create_policies', 'read_policies', 'update_policies', 'delete_policies',
      'create_claims', 'read_claims', 'update_claims', 'delete_claims',
      // Temporarily disabled: 'create_accounts', 'read_accounts', 'update_accounts', 'delete_accounts',
      'create_reports', 'read_reports', 'update_reports', 'delete_reports',
      'create_settings', 'read_settings', 'update_settings', 'delete_settings'
    ],
    isSystem: true,
  },
  {
    id: 'role-underwriter',
    name: 'Senior Underwriter',
    description: 'Authorized to review client risks, bind policies, review claim losses, and inspect vault OCR documents.',
    permissions: [
      'read_dashboard',
      // Temporarily disabled: 'create_marketing', 'read_marketing', 'update_marketing',
      'create_clients', 'read_clients', 'update_clients',
      'create_policies', 'read_policies', 'update_policies',
      'create_claims', 'read_claims', 'update_claims',
      // Temporarily disabled: 'read_accounts',
      'read_reports',
      'read_settings'
    ],
    isSystem: true,
  },
  {
    id: 'role-executive',
    name: 'Account Executive',
    description: 'Primary contact for client onboarding, renewal schedule reminders, and policy inquiry.',
    permissions: [
      'read_dashboard',
      // Temporarily disabled: 'create_marketing', 'read_marketing', 'update_marketing',
      'create_clients', 'read_clients', 'update_clients',
      'create_policies', 'read_policies',
      'read_claims',
      // Temporarily disabled: 'read_accounts',
      'read_reports'
    ],
    isSystem: true,
  },
  {
    id: 'role-claims',
    name: 'Claims Specialist',
    description: 'Dedicated focus on filing FNOL claims, uploading evidence, communicating with adjusters, and approvals.',
    permissions: [
      'read_dashboard',
      'read_clients',
      'read_policies',
      'create_claims', 'read_claims', 'update_claims', 'delete_claims',
      // Temporarily disabled: 'read_accounts',
      'read_reports'
    ],
    isSystem: true,
  },
  {
    id: 'role-auditor',
    name: 'Read-Only Auditor',
    description: 'Read-only access for compliance inspection, loss run verification, and policy repository audit.',
    permissions: [
      'read_dashboard',
      // Temporarily disabled: 'read_marketing',
      'read_clients',
      'read_policies',
      'read_claims',
      // Temporarily disabled: 'read_accounts',
      'read_reports',
      'read_settings'
    ],
    isSystem: true,
  },
];

export const INITIAL_USERS: UserAccount[] = [];

export const INITIAL_CURRENCIES: CurrencySetting[] = [
  { id: 'curr-ghs', code: 'GHS', name: 'Ghana Cedi', symbol: 'GH₵', status: 'Active', lastUpdated: '2026-12-18', exchangeRateToBase: 1, isBaseCurrency: true },
  { id: 'curr-usd', code: 'USD', name: 'US Dollar', symbol: '$', status: 'Active', lastUpdated: '2026-08-01', exchangeRateToBase: 1 },
  { id: 'curr-eur', code: 'EUR', name: 'Euro', symbol: '€', status: 'Active', lastUpdated: '2026-08-01', exchangeRateToBase: 1 },
  { id: 'curr-gbp', code: 'GBP', name: 'British Pound', symbol: '£', status: 'Active', lastUpdated: '2026-08-01', exchangeRateToBase: 1 },
];

// Temporarily disabled Marketing seed data.
// export const INITIAL_PROSPECTS: Prospect[] = [];

export const INITIAL_TAX_SETTINGS: TaxSettings = {
  id: 'default',
  withholdingTaxPercentage: 7.5,
  vatPercentage: 15.0,
  graTaxPercentage: 15.0,
  lastUpdated: new Date().toISOString().split('T')[0],
};


