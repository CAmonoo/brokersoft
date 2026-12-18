export type OnboardingStatus = 'Active' | 'Onboarding' | 'Pending Review' | 'Pending' | 'Inactive' | 'Suspended';
export type RiskLevel = 'Low Risk' | 'Medium Risk' | 'High Risk';
export type CommunicationChannel = 'Email' | 'SMS' | 'Phone' | 'Both';

export type ClientType = 'Individual' | 'Corporate';

export interface Client {
  id: string;
  name: string;
  companyName: string;
  clientType?: ClientType;
  industry: string;
  ein: string;
  email: string;
  phone: string;
  address: string;
  location?: string;
  relationshipOfficerId?: string;
  status: OnboardingStatus;
  statusUpdatedAt?: string;
  riskProfile: RiskLevel;
  preferredChannel: CommunicationChannel;
  onboardingStep: number; // 1: Company Profile, 2: Risk Assessment, 3: Document Vault, 4: Policy Setup, 5: Complete
  createdAt: string;
  primaryContact: string;
  annualRevenue: number;
  employeeCount: number;
  notes?: string;
  activePolicyCount?: number;
  totalAnnualPremium?: number;
}

export type RiskType =
  | 'Commercial General Liability'
  | 'Cyber Risk & Ransomware'
  | 'Commercial Property'
  | 'Workers Compensation'
  | 'Professional Liability (E&O)'
  | 'Commercial Auto'
  | 'Commercial Umbrella'
  | 'Directors & Officers (D&O)'
  | string;

export type InsuranceCompany =
  | 'Travelers Insurance'
  | 'Chubb'
  | 'The Hartford'
  | 'Liberty Mutual'
  | 'CNA Financial'
  | 'Nationwide Commercial'
  | 'AIG Specialty'
  | string;

export interface InsuranceCompanySetting {
  id: string;
  name: string;
  code?: string;
  rating: string;
  contactEmail: string;
  phone: string;
  status: 'Active' | 'Inactive';
  notes?: string;
}

export interface RiskCategorySetting {
  id: string;
  name: string;
  code?: string;
  description?: string;
  status: 'Active' | 'Inactive';
  applyGraTax?: boolean;
  applyVat?: boolean;
  applyNicStickerFee?: boolean;
}

export interface RiskTypeSetting {
  id: string;
  name: string;
  category: string;
  description: string;
  status: 'Active' | 'Inactive';
  brokeragePercentage?: number;
  applyGraTax?: boolean;
  applyVat?: boolean;
  applyNicStickerFee?: boolean;
}

export interface CurrencySetting {
  id: string;
  code: string;
  name: string;
  symbol: string;
  exchangeRateToBase: number; // Conversion multiplier relative to Base Currency (1 Base = X Foreign)
  isBaseCurrency?: boolean;
  status: 'Active' | 'Inactive';
  lastUpdated: string;
}

export interface BranchSetting {
  id: string;
  name: string;
  code: string;
  location: string;
  address: string;
  manager: string;
  phone: string;
  email: string;
  status: 'Active' | 'Inactive';
}

export interface TaxSettings {
  id: string;
  withholdingTaxPercentage: number;
  graTaxPercentage?: number;
  vatPercentage?: number;
  withholdingTaxEffectiveDate?: string;
  vatEffectiveDate?: string;
  withholdingTaxSchedule?: TaxRatePeriodSetting[];
  vatSchedule?: TaxRatePeriodSetting[];
  taxRates?: TaxRateSetting[];
  lastUpdated?: string;
}

export interface TaxRatePeriodSetting {
  id: string;
  percentage: number;
  effectiveDate: string;
  /** Legacy duration fields are retained when reading previously saved schedules. */
  duration?: number;
  durationUnit?: 'days' | 'months' | 'years';
}

export interface TaxRateSetting {
  id: string;
  name: string;
  percentage: number;
}

export type PermissionKey =
  | 'create_dashboard' | 'read_dashboard' | 'update_dashboard' | 'delete_dashboard'
  | 'create_marketing' | 'read_marketing' | 'update_marketing' | 'delete_marketing'
  | 'create_clients' | 'read_clients' | 'update_clients' | 'delete_clients'
  | 'create_policies' | 'read_policies' | 'update_policies' | 'delete_policies'
  | 'create_claims' | 'read_claims' | 'update_claims' | 'delete_claims'
  | 'create_accounts' | 'read_accounts' | 'update_accounts' | 'delete_accounts'
  | 'create_reports' | 'read_reports' | 'update_reports' | 'delete_reports'
  | 'create_settings' | 'read_settings' | 'update_settings' | 'delete_settings';

export interface UserRole {
  id: string;
  name: string;
  description: string;
  permissions: PermissionKey[];
  isSystem?: boolean;
  createdAt?: string;
}

export interface UserAccount {
  id: string;
  name: string;
  email: string;
  roleId: string;
  /** Additional permission sets; roleId remains for legacy compatibility. */
  roleIds?: string[];
  roleName: string;
  department: string;
  status: 'Active' | 'Pending Invite' | 'Suspended';
  lastActive: string;
  avatarColor?: string;
  customPermissions?: PermissionKey[];
  targetAmount?: number;
  targetYear?: string;
  lastInviteSent?: string;
}

export type PolicyStatus = 'Active' | 'Expiring Soon' | 'In Renewal' | 'Expired' | 'Lapsed';
export type PaymentStatus = 'Paid' | 'Outstanding' | 'Part Payment';

export interface Policy {
  id: string;
  clientId: string;
  clientName: string;
  policyNumber: string;
  riskType: RiskType;
  insuranceCompany: InsuranceCompany;
  effectiveDate: string;
  expirationDate: string;
  annualPremium: number;
  coverageLimit: string;
  status: PolicyStatus;
  paymentStatus: PaymentStatus;
  autoRenewal: boolean;
  documentIds: string[];
  daysRemaining?: number;
  inceptionDate?: string;
  currency?: string;
  businessType?: 'New' | 'Renewal';
  exchangeRate?: number;
  nicCharges?: number;
  nicPercentage?: number;
  brokeragePercentage?: number;
  paidAmount?: number;
  isImmutable?: boolean;
  brokeragePaidByCompany?: boolean;
  brokeragePaidAmount?: number;
  riskDescription?: string;
  relationshipOfficer?: string;
  relationshipOfficerId?: string;
  branchId?: string;
  branchName?: string;
}

export type DocumentCategory =
  | 'Policy Certificate'
  | 'Loss Run'
  | 'Inspection Report'
  | 'Endorsement'
  | 'Claim Evidence'
  | 'Tax & Financial'
  | 'Onboarding Form';

export interface DocumentItem {
  id: string;
  clientId: string;
  clientName?: string;
  policyId?: string;
  claimId?: string;
  title: string;
  category: DocumentCategory;
  fileName: string;
  fileSize: string;
  mimeType: string;
  uploadedAt: string;
  vaultStatus: 'Encrypted (AES-256)' | 'Verified' | 'Pending OCR' | 'Metadata only';
  secureHash: string;
  extractedData?: {
    policyNumber?: string;
    insuranceCompanyName?: string;
    coverageLimit?: string;
    annualPremium?: string;
    expirationDate?: string;
    keyTerms?: string[];
    summary?: string;
  };
}

export type ClaimStatus =
  | 'Under Review'
  | 'Approved'
  | 'Repudiated'
  | 'Paid'
  | 'Discharge Voucher'
  | 'Outstanding'
  | 'Pending Client Docs'
  | 'Notification'
  | (string & {});

export interface ClaimStatusSetting {
  id: string;
  name: string;
  percentage: number;
}

export interface ClaimActivity {
  id: string;
  timestamp: string;
  title: string;
  description: string;
  actor: string;
  notificationSent?: {
    channel: 'Email' | 'SMS' | 'Both';
    recipient: string;
    deliveredAt: string;
  };
}

export interface Claim {
  id: string;
  clientId: string;
  clientName: string;
  policyId: string;
  policyNumber: string;
  riskType: RiskType;
  claimNumber: string;
  title: string;
  lossDate: string;
  filedDate: string;
  status: ClaimStatus;
  claimedAmount: number;
  approvedAmount?: number;
  settledAmount?: number;
  finalized?: boolean;
  lossDescription: string;
  location: string;
  claimantContact: string;
  adjusterName: string;
  notes: string;
  evidenceDocIds: string[];
  activityLog: ClaimActivity[];
  aiAssessment?: {
    riskLevel: string;
    coverageScopeScore: number;
    recommendation: string;
    keyFactors: string[];
    suggestedNextSteps: string[];
  };
}

export interface RenewalReminder {
  id: string;
  policyId: string;
  clientId: string;
  clientName: string;
  policyName: string;
  policyNumber: string;
  insuranceCompany: InsuranceCompany;
  expirationDate: string;
  daysToExpiry: number;
  scheduledDate: string;
  status: 'Scheduled' | 'Sent' | 'Delivered' | 'Action Taken' | 'Overdue';
  channel: CommunicationChannel;
  emailSubject: string;
  emailBody: string;
  smsText: string;
  sentAt?: string;
  premium: number;
}

export interface NotificationLog {
  id: string;
  recipient: string;
  clientName: string;
  channel: 'Email' | 'SMS';
  type: 'Renewal Reminder' | 'Claim Status Alert' | 'Onboarding Notice' | 'Policy Expiry Warning';
  subjectOrTitle: string;
  contentSnippet: string;
  timestamp: string;
  status: 'Delivered' | 'Opened' | 'Clicked';
}

export interface CoverageGapItem {
  coverageType: string;
  gapReason: string;
  priority: 'High' | 'Medium' | 'Low';
  estimatedCost: string;
}

export interface CoverageAudit {
  clientId: string;
  overallHealthScore: number;
  riskGrade: string;
  identifiedGaps: CoverageGapItem[];
  recommendations: string[];
  lastAuditedAt: string;
}

export type ProspectStage = 'Prospecting' | 'Qualification' | 'Proposal' | 'Negotiation' | 'Closed Won' | 'Closed Lost';

export interface Prospect {
  id: string;
  companyName: string;
  contactName: string;
  email: string;
  phone: string;
  clientType: 'Corporate' | 'Individual';
  leadSource?: string;
  industry: string;
  ein: string;
  address: string;
  location: string;
  riskProfile: RiskLevel;
  preferredChannel: CommunicationChannel;
  lineOfBusiness: string;
  estimatedPremium: number;
  probability: number;
  stage: ProspectStage;
  expectedCloseDate: string;
  assignedOfficer: string;
  notes: string;
  lastContactDate: string;
  date?: string;
}

export interface Segment {
  id: string;
  name: string;
  description: string;
  clientCount: number;
  criteria: string;
}

export interface Campaign {
  id: string;
  name: string;
  subject: string;
  body: string;
  segment: string;
  channel: 'Email' | 'SMS' | 'Newsletter';
  sentCount: number;
  date: string;
  status: 'Sent' | 'Scheduled' | 'Draft';
  openRate: number;
  clickRate: number;
  conversions: number;
}

export interface PaymentTransaction {
  id: string;
  policyId: string;
  policyNumber: string;
  clientName: string;
  amount: number;
  currency: string;
  method: string;
  reference: string;
  date: string;
  notes?: string;
}


