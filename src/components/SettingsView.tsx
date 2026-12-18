import { AnimatePresence, motion } from 'motion/react';
import { Table, TableHead, TableBody, TableRow, TableHeader, TableCell } from './Table';
import { saveToDb, deleteFromDb } from '../database';
import { auth, inviteUser } from '../supabase';
import { apiUrl } from '../apiUrl';
import { SettingsControlsBar, SETTINGS_ACTION_BUTTON_CLASS } from './SettingsControlsBar';
import React, { useState, useMemo, useEffect } from 'react';
import {
  Building2,
  Shield,
  Users,
  Plus,
  CheckCircle2,
  XCircle,
  Edit2,
  Trash2,
  ExternalLink,
  Mail,
  Phone,
  Lock,
  UserPlus,
  Key,
  X,
  Layers,
  Sparkles,
  RefreshCw,
  AlertCircle,
  Filter,
  SlidersHorizontal,
  Check,
  Send,
  ShieldAlert,
  ShieldCheck,
  Loader2,
  FileDown,
  Building,
  Coins,
  DollarSign,
  Globe,
  ArrowLeftRight,
  Calculator,
  TrendingUp,
  AlertTriangle,
  Percent,
  Clock,
  User,
} from 'lucide-react';
import { Combobox } from './Combobox';
import { FilterDropdown } from './FilterDropdown';
import { ModuleNavigation } from './ModuleNavigation';
import { RoleManagementView } from './RoleManagementView';
import {
  InsuranceCompanySetting,
  RiskCategorySetting,
  RiskTypeSetting,
  UserAccount,
  UserRole,
  PermissionKey,
  CurrencySetting,
  BranchSetting,
  Claim,
  ClaimStatusSetting,
  Policy,
  TaxSettings,
  TaxRateSetting,
} from '../types';
import { formatAccounting, parseAccounting } from '../utils/formatUtils';
import { PERMISSIONS_LIST, INITIAL_CURRENCIES, INITIAL_RISK_CATEGORIES, INITIAL_BRANCHES, INITIAL_TAX_SETTINGS, INITIAL_CLAIM_STATUSES } from '../mockData';

import { generateUserGuide } from '../utils/generateUserGuide';
import { getCollectedPremium } from '../utils/policyFinancials';

const generateRiskCategoryCode = (name: string) => {
  const words = name
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toUpperCase()
    .match(/[A-Z0-9]+/g) || [];

  return words
    .filter((word) => !['AND', 'FOR', 'OF', 'THE'].includes(word))
    .map((word) => word.slice(0, 3))
    .join('-');
};

type TaxRateType = 'wht' | 'vat';

type TaxRateHistoryEntry = {
  id: string;
  taxType: TaxRateType;
  percentage: number;
  effectiveDate: string;
  changedBy: string;
  changedAt: string;
  status: 'Active' | 'Expired' | string;
};

interface SettingsViewProps {
  activeModule: 'companies' | 'riskTypes' | 'users' | 'currencies' | 'branches' | 'taxes' | 'claimStatuses';
  policies?: Policy[];
  claims?: Claim[];
  insuranceCompanies: InsuranceCompanySetting[];
  setInsuranceCompanies: React.Dispatch<React.SetStateAction<InsuranceCompanySetting[]>>;
  riskCategories?: RiskCategorySetting[];
  setRiskCategories?: React.Dispatch<React.SetStateAction<RiskCategorySetting[]>>;
  riskTypes: RiskTypeSetting[];
  setRiskTypes: React.Dispatch<React.SetStateAction<RiskTypeSetting[]>>;
  users: UserAccount[];
  setUsers: React.Dispatch<React.SetStateAction<UserAccount[]>>;
  roles: UserRole[];
  setRoles: React.Dispatch<React.SetStateAction<UserRole[]>>;
  currencies?: CurrencySetting[];
  setCurrencies?: React.Dispatch<React.SetStateAction<CurrencySetting[]>>;
  branches?: BranchSetting[];
  setBranches?: React.Dispatch<React.SetStateAction<BranchSetting[]>>;
  taxSettings?: TaxSettings;
  setTaxSettings?: React.Dispatch<React.SetStateAction<TaxSettings>>;
  claimStatuses?: ClaimStatusSetting[];
  setClaimStatuses?: React.Dispatch<React.SetStateAction<ClaimStatusSetting[]>>;
}

export const SettingsView: React.FC<SettingsViewProps> = ({
  activeModule,
  policies = [],
  claims = [],
  insuranceCompanies,
  setInsuranceCompanies,
  riskCategories,
  setRiskCategories,
  riskTypes,
  setRiskTypes,
  users,
  setUsers,
  roles,
  setRoles,
  currencies,
  setCurrencies,
  branches,
  setBranches,
  taxSettings,
  setTaxSettings,
  claimStatuses,
  setClaimStatuses,
}) => {
  const activeTab = activeModule;
  const [userSubTab, setUserSubTab] = useState<'accounts' | 'roles'>('accounts');
  const [riskSubTab, setRiskSubTab] = useState<'categories' | 'types'>('categories');

  // Local fallback for Risk Categories, Currencies, Branches & Tax Settings
  const [localRiskCategories, setLocalRiskCategories] = useState<RiskCategorySetting[]>(INITIAL_RISK_CATEGORIES);
  const categoryList = riskCategories || localRiskCategories;
  const updateRiskCategories = setRiskCategories || setLocalRiskCategories;

  const [localCurrencies, setLocalCurrencies] = useState<CurrencySetting[]>(INITIAL_CURRENCIES);
  const currencyList = currencies || localCurrencies;
  const updateCurrencies = setCurrencies || setLocalCurrencies;

  const [localBranches, setLocalBranches] = useState<BranchSetting[]>(INITIAL_BRANCHES);
  const branchList = branches || localBranches;
  const updateBranches = setBranches || setLocalBranches;

  const [localTaxSettings, setLocalTaxSettings] = useState<TaxSettings>(INITIAL_TAX_SETTINGS);
  const currentTaxSettings = taxSettings || localTaxSettings;
  const updateTaxSettings = setTaxSettings || setLocalTaxSettings;

  const [localClaimStatus, setLocalClaimStatus] = useState<ClaimStatusSetting[]>(INITIAL_CLAIM_STATUSES);
  const claimStatusList = claimStatuses || localClaimStatus;
  const updateClaimStatuses = setClaimStatuses || setLocalClaimStatus;
  const [isClaimStatusFormOpen, setIsClaimStatusFormOpen] = useState(false);
  const [editingClaimStatus, setEditingClaimStatus] = useState<ClaimStatusSetting | null>(null);
  const [claimStatusForm, setClaimStatusForm] = useState({ name: '', percentage: '0' });
  const [claimStatusFormError, setClaimStatusFormError] = useState('');
  const [claimStatusSearch, setClaimStatusSearch] = useState('');

  const [taxForm, setTaxForm] = useState({
    withholdingTaxPercentage: String(currentTaxSettings?.withholdingTaxPercentage ?? 7.5),
    vatPercentage: String(currentTaxSettings?.vatPercentage ?? currentTaxSettings?.graTaxPercentage ?? 15),
    withholdingTaxEffectiveDate: '',
    vatEffectiveDate: '',
  });
  const [taxSaving, setTaxSaving] = useState<TaxRateType | null>(null);
  const [taxEditType, setTaxEditType] = useState<TaxRateType | null>(null);
  const [taxHistoryType, setTaxHistoryType] = useState<TaxRateType | null>(null);
  const [taxHistory, setTaxHistory] = useState<TaxRateHistoryEntry[]>([]);
  const [taxEffectiveDateFallback, setTaxEffectiveDateFallback] = useState<Partial<Record<TaxRateType, string>>>({});
  const [taxHistoryLoading, setTaxHistoryLoading] = useState(false);
  const [taxHistoryError, setTaxHistoryError] = useState('');
  const [taxRateForm, setTaxRateForm] = useState({ name: '', percentage: '' });
  const [taxRateFormError, setTaxRateFormError] = useState('');
  const [isTaxRateFormOpen, setIsTaxRateFormOpen] = useState(false);

  React.useEffect(() => {
    setTaxForm((form) => ({
      ...form,
      withholdingTaxPercentage: String(currentTaxSettings?.withholdingTaxPercentage ?? 7.5),
      vatPercentage: String(currentTaxSettings?.vatPercentage ?? currentTaxSettings?.graTaxPercentage ?? 15),
    }));
  }, [currentTaxSettings?.withholdingTaxPercentage, currentTaxSettings?.vatPercentage, currentTaxSettings?.graTaxPercentage]);

  const getTaxAuthHeaders = async () => {
    const user = auth.currentUser;
    if (!user) throw new Error('Your session has expired. Please sign in again.');
    const token = await user.getIdToken();
    return { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' };
  };

  const handleOpenTaxHistory = async (type: TaxRateType) => {
    setTaxHistoryType(type);
    setTaxHistory([]);
    setTaxHistoryError('');
    setTaxHistoryLoading(true);
    try {
      const headers = await getTaxAuthHeaders();
      const response = await fetch(apiUrl(`/api/tax-rates/${type}/history`), { headers });
      const payload = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(payload.error || payload.message || 'Could not load tax rate history.');
      const historyEntries = Array.isArray(payload) ? payload : Array.isArray(payload.history) ? payload.history : [];
      setTaxHistory(historyEntries);
      const latest = historyEntries[0] as TaxRateHistoryEntry | undefined;
      if (latest?.effectiveDate) setTaxEffectiveDateFallback((dates) => ({ ...dates, [type]: latest.effectiveDate }));
    } catch (error) {
      setTaxHistoryError(error instanceof Error ? error.message : 'Could not load tax rate history.');
    } finally {
      setTaxHistoryLoading(false);
    }
  };

  const handleSaveTaxSettings = async (type: TaxRateType) => {
    const rawRate = type === 'wht'
      ? taxForm.withholdingTaxPercentage
      : taxForm.vatPercentage;
    const percentage = Number(rawRate);

    if (rawRate.trim() === '' || !Number.isFinite(percentage) || percentage < 0 || percentage > 100) {
      showToast(`Enter a valid ${type.toUpperCase()} rate between 0 and 100%.`);
      return;
    }

    setTaxSaving(type);
    try {
      const headers = await getTaxAuthHeaders();
      const response = await fetch(apiUrl(`/api/tax-rates/${type}`), {
        method: 'POST',
        headers,
        body: JSON.stringify({ percentage, effectiveDate: type === 'wht' ? taxForm.withholdingTaxEffectiveDate : taxForm.vatEffectiveDate }),
      });
      const payload = await response.json().catch(() => ({}));
      if (!response.ok) {
        throw new Error(payload.error || payload.message || `Could not save ${type.toUpperCase()} rate.`);
      }

      const updated: TaxSettings = {
        ...currentTaxSettings,
        id: currentTaxSettings.id || 'default',
        ...(type === 'wht'
          ? { withholdingTaxPercentage: percentage, withholdingTaxEffectiveDate: taxForm.withholdingTaxEffectiveDate }
          : { vatPercentage: percentage, graTaxPercentage: percentage, vatEffectiveDate: taxForm.vatEffectiveDate }),
        lastUpdated: payload.lastUpdated || new Date().toISOString().slice(0, 10),
      };
      updateTaxSettings(updated);
      setTaxEditType(null);
      showToast(payload.changed === false
        ? `${type.toUpperCase()} rate is already up to date.`
        : `${type.toUpperCase()} rate updated to ${percentage}%.`);

    } catch (error) {
      console.error(`Error saving ${type.toUpperCase()} rate:`, error);
      showToast(error instanceof Error ? error.message : `Could not save ${type.toUpperCase()} rate. Please try again.`);
    } finally {
      setTaxSaving(null);
    }
  };

  const handleCreateTaxRate = async () => {
    const name = taxRateForm.name.trim();
    const percentage = Number(taxRateForm.percentage);
    if (!name || taxRateForm.percentage === '' || !Number.isFinite(percentage) || percentage < 0 || percentage > 100) {
      setTaxRateFormError('Enter a name and a rate between 0 and 100%.');
      return;
    }
    if ((currentTaxSettings.taxRates || []).some((rate) => rate.name.trim().toLocaleLowerCase() === name.toLocaleLowerCase())) {
      setTaxRateFormError('A tax rate with this name already exists.');
      return;
    }

    const newRate: TaxRateSetting = { id: `tax-rate-${Date.now()}`, name, percentage };
    const updated: TaxSettings = {
      ...currentTaxSettings,
      id: currentTaxSettings.id || 'default',
      taxRates: [newRate, ...(currentTaxSettings.taxRates || [])],
      lastUpdated: new Date().toISOString().split('T')[0],
    };
    try {
      await saveToDb('tax_settings', updated.id, updated);
    } catch (error) {
      console.error('Error creating tax rate:', error);
      setTaxRateFormError('Could not create this tax rate. Please try again.');
      return;
    }

    updateTaxSettings(updated);
    setTaxRateForm({ name: '', percentage: '' });
    setTaxRateFormError('');
    setIsTaxRateFormOpen(false);
    showToast(`Created tax rate: ${newRate.name}`);
  };

  // Search & Filter state
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'Active' | 'Inactive'>('all');
  const [categoryFilter, setCategoryFilter] = useState<string>('all');
  const [roleFilter, setRoleFilter] = useState<string>('all');

  useEffect(() => {
    setSearchTerm('');
    setStatusFilter('all');
    setCategoryFilter('all');
    setRoleFilter('all');
    setClaimStatusSearch('');
  }, [activeTab]);

  // Notification Toast state
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 3500);
  };

  const openClaimStatusForm = (status?: ClaimStatusSetting) => {
    setEditingClaimStatus(status || null);
    setClaimStatusForm(status
      ? { name: status.name, percentage: String(status.percentage) }
      : { name: '', percentage: '0' });
    setClaimStatusFormError('');
    setIsClaimStatusFormOpen(true);
  };

  const closeClaimStatusForm = () => {
    setIsClaimStatusFormOpen(false);
    setEditingClaimStatus(null);
    setClaimStatusFormError('');
  };

  const handleSaveClaimStatus = async (event: React.FormEvent) => {
    event.preventDefault();
    const name = claimStatusForm.name.trim();
    const percentage = Number(claimStatusForm.percentage);
    if (!name) {
      setClaimStatusFormError('Enter a claim status name.');
      return;
    }
    if (!claimStatusForm.percentage.trim() || !Number.isFinite(percentage) || percentage < 0 || percentage > 100) {
      setClaimStatusFormError('Enter a percentage from 0 to 100.');
      return;
    }
    if (
      editingClaimStatus
      && name !== editingClaimStatus.name
      && claims.some((claim) => claim.status === editingClaimStatus.name)
    ) {
      setClaimStatusFormError('This status is used by existing claims and cannot be renamed.');
      return;
    }
    if (claimStatusList.some((status) =>
      status.name.toLocaleLowerCase() === name.toLocaleLowerCase() && status.id !== editingClaimStatus?.id
    )) {
      setClaimStatusFormError('A claim status with this name already exists.');
      return;
    }

    const status: ClaimStatusSetting = {
      id: editingClaimStatus?.id || `claim-status-${Date.now()}`,
      name,
      percentage,
    };
    try {
      await saveToDb('claim_statuses', status.id, status);
    } catch (error) {
      console.error('Unable to save claim status:', error);
      setClaimStatusFormError('Could not save this claim status. Please try again.');
      return;
    }

    updateClaimStatuses((current) => editingClaimStatus
      ? current.map((item) => item.id === status.id ? status : item)
      : [...current, status]);
    showToast(`${editingClaimStatus ? 'Updated' : 'Created'} claim status: ${status.name}`);
    closeClaimStatusForm();
  };

  // -------------------------------------------------------------
  // MODAL STATES
  // -------------------------------------------------------------

  // Currency Modal State
  const [isCurrencyModalOpen, setIsCurrencyModalOpen] = useState(false);
  const [editingCurrency, setEditingCurrency] = useState<CurrencySetting | null>(null);
  const [currencyForm, setCurrencyForm] = useState<Partial<CurrencySetting>>({
    code: '',
    name: '',
    symbol: '$',
    status: 'Active',
  });

  // Branch Modal State
  const [isBranchModalOpen, setIsBranchModalOpen] = useState(false);
  const [editingBranch, setEditingBranch] = useState<BranchSetting | null>(null);
  const [branchForm, setBranchForm] = useState<Partial<BranchSetting>>({
    name: '',
    code: '',
    location: '',
    address: '',
    manager: '',
    phone: '',
    email: '',
    status: 'Active',
  });

  // Insurance Company Modal State
  const [isCompanyModalOpen, setIsCompanyModalOpen] = useState(false);
  const [editingCompany, setEditingCompany] = useState<InsuranceCompanySetting | null>(null);
  const [companyForm, setCompanyForm] = useState<Partial<InsuranceCompanySetting>>({
    name: '',
    code: '',
    rating: 'A++ (Superior)',
    contactEmail: '',
    phone: '',
    status: 'Active',
    notes: '',
  });

  // Risk Category Modal State
  const [isCategoryModalOpen, setIsCategoryModalOpen] = useState(false);
  const [editingCategory, setEditingCategory] = useState<RiskCategorySetting | null>(null);
  const [categoryForm, setCategoryForm] = useState<Partial<RiskCategorySetting>>({
    name: '',
    code: '',
    description: '',
    status: 'Active',
  });

  // Risk Type Modal State
  const [isRiskModalOpen, setIsRiskModalOpen] = useState(false);
  const [editingRisk, setEditingRisk] = useState<RiskTypeSetting | null>(null);
  const [riskForm, setRiskForm] = useState<Partial<RiskTypeSetting>>({
    name: '',
    category: 'Casualty & Operations',
    description: '',
    status: 'Active',
    brokeragePercentage: 15,
    applyNicStickerFee: true,
  });

  // User Account Modal State
  const [isUserModalOpen, setIsUserModalOpen] = useState(false);
  const [editingUser, setEditingUser] = useState<UserAccount | null>(null);
  const [userForm, setUserForm] = useState<{
    name: string;
    email: string;
    roleId: string;
    department: string;
    status: 'Active' | 'Pending Invite' | 'Suspended';
    targetAmount?: number;
    targetYear?: string;
  }>({
    name: '',
    email: '',
    roleId: [...roles].sort((a, b) => a.permissions.length - b.permissions.length)[0]?.id || '',
    department: 'Commercial Lines',
    status: 'Pending Invite',
    targetAmount: 0,
    targetYear: new Date().getFullYear().toString(),
  });

  const [revenueGoalInput, setRevenueGoalInput] = useState<string>('0');
  const previewRoleIds = editingUser?.roleIds?.length && editingUser.roleIds[0] === userForm.roleId
    ? editingUser.roleIds
    : [userForm.roleId];
  const assignedUserRoles = roles.filter((role) => previewRoleIds.includes(role.id));
  const assignedRolePermissions = [...new Set(assignedUserRoles.flatMap((role) => role.permissions))];

  // Role Definition Modal State
  const [isRoleModalOpen, setIsRoleModalOpen] = useState(false);
  const [editingRole, setEditingRole] = useState<UserRole | null>(null);

  const [deleteConfirm, setDeleteConfirm] = useState<{ isOpen: boolean; message: string; onConfirm: () => Promise<void> | void } | null>(null);
  const [warningAlert, setWarningAlert] = useState<{ isOpen: boolean; message: string } | null>(null);
  const [isInviteLoading, setIsInviteLoading] = useState(false);
  const [loadingUsers, setLoadingUsers] = useState<Record<string, boolean>>({});

  const [roleForm, setRoleForm] = useState<{
    name: string;
    description: string;
    permissions: PermissionKey[];
  }>({
    name: '',
    description: '',
    permissions: [
      'read_dashboard',
      'create_clients', 'read_clients', 'update_clients',
      'create_policies', 'read_policies', 'update_policies',
    ],
  });

  // -------------------------------------------------------------
  // HANDLERS FOR INSURANCE COMPANIES
  // -------------------------------------------------------------
  const handleOpenCompanyModal = (comp?: InsuranceCompanySetting) => {
    if (comp) {
      setEditingCompany(comp);
      setCompanyForm({ ...comp });
    } else {
      setEditingCompany(null);
      setCompanyForm({
        name: '',
        code: `INS-${Math.floor(100 + Math.random() * 900)}`,
        rating: 'A++ (Superior)',
        contactEmail: '',
        phone: '',
        status: 'Active',
        notes: '',
      });
    }
    setIsCompanyModalOpen(true);
  };

  const handleSaveCompany = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!companyForm.name?.trim()) return;

    if (editingCompany) {
      const updated = { ...editingCompany, ...companyForm } as InsuranceCompanySetting;
      await saveToDb('insurance_companies', editingCompany.id, updated);
      showToast(`Updated Insurance Company: ${companyForm.name}`);
    } else {
      const newComp: InsuranceCompanySetting = {
        id: `comp-${Date.now()}`,
        name: companyForm.name.trim(),
        code: companyForm.code || `INS-${Math.floor(100 + Math.random() * 900)}`,
        rating: companyForm.rating || 'A (Excellent)',
        contactEmail: companyForm.contactEmail || 'underwriting@insurance.com',
        phone: companyForm.phone || '+1 (800) 555-0199',
        status: companyForm.status || 'Active',
        notes: companyForm.notes || '',
      };
      await saveToDb('insurance_companies', newComp.id, newComp);
      showToast(`Added New Insurance Company: ${newComp.name}`);
    }
    setIsCompanyModalOpen(false);
  };

  const handleToggleCompanyStatus = async (id: string) => {
    const company = insuranceCompanies.find(c => c.id === id);
    if (company) {
      const nextStatus = company.status === 'Active' ? 'Inactive' : 'Active';
      await saveToDb('insurance_companies', id, { ...company, status: nextStatus });
      showToast(`Insurance Company ${company.name} is now ${nextStatus}`);
    }
  };

  const handleDeleteCompany = async (id: string, name: string) => {
    const isConnected = policies.some(
      (p) => p.insuranceCompany?.toLowerCase() === name.toLowerCase()
    );

    if (isConnected) {
      const msg = `Cannot delete "${name}" because it is currently connected to active policies.`;
      setWarningAlert({ isOpen: true, message: msg });
      alert(msg);
      return;
    }

    setDeleteConfirm({
      isOpen: true,
      message: `Are you sure you want to remove ${name} from Insurance Companies?`,
      onConfirm: async () => {
        await deleteFromDb('insurance_companies', id);
        showToast(`Deleted Insurance Company: ${name}`);
      }
    });
  };

  // -------------------------------------------------------------
  // HANDLERS FOR RISK CATEGORIES
  // -------------------------------------------------------------
  const handleOpenCategoryModal = (cat?: RiskCategorySetting) => {
    if (cat) {
      setEditingCategory(cat);
      setCategoryForm({ ...cat });
    } else {
      setEditingCategory(null);
      setCategoryForm({
        name: '',
        code: '',
        description: '',
        status: 'Active',
      });
    }
    setIsCategoryModalOpen(true);
  };

  const handleSaveCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!categoryForm.name?.trim()) return;

    const trimmedName = categoryForm.name.trim();

    if (editingCategory) {
      const oldName = editingCategory.name;
      const updated = {
        ...editingCategory,
        ...categoryForm,
        name: trimmedName,
        code: generateRiskCategoryCode(trimmedName),
      } as RiskCategorySetting;
      await saveToDb('risk_categories', editingCategory.id, updated);
      
      if (oldName !== trimmedName) {
        // Sync risk types category name
        const affectedRisks = riskTypes.filter(r => r.category === oldName);
        for (const r of affectedRisks) {
          await saveToDb('risk_types', r.id, { ...r, category: trimmedName });
        }
      }
      showToast(`Updated Risk Category "${trimmedName}"`);
    } else {
      const newCat: RiskCategorySetting = {
        id: `cat-${Date.now()}`,
        name: trimmedName,
        code: generateRiskCategoryCode(trimmedName),
        description: categoryForm.description?.trim() || 'Standard underwriting category',
        status: categoryForm.status || 'Active',
      };
      await saveToDb('risk_categories', newCat.id, newCat);
      showToast(`Created Risk Category "${trimmedName}"`);
    }

    setIsCategoryModalOpen(false);
  };

  const handleToggleCategoryStatus = async (id: string) => {
    const category = categoryList.find(c => c.id === id);
    if (category) {
      const nextStatus = category.status === 'Active' ? 'Inactive' : 'Active';
      await saveToDb('risk_categories', id, { ...category, status: nextStatus });
      showToast(`Category "${category.name}" status updated to ${nextStatus}`);
    }
  };

  const handleDeleteCategory = (id: string, name: string) => {
    const associatedRiskTypes = riskTypes
      .filter((rt) => rt.category?.toLowerCase() === name.toLowerCase())
      .map((rt) => rt.name.toLowerCase());

    const isConnected = policies.some(
      (p) => p.riskType && associatedRiskTypes.includes(p.riskType.toLowerCase())
    );

    if (isConnected) {
      const msg = `Cannot delete risk category "${name}" because it contains Risk Types currently connected to active policies.`;
      setWarningAlert({ isOpen: true, message: msg });
      alert(msg);
      return;
    }

    const childCount = riskTypes.filter((r) => r.category === name).length;
    let message = '';
    if (childCount > 0) {
      message = `Category "${name}" has ${childCount} Risk Type(s) associated with it. Are you sure you want to delete this category?`;
    } else {
      message = `Are you sure you want to delete risk category "${name}"?`;
    }

    setDeleteConfirm({
      isOpen: true,
      message,
      onConfirm: async () => {
        await deleteFromDb('risk_categories', id);
        showToast(`Deleted risk category "${name}"`);
      }
    });
  };

  // -------------------------------------------------------------
  // HANDLERS FOR RISK TYPES
  // -------------------------------------------------------------
  const handleOpenRiskModal = (risk?: RiskTypeSetting, defaultCategory?: string) => {
    if (risk) {
      const applyVatVal = risk.applyVat ?? risk.applyGraTax ?? false;
      setEditingRisk(risk);
      setRiskForm({ ...risk, applyGraTax: applyVatVal, applyVat: applyVatVal });
    } else {
      setEditingRisk(null);
      const initialCat = defaultCategory || categoryList[0]?.name || 'Casualty & Operations';
      setRiskForm({
        name: '',
        category: initialCat,
        description: '',
        status: 'Active',
        brokeragePercentage: 15,
        applyGraTax: false,
        applyVat: false,
        applyNicStickerFee: true,
      });
    }
    setIsRiskModalOpen(true);
  };

  const handleSaveRisk = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!riskForm.name?.trim()) return;

    const isVatApplied = !!(riskForm.applyVat ?? riskForm.applyGraTax);

    if (editingRisk) {
      const updated = {
        ...editingRisk,
        ...riskForm,
        applyGraTax: isVatApplied,
        applyVat: isVatApplied,
        applyNicStickerFee: riskForm.applyNicStickerFee ?? true,
      } as RiskTypeSetting;
      await saveToDb('risk_types', editingRisk.id, updated);
      showToast(`Updated Risk Type: ${riskForm.name}`);
    } else {
      const newRisk: RiskTypeSetting = {
        id: `risk-${Date.now()}`,
        name: riskForm.name.trim(),
        category: riskForm.category || 'Casualty & Operations',
        description: riskForm.description || 'Standard corporate risk policy type.',
        status: riskForm.status || 'Active',
        brokeragePercentage: typeof riskForm.brokeragePercentage === 'number' ? riskForm.brokeragePercentage : 15,
        applyGraTax: isVatApplied,
        applyVat: isVatApplied,
        applyNicStickerFee: riskForm.applyNicStickerFee ?? true,
      };
      await saveToDb('risk_types', newRisk.id, newRisk);
      showToast(`Added New Risk Type: ${newRisk.name}`);
    }
    setIsRiskModalOpen(false);
  };

  const handleToggleRiskStatus = async (id: string) => {
    const risk = riskTypes.find(r => r.id === id);
    if (risk) {
      const nextStatus = risk.status === 'Active' ? 'Inactive' : 'Active';
      await saveToDb('risk_types', id, { ...risk, status: nextStatus });
      showToast(`Risk Type ${risk.name} is now ${nextStatus}`);
    }
  };

  const handleDeleteRisk = (id: string, name: string) => {
    const isConnected = policies.some(
      (p) => p.riskType?.toLowerCase() === name.toLowerCase()
    );

    if (isConnected) {
      const msg = `Cannot delete "${name}" because it is currently connected to active policies.`;
      setWarningAlert({ isOpen: true, message: msg });
      alert(msg);
      return;
    }

    setDeleteConfirm({
      isOpen: true,
      message: `Are you sure you want to remove ${name} from Risk Types?`,
      onConfirm: async () => {
        await deleteFromDb('risk_types', id);
        showToast(`Deleted Risk Type: ${name}`);
      }
    });
  };

  // -------------------------------------------------------------
  // HANDLERS FOR USER ACCOUNTS
  // -------------------------------------------------------------
  const handleOpenUserModal = (usr?: UserAccount) => {
    if (usr) {
      setEditingUser(usr);
      setUserForm({
        name: usr.name,
        email: usr.email,
        roleId: usr.roleId,
        department: usr.department,
        status: usr.status,
        targetAmount: usr.targetAmount || 0,
        targetYear: usr.targetYear || new Date().getFullYear().toString(),
      });
      setRevenueGoalInput(usr.targetAmount ? String(usr.targetAmount) : '0');
    } else {
      setEditingUser(null);
      setUserForm({
        name: '',
        email: '',
        roleId: [...roles].sort((a, b) => a.permissions.length - b.permissions.length)[0]?.id || '',
        department: 'Commercial Advisory',
        status: 'Pending Invite',
        targetAmount: 0,
        targetYear: new Date().getFullYear().toString(),
      });
      setRevenueGoalInput('0');
    }
    setIsUserModalOpen(true);
  };

  const handleSaveUser = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = userForm.name.trim();
    const cleanEmail = userForm.email.trim();
    if (!cleanName || !cleanEmail) return;
    const duplicateEmail = users.find((account) => account.id !== editingUser?.id
      && account.email.trim().toLowerCase() === cleanEmail.toLowerCase());
    if (duplicateEmail) {
      showToast(`An account for ${cleanEmail} already exists. Edit that account or resend its invitation.`);
      return;
    }
    if (!editingUser && !userForm.roleId) {
      showToast('Assign a permission set before sending the invitation.');
      return;
    }

    const matchedRole = roles.find((r) => r.id === userForm.roleId);
    const roleName = matchedRole ? matchedRole.name : 'Custom Role';

    if (editingUser) {
      const preservedRoleIds = editingUser.roleIds?.length ? editingUser.roleIds : [editingUser.roleId].filter(Boolean);
      const roleIds = userForm.roleId === preservedRoleIds[0] ? preservedRoleIds : [userForm.roleId].filter(Boolean);
      const updatedUser = {
        ...editingUser,
        name: cleanName,
        email: cleanEmail,
        roleId: userForm.roleId,
        roleIds,
        roleName: roleIds.map((id) => roles.find((role) => role.id === id)?.name).filter(Boolean).join(', '),
        department: userForm.department,
        status: editingUser.status,
        customPermissions: [],
        targetAmount: userForm.targetAmount,
        targetYear: userForm.targetYear,
      } as UserAccount;
      await saveToDb('users', editingUser.id, updatedUser);
      showToast(`Updated User: ${userForm.name}`);
    } else {
      const colors = ['bg-apple-blue', 'bg-indigo-500', 'bg-emerald-500', 'bg-blue-500', 'bg-purple-500', 'bg-teal-600'];
      const randomColor = colors[Math.floor(Math.random() * colors.length)];

      const newUser: UserAccount = {
        id: `usr-${Date.now()}`,
        name: cleanName,
        email: cleanEmail,
        roleId: userForm.roleId,
        roleIds: [userForm.roleId].filter(Boolean),
        roleName: roleName,
        department: userForm.department || 'Brokerage Operations',
        // A new account remains pending until the invitee signs in successfully.
        status: 'Pending Invite',
        lastActive: 'Just invited',
        avatarColor: randomColor,
        customPermissions: [],
        targetAmount: userForm.targetAmount,
        targetYear: userForm.targetYear,
      };
      
      try {
        setIsInviteLoading(true);
        await inviteUser(newUser.email);
        await saveToDb('users', newUser.id, {
          ...newUser,
          lastInviteSent: new Date().toISOString(),
        });
        showToast(`Provisioned User Account & Sent Invitation to ${newUser.email}`);
      } catch(err: any) {
        showToast('Invite Error: ' + err.message);
        return;
      } finally {
        setIsInviteLoading(false);
      }
    }
    setIsUserModalOpen(false);
  };

  const handleToggleUserStatus = async (id: string) => {
    const userToUpdate = users.find(u => u.id === id);
    if (!userToUpdate) return;
    if (userToUpdate.status === 'Pending Invite') {
      showToast('This account becomes active after the invitee signs in. Resend the invitation if needed.');
      return;
    }
    const nextStatus = userToUpdate.status === 'Active' ? 'Suspended' : 'Active';
    const updatedUser = { ...userToUpdate, status: nextStatus };
    await saveToDb('users', updatedUser.id, updatedUser);
    showToast(`User ${userToUpdate.name} status updated to ${nextStatus}`);
  };

  const handleResendInvite = async (user: UserAccount) => {
    if (user.status !== 'Pending Invite') {
      showToast('Only pending invitations can be resent.');
      return;
    }
    try {
      setLoadingUsers(prev => ({ ...prev, [user.id]: true }));
      await inviteUser(user.email);
      
      // Update the user record with lastInviteSent timestamp
      await saveToDb('users', user.id, {
        ...user,
        lastInviteSent: new Date().toISOString(),
      });

      showToast(`Invitation link resent to ${user.email}`);
    } catch (err: any) {
      showToast('Error resending invite: ' + err.message);
    } finally {
      setLoadingUsers(prev => ({ ...prev, [user.id]: false }));
    }
  };

  const handleDeleteUser = (id: string, name: string) => {
    setDeleteConfirm({
      isOpen: true,
      message: `Are you sure you want to remove user ${name}?`,
      onConfirm: async () => {
        await deleteFromDb('users', id);
        showToast(`Removed User Account: ${name}`);
      }
    });
  };

  // -------------------------------------------------------------
  // HANDLERS FOR ROLES & PERMISSIONS
  // -------------------------------------------------------------
  const handleOpenRoleModal = (role?: UserRole) => {
    if (role) {
      setEditingRole(role);
      setRoleForm({
        name: role.name,
        description: role.description,
        permissions: [...role.permissions],
      });
    } else {
      setEditingRole(null);
      setRoleForm({
        name: '',
        description: '',
        permissions: ['read_dashboard', 'create_policies', 'read_policies', 'update_policies'],
      });
    }
    setIsRoleModalOpen(true);
  };

  const handleSaveRole = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!roleForm.name.trim()) return;

    if (editingRole) {
      const updated = {
        ...editingRole,
        name: roleForm.name.trim(),
        description: roleForm.description,
        permissions: roleForm.permissions,
      } as UserRole;
      await saveToDb('roles', editingRole.id, updated);
      
      // Sync users assigned to this role
      const affectedUsers = users.filter(u => u.roleId === editingRole.id);
      for (const u of affectedUsers) {
        await saveToDb('users', u.id, { ...u, roleName: roleForm.name.trim() });
      }
      showToast(`Updated Role Definition: ${roleForm.name}`);
    } else {
      const newRole: UserRole = {
        id: `role-${Date.now()}`,
        name: roleForm.name.trim(),
        description: roleForm.description || 'Custom role with tailored workspace access.',
        permissions: roleForm.permissions,
        isSystem: false,
      };
      await saveToDb('roles', newRole.id, newRole);
      showToast(`Created New System Role: ${newRole.name}`);
    }
    setIsRoleModalOpen(false);
  };

  // -------------------------------------------------------------
  // HANDLERS FOR CURRENCIES
  // -------------------------------------------------------------
  const handleOpenCurrencyModal = (curr?: CurrencySetting) => {
    if (curr) {
      setEditingCurrency(curr);
      setCurrencyForm({ ...curr });
    } else {
      setEditingCurrency(null);
      setCurrencyForm({
        code: '',
        name: '',
        symbol: '$',
        status: 'Active',
      });
    }
    setIsCurrencyModalOpen(true);
  };

  const handleSaveCurrency = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currencyForm.code?.trim() || !currencyForm.name?.trim()) return;

    const formattedCode = currencyForm.code.trim().toUpperCase();

    if (editingCurrency) {
      const updated = {
        ...editingCurrency,
        ...currencyForm,
        code: formattedCode,
        lastUpdated: new Date().toISOString(),
      } as CurrencySetting;
      await saveToDb('currencies', editingCurrency.id, updated);
      showToast(`Updated Currency: ${formattedCode}`);
    } else {
      const newCurr: CurrencySetting = {
        id: `cur-${Date.now()}`,
        code: formattedCode,
        name: currencyForm.name.trim(),
        symbol: currencyForm.symbol?.trim() || '$',
        exchangeRateToBase: 1.0,
        isBaseCurrency: false,
        status: currencyForm.status || 'Active',
        lastUpdated: new Date().toISOString(),
      };
      await saveToDb('currencies', newCurr.id, newCurr);
      showToast(`Added New Currency: ${formattedCode}`);
    }
    setIsCurrencyModalOpen(false);
  };

  const handleToggleCurrencyStatus = async (id: string) => {
    const currency = currencyList.find(c => c.id === id);
    if (currency) {
      const nextStatus = currency.status === 'Active' ? 'Inactive' : 'Active';
      await saveToDb('currencies', id, { ...currency, status: nextStatus });
      showToast(`Currency ${currency.code} is now ${nextStatus}`);
    }
  };

  const handleDeleteCurrency = (id: string, code: string) => {
    const isConnected = policies.some(
      (p) => p.currency?.toLowerCase() === code.toLowerCase()
    );
    if (isConnected) {
      const msg = `Cannot delete "${code}" because it is currently connected to active policies.`;
      alert(msg);
      return;
    }
    setDeleteConfirm({
      isOpen: true,
      message: `Are you sure you want to remove ${code} from configured currencies?`,
      onConfirm: async () => {
        await deleteFromDb('currencies', id);
        showToast(`Deleted Currency: ${code}`);
      }
    });
  };

  // -------------------------------------------------------------
  // HANDLERS FOR BRANCHES
  // -------------------------------------------------------------
  const handleOpenBranchModal = (br?: BranchSetting) => {
    if (br) {
      setEditingBranch(br);
      setBranchForm({ ...br });
    } else {
      setEditingBranch(null);
      setBranchForm({
        name: '',
        code: `BR-${Math.floor(100 + Math.random() * 900)}`,
        location: '',
        address: '',
        manager: '',
        phone: '',
        email: '',
        status: 'Active',
      });
    }
    setIsBranchModalOpen(true);
  };

  const handleSaveBranch = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!branchForm.name?.trim()) return;

    if (editingBranch) {
      const updated = { ...editingBranch, ...branchForm } as BranchSetting;
      await saveToDb('branches', editingBranch.id, updated);
      showToast(`Updated Branch: ${branchForm.name}`);
    } else {
      const newBranch: BranchSetting = {
        id: `br-${Date.now()}`,
        name: branchForm.name.trim(),
        code: branchForm.code || `BR-${Math.floor(100 + Math.random() * 900)}`,
        location: branchForm.location || '',
        address: branchForm.address || '',
        manager: branchForm.manager || '',
        phone: branchForm.phone || '',
        email: branchForm.email || '',
        status: branchForm.status || 'Active',
      };
      await saveToDb('branches', newBranch.id, newBranch);
      showToast(`Added New Branch: ${newBranch.name}`);
    }
    setIsBranchModalOpen(false);
  };

  const handleToggleBranchStatus = async (id: string) => {
    const branch = branchList.find(b => b.id === id);
    if (branch) {
      const nextStatus = branch.status === 'Active' ? 'Inactive' : 'Active';
      await saveToDb('branches', id, { ...branch, status: nextStatus });
      showToast(`Branch ${branch.name} is now ${nextStatus}`);
    }
  };

  const handleDeleteBranch = (id: string, name: string) => {
    const isConnected = policies.some(
      (p) =>
        (p.branchId && p.branchId === id) ||
        (p.branchName?.toLowerCase() === name.toLowerCase())
    );

    if (isConnected) {
      const msg = `Cannot delete "${name}" because it is currently connected to active policies.`;
      setWarningAlert({ isOpen: true, message: msg });
      alert(msg);
      return;
    }

    setDeleteConfirm({
      isOpen: true,
      message: `Are you sure you want to remove branch ${name}?`,
      onConfirm: async () => {
        await deleteFromDb('branches', id);
        showToast(`Deleted Branch: ${name}`);
      }
    });
  };

  // -------------------------------------------------------------
  // FILTERED DATA DERIVATION
  // -------------------------------------------------------------
  const filteredCompanies = insuranceCompanies.filter((c) => {
    const matchesSearch =
      c.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
      (c.code && c.code.toLowerCase().includes(searchTerm.toLowerCase())) ||
      c.contactEmail.toLowerCase().includes(searchTerm.toLowerCase());
    const matchesStatus = statusFilter === 'all' || c.status === statusFilter;
    return matchesSearch && matchesStatus;
  });

  const filteredRisks = riskTypes.filter((r) => {
    const matchesSearch =
      r.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
      r.description.toLowerCase().includes(searchTerm.toLowerCase());
    const matchesStatus = statusFilter === 'all' || r.status === statusFilter;
    const matchesCategory = categoryFilter === 'all' || r.category === categoryFilter;
    return matchesSearch && matchesStatus && matchesCategory;
  });

  const filteredUsers = users.filter((u) => {
    const matchesSearch =
      u.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
      u.email.toLowerCase().includes(searchTerm.toLowerCase()) ||
      u.department.toLowerCase().includes(searchTerm.toLowerCase());
    const matchesStatus = statusFilter === 'all' || u.status === statusFilter;
    const matchesRole = roleFilter === 'all' || (u.roleIds?.length ? u.roleIds : [u.roleId]).includes(roleFilter);
    return matchesSearch && matchesStatus && matchesRole;
  });

  const totalRevenueGoal = useMemo(() => {
    return users.reduce((sum, u) => sum + (u.targetAmount || 0), 0);
  }, [users]);

  const realizedGrossCommission = useMemo(() => {
    let totalCommissionsEarned = 0;

    const getPolicyBrokerageRate = (pol: Policy) => {
      if (typeof pol.brokeragePercentage === 'number') {
        return pol.brokeragePercentage / 100;
      }
      if (!riskTypes) return 0.15;
      const rt = riskTypes.find(r => r.name.toLowerCase().trim() === (pol.riskType || '').toLowerCase().trim());
      if (rt && typeof rt.brokeragePercentage === 'number') {
        return rt.brokeragePercentage / 100;
      }
      return 0.15;
    };

    (policies || []).forEach((policy) => {
      totalCommissionsEarned += getCollectedPremium(policy) * getPolicyBrokerageRate(policy);
    });

    return totalCommissionsEarned;
  }, [policies, riskTypes]);

  const filteredBranches = branchList.filter((b) => {
    const matchesSearch =
      b.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
      b.code.toLowerCase().includes(searchTerm.toLowerCase()) ||
      b.location.toLowerCase().includes(searchTerm.toLowerCase()) ||
      b.manager.toLowerCase().includes(searchTerm.toLowerCase());
    const matchesStatus = statusFilter === 'all' || b.status === statusFilter;
    return matchesSearch && matchesStatus;
  });

  const filteredCurrencies = currencyList.filter((c) => {
    const matchesSearch =
      c.code.toLowerCase().includes(searchTerm.toLowerCase()) ||
      c.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
      c.symbol.toLowerCase().includes(searchTerm.toLowerCase());
    const matchesStatus = statusFilter === 'all' || c.status === statusFilter;
    return matchesSearch && matchesStatus;
  });

  const filteredCategories = categoryList.filter((c) => {
    const matchesSearch =
      c.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
      (c.code && c.code.toLowerCase().includes(searchTerm.toLowerCase())) ||
      (c.description && c.description.toLowerCase().includes(searchTerm.toLowerCase()));
    const matchesStatus = statusFilter === 'all' || c.status === statusFilter;
    return matchesSearch && matchesStatus;
  });

  const filteredClaimStatuses = claimStatusList.filter((status) =>
    status.name.toLowerCase().includes(claimStatusSearch.toLowerCase())
  );

  const allCategoryOptions = Array.from(
    new Set([
      ...categoryList.map((c) => c.name),
      ...riskTypes.map((r) => r.category),
    ])
  );

  return (
    <div className="space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-700">
      {/* Delete Confirmation Modal */}
      {<AnimatePresence>{deleteConfirm && deleteConfirm.isOpen && (
        <motion.div initial={{ opacity: 0, y: 14, scale: 0.99 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: 14, scale: 0.99 }} transition={{ duration: 0.4, ease: [0.22, 1, 0.36, 1] }} className="fixed inset-0 z-[100] bg-black/40 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white border border-black/[0.05] rounded-2xl w-full max-w-sm p-6 space-y-5 shadow-2xl animate-in fade-in zoom-in duration-200">
            <div className="flex items-center gap-3 text-rose-600">
              <AlertTriangle className="w-6 h-6" />
              <h3 className="font-normal text-lg tracking-tight">Confirm Deletion</h3>
            </div>
            <p className="text-black/60 font-medium text-body leading-relaxed">
              {deleteConfirm.message}
            </p>
            <div className="pt-2 flex items-center justify-end gap-2">
              <button
                onClick={() => setDeleteConfirm(null)}
                className="px-4 py-2 bg-teal-50 hover:bg-teal-100 text-teal-800 rounded-xl font-medium text-sm transition-colors"
              >
                Cancel
              </button>
              <button
                onClick={async () => {
                  if (deleteConfirm.onConfirm) {
                    await deleteConfirm.onConfirm();
                  }
                  setDeleteConfirm(null);
                }}
                className="px-4 py-2 bg-teal-700 hover:bg-teal-700 text-white font-normal rounded-xl shadow-md shadow-teal-900/20 text-sm transition-colors"
              >
                Delete
              </button>
            </div>
          </div>
        </motion.div>
      )}</AnimatePresence>}

      {/* Warning Alert Modal */}
      {<AnimatePresence>{warningAlert && warningAlert.isOpen && (
        <motion.div initial={{ opacity: 0, y: 14, scale: 0.99 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: 14, scale: 0.99 }} transition={{ duration: 0.4, ease: [0.22, 1, 0.36, 1] }} className="fixed inset-0 z-[100] bg-black/40 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white border border-black/[0.05] rounded-2xl w-full max-w-sm p-6 space-y-5 shadow-2xl animate-in fade-in zoom-in duration-200">
            <div className="flex items-center gap-3 text-amber-500">
              <ShieldAlert className="w-6 h-6" />
              <h3 className="font-normal text-lg tracking-tight">Action Blocked</h3>
            </div>
            <p className="text-black/60 font-medium text-body leading-relaxed">
              {warningAlert.message}
            </p>
            <div className="pt-2 flex items-center justify-end">
              <button
                onClick={() => setWarningAlert(null)}
                className="px-5 py-2 bg-teal-50 hover:bg-teal-100 text-teal-800 rounded-xl font-normal text-sm transition-colors"
              >
                Dismiss
              </button>
            </div>
          </div>
        </motion.div>
      )}</AnimatePresence>}
      {/* Toast Notification Banner */}
      {toastMessage && (
        <div className="fixed bottom-8 right-8 z-50 flex items-center gap-3 bg-apple-blue text-white px-6 py-4 rounded-[20px] shadow-2xl border border-white/20 text-sm font-normal animate-in slide-in-from-right-8 fade-in duration-500">
          <CheckCircle2 className="w-5 h-5" />
          <span>{toastMessage}</span>
        </div>
      )}

      {/* Settings Header Bar */}
      <div className="bg-white px-6 py-5 rounded-3xl border border-slate-100 shadow-sm flex flex-col xl:flex-row xl:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="flex items-center gap-3">
            <h2 className="text-2xl font-normal text-slate-900 tracking-tight">System Configuration</h2>
          </div>
          <p className="text-sm text-slate-500 max-w-lg">
            Manage your brokerage configuration, underwriting guidelines, and workspace authorization.
          </p>
        </div>
        <button
          onClick={() => generateUserGuide()}
          className="inline-flex shrink-0 items-center gap-2 self-start xl:self-center rounded-xl border border-teal-100 bg-teal-50 px-3.5 py-2 text-sm font-medium text-teal-800 shadow-sm transition-colors hover:bg-teal-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-600 focus-visible:ring-offset-2 group"
        >
          <FileDown className="w-4 h-4 transition-transform group-hover:scale-110" />
          Download User Guideline PDF
        </button>
      </div>

      {/* -------------------------------------------------------------------------------- */}
      {/* TAB 1: INSURANCE COMPANIES MANAGEMENT */}
      {/* -------------------------------------------------------------------------------- */}
      {activeTab === 'companies' && (
        <div className="space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-700">
          {/* Controls Bar */}
          <div className="flex flex-col sm:flex-row items-center justify-between gap-6">
            <SettingsControlsBar value={searchTerm} onChange={setSearchTerm} placeholder="Search insurance companies..." className="w-full flex-1 max-w-[60%]">
              <div className="ml-4 w-full sm:w-60">
                <Combobox
                  options={[
                    { value: 'all', label: 'All Statuses' },
                    { value: 'Active', label: 'Active' },
                    { value: 'Inactive', label: 'Inactive' }
                  ]}
                  value={statusFilter}
                  onChange={(val) => setStatusFilter(val as any)}
                  className="!h-[42px]"
                />
              </div>
            </SettingsControlsBar>
            <button
                type="button"
                onClick={() => handleOpenCompanyModal()}
                className={`${SETTINGS_ACTION_BUTTON_CLASS} ml-auto`}
              >
                <Plus className="w-5 h-5" />
                <span>Add Company</span>
              </button>
          </div>

          {/* List View of Insurance Companies */}
          <div className="apple-card overflow-hidden">
            <div className="overflow-x-auto">
              <Table aria-label="Insurance companies" className="w-full text-left border-collapse">
                <TableHead>
                  <TableRow className="bg-black/[0.02] border-b border-black/[0.05]">
                    <TableHeader className="py-4 px-6 text-micro font-normal text-black/40 uppercase tracking-widest">Insurer Company</TableHeader>
                    <TableHeader className="py-4 px-6 text-micro font-normal text-black/40 uppercase tracking-widest hidden md:table-cell">Rating</TableHeader>
                    <TableHeader className="py-4 px-6 text-micro font-normal text-black/40 uppercase tracking-widest hidden sm:table-cell">Contact</TableHeader>
                    <TableHeader className="py-4 px-6 text-micro font-normal text-black/40 uppercase tracking-widest hidden sm:table-cell">Phone</TableHeader>
                    <TableHeader className="py-4 px-6 text-micro font-normal text-black/40 uppercase tracking-widest">Status</TableHeader>
                    <TableHeader className="py-4 px-6 text-micro font-normal text-black/40 uppercase tracking-widest text-right">Actions</TableHeader>
                  </TableRow>
                </TableHead>
                <TableBody className="divide-y divide-black/[0.03]">
                  {filteredCompanies.map((comp) => (
                    <TableRow
                      key={comp.id}
                      className={`hover:bg-black/[0.01] transition-colors group ${
                        comp.status === 'Active' ? 'opacity-100' : 'opacity-65 grayscale-[0.3]'
                      }`}
                    >
                      <TableCell className="py-4 px-6">
                        <div className="flex items-center gap-3">
                          <div className="min-w-0">
                            <h4 className="font-normal text-apple-dark text-body">{comp.name}</h4>
                            <span className="text-micro text-black/40 uppercase tracking-wider block mt-0.5">
                              Code: {comp.code || 'INS'}
                            </span>
                          </div>
                        </div>
                      </TableCell>
                      <TableCell className="py-4 px-6 hidden md:table-cell">
                        <span className="text-xs font-normal text-amber-600 bg-amber-500/10 px-2 py-0.5 rounded-full">
                          {comp.rating}
                        </span>
                      </TableCell>
                      <TableCell className="py-4 px-6 hidden sm:table-cell">
                        <div className="flex items-center gap-1.5 text-helper text-black/50">
                          <Mail className="w-3.5 h-3.5 shrink-0 text-black/25" />
                          <span>{comp.contactEmail}</span>
                        </div>
                      </TableCell>
                      <TableCell className="py-4 px-6 hidden sm:table-cell">
                        <div className="flex items-center gap-1.5 text-helper text-black/50">
                          <Phone className="w-3.5 h-3.5 shrink-0 text-black/25" />
                          <span>{comp.phone}</span>
                        </div>
                      </TableCell>
                      <TableCell className="py-4 px-6">
                        <button
                          onClick={() => handleToggleCompanyStatus(comp.id)}
                          className={`text-micro font-normal uppercase tracking-wider px-2.5 py-1 rounded-full cursor-pointer transition-all ${
                            comp.status === 'Active'
                              ? 'bg-teal-700/10 text-teal-700 hover:bg-teal-700/20'
                              : 'bg-teal-700/10 text-teal-700 hover:bg-teal-700/20'
                          }`}
                        >
                          {comp.status}
                        </button>
                      </TableCell>
                      <TableCell className="py-4 px-6 text-right">
                        <div className="flex items-center justify-end gap-1">
                          <button
                            onClick={() => handleOpenCompanyModal(comp)}
                            className="p-2 hover:bg-teal-50 text-teal-700 hover:text-teal-800 rounded-xl transition-all"
                            title="Edit Insurer"
                          >
                            <Edit2 className="w-3.5 h-3.5" />
                          </button>
                          <button
                            onClick={() => handleDeleteCompany(comp.id, comp.name)}
                            className="p-2 hover:bg-teal-50 text-teal-700 hover:text-teal-800 rounded-xl transition-all"
                            title="Delete Insurer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          </div>

          {filteredCompanies.length === 0 && (
            <div className="apple-card p-24 text-center">
              <div className="w-16 h-16 rounded-full bg-black/5 flex items-center justify-center mx-auto mb-6">
                <Building className="w-8 h-8 text-black/20" />
              </div>
              <h3 className="text-xl font-normal text-apple-dark">No Companies Found</h3>
              <p className="text-sm font-medium text-black/40 mt-2 max-w-xs mx-auto">
                Adjust your search or add a new insurer to your system.
              </p>
            </div>
          )}
        </div>
      )}

      {/* -------------------------------------------------------------------------------- */}
      {/* TAB 2: RISK CATEGORIES & TYPES MANAGEMENT */}
      {activeTab === 'riskTypes' && (
        <div className="space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-700">
          <ModuleNavigation
            ariaLabel="Risk class sections"
            compact
            items={[
              { id: 'categories', label: 'Risk Categories' },
              { id: 'types', label: 'Risk Type' },
            ]}
            activeModule={riskSubTab}
            onNavigate={(moduleId) => {
              setRiskSubTab(moduleId as 'categories' | 'types');
              setSearchTerm('');
              setStatusFilter('all');
              if (moduleId === 'types') setCategoryFilter('all');
            }}
          />

          {/* SUBTAB 1: RISK CATEGORIES */}
          {riskSubTab === 'categories' && (
            <div className="space-y-6">
              {/* Controls Bar for Categories */}
              <div className="flex w-full items-center justify-between gap-4">
              <SettingsControlsBar value={searchTerm} onChange={setSearchTerm} placeholder="Search risk categories..." className="w-full flex-none max-w-[60%]">
                <div className="w-full sm:w-60">
                  <FilterDropdown
                    options={[
                      { value: 'all', label: 'All Statuses' },
                      { value: 'Active', label: 'Active' },
                      { value: 'Inactive', label: 'Inactive' }
                    ]}
                    value={statusFilter}
                    onChange={(val) => setStatusFilter(val as any)}
                    storageKey="smartbroker.settings.risk-categories.status"
                    className="!h-[42px]"
                  />
                </div>
                
              </SettingsControlsBar>
              <button
                  type="button"
                  onClick={() => handleOpenCategoryModal()}
                  className={`${SETTINGS_ACTION_BUTTON_CLASS} shrink-0`}
                >
                  <Plus className="w-5 h-5" />
                  <span>Create Category</span>
                </button>
              </div>

              {/* Grid View of Risk Categories */}
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                {filteredCategories.map((cat) => {
                  const childRisks = riskTypes.filter((r) => r.category === cat.name);
                  return (
                    <div
                      key={cat.id}
                      className={`apple-card p-6 flex flex-col justify-between group transition-all ${
                        cat.status === 'Active' ? 'opacity-100' : 'opacity-60 grayscale-[0.5]'
                      }`}
                    >
                      <div>
                        <div className="flex items-start justify-between gap-4 mb-4">
                          <div className="flex items-center gap-3">
                            <span className="text-micro font-normal px-2 py-0.5 bg-apple-blue/10 text-apple-blue rounded-[6px] uppercase tracking-widest border border-apple-blue/10">
                              {cat.code || 'CAT'}
                            </span>
                            <h3 className="font-normal text-apple-dark text-base truncate group-hover:text-apple-blue transition-colors">{cat.name}</h3>
                          </div>

                          <button
                            onClick={() => handleToggleCategoryStatus(cat.id)}
                            className={`text-micro font-normal uppercase tracking-widest px-2.5 py-1 rounded-full transition-all cursor-pointer ${
                              cat.status === 'Active'
                                ? 'bg-teal-700/10 text-teal-700 hover:bg-teal-700/20'
                                : 'bg-teal-700/10 text-teal-700 hover:bg-teal-700/20'
                            }`}
                          >
                            {cat.status}
                          </button>
                        </div>

                        <div className="flex items-center gap-1.5 flex-wrap mb-3.5">
                          {(cat.applyVat || cat.applyGraTax) && (
                            <span className="text-micro font-normal px-2 py-0.5 bg-emerald-500/10 text-emerald-800 rounded-md uppercase tracking-wider border border-emerald-500/20 flex items-center gap-1 shadow-xs">
                              <Percent className="w-2.5 h-2.5 text-emerald-600" /> Apply VAT ({currentTaxSettings?.vatPercentage ?? currentTaxSettings?.graTaxPercentage ?? 15}%)
                            </span>
                          )}
                          {(cat.applyNicStickerFee ?? true) && (
                            <span className="text-micro font-normal px-2 py-0.5 bg-amber-500/10 text-amber-800 rounded-md uppercase tracking-wider border border-amber-500/20 flex items-center gap-1 shadow-xs">
                              <ShieldCheck className="w-2.5 h-2.5 text-amber-600" /> Apply NIC Sticker Fee
                            </span>
                          )}
                        </div>

                        <p className="text-xs font-medium text-black/40 line-clamp-2 leading-relaxed h-10">
                          {cat.description || 'Standard underwriting category for corporate risk management.'}
                        </p>

                        <div className="mt-6 flex items-center gap-2">
                          <div className="flex -space-x-1.5 overflow-hidden">
                            {[1, 2, 3].map((i) => (
                              <div key={i} className="inline-block h-5 w-5 rounded-full ring-2 ring-white bg-black/[0.05] border border-black/[0.05]" />
                            ))}
                          </div>
                          <span className="text-micro font-normal text-black/30 uppercase tracking-widest">
                            {childRisks.length} Profiles Linked
                          </span>
                        </div>
                      </div>

                      <div className="mt-8 pt-4 border-t border-black/[0.03] flex items-center justify-between">
                        <button
                          onClick={() => {
                            setRiskSubTab('types');
                            setCategoryFilter(cat.name);
                          }}
                          className="text-micro font-normal text-teal-700 uppercase tracking-widest hover:underline flex items-center gap-1"
                        >
                          View Profiles
                          <ExternalLink className="w-3 h-3" />
                        </button>
                        <div className="flex items-center gap-2">
                          <button
                            onClick={() => handleOpenCategoryModal(cat)}
                            className="p-2 hover:bg-teal-50 text-teal-700 hover:text-teal-800 rounded-xl transition-all"
                          >
                            <Edit2 className="w-4 h-4" />
                          </button>
                          <button
                            onClick={() => handleDeleteCategory(cat.id, cat.name)}
                            className="p-2 hover:bg-teal-50 text-teal-700 hover:text-teal-800 rounded-xl transition-all"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>

              {filteredCategories.length === 0 && (
                <div className="apple-card p-24 text-center">
                  <div className="w-16 h-16 rounded-full bg-black/5 flex items-center justify-center mx-auto mb-6">
                    <SlidersHorizontal className="w-8 h-8 text-black/20" />
                  </div>
                  <h3 className="text-xl font-normal text-apple-dark">No Categories Found</h3>
                  <p className="text-sm font-medium text-black/40 mt-2 max-w-xs mx-auto">
                    Adjust your search or create a new risk category.
                  </p>
                </div>
              )}
            </div>
          )}

          {/* SUBTAB 2: RISK TYPES */}
          {riskSubTab === 'types' && (
            <>
              <div className="flex w-full items-center justify-between gap-4">
                <SettingsControlsBar
                  value={searchTerm}
                  onChange={setSearchTerm}
                  placeholder="Search risk types..."
                  className="w-full max-w-[60%] flex-none"
                >
                  <div className="flex w-full items-center gap-3 sm:w-auto">
                    <div className="w-48">
                      <FilterDropdown
                        options={[
                          { value: 'all', label: 'All Categories' },
                          ...allCategoryOptions.map((cat) => ({
                            value: cat,
                            label: cat
                          }))
                        ]}
                        value={categoryFilter}
                        onChange={(val) => setCategoryFilter(val)}
                        storageKey="smartbroker.settings.risk-types.category"
                        className="!h-[42px]"
                      />
                    </div>

                    <div className="w-44">
                      <FilterDropdown
                        options={[
                          { value: 'all', label: 'All Statuses' },
                          { value: 'Active', label: 'Active' },
                          { value: 'Inactive', label: 'Inactive' }
                        ]}
                        value={statusFilter}
                        onChange={(val) => setStatusFilter(val as any)}
                        storageKey="smartbroker.settings.risk-types.status"
                        className="!h-[42px]"
                      />
                    </div>
                  </div>
                </SettingsControlsBar>

                <button
                  type="button"
                  onClick={() => handleOpenRiskModal()}
                  className={`${SETTINGS_ACTION_BUTTON_CLASS} shrink-0`}
                >
                  <Plus className="w-5 h-5" />
                  <span>Add Risk Type</span>
                </button>
              </div>

              {/* Grid View of Risk Types */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                {filteredRisks.map((risk) => (
                  <div
                    key={risk.id}
                    className={`apple-card p-6 flex flex-col justify-between group transition-all ${
                      risk.status === 'Active' ? 'opacity-100' : 'opacity-60 grayscale-[0.5]'
                    }`}
                  >
                    <div>
                      <div className="flex items-start justify-between gap-4 mb-4">
                        <div className="min-w-0">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="text-micro font-normal px-2 py-0.5 bg-black/5 text-black/40 rounded-[6px] uppercase tracking-widest border border-black/[0.03]">
                              {risk.category}
                            </span>
                            {(() => {
                              const parentCat = categoryList.find(c => c.name.toLowerCase().trim() === (risk.category || '').toLowerCase().trim());
                              const inheritedVat = parentCat ? (parentCat.applyVat ?? parentCat.applyGraTax ?? false) : (risk.applyVat ?? risk.applyGraTax ?? false);
                              const inheritedNic = parentCat ? (parentCat.applyNicStickerFee ?? true) : (risk.applyNicStickerFee ?? true);
                              return (
                                <>
                                  {inheritedVat && (
                                    <span className="text-micro font-normal px-2 py-0.5 bg-emerald-100 text-emerald-800 rounded-md uppercase tracking-wider border border-emerald-300 flex items-center gap-1 shadow-xs">
                                      <Percent className="w-2.5 h-2.5 text-emerald-600" /> Apply VAT ({currentTaxSettings?.vatPercentage ?? currentTaxSettings?.graTaxPercentage ?? 15}%)
                                    </span>
                                  )}
                                  {inheritedNic && (
                                    <span className="text-micro font-normal px-2 py-0.5 bg-amber-100 text-amber-800 rounded-md uppercase tracking-wider border border-amber-300 flex items-center gap-1 shadow-xs">
                                      <ShieldCheck className="w-2.5 h-2.5 text-amber-600" /> Apply NIC Sticker Fee
                                    </span>
                                  )}
                                </>
                              );
                            })()}
                          </div>
                          <h3 className="font-normal text-apple-dark text-lg mt-2 truncate group-hover:text-apple-blue transition-colors">{risk.name}</h3>
                        </div>

                        <button
                          onClick={() => handleToggleRiskStatus(risk.id)}
                          className={`text-micro font-normal uppercase tracking-widest px-2.5 py-1 rounded-full transition-all cursor-pointer ${
                            risk.status === 'Active'
                              ? 'bg-teal-700/10 text-teal-700 hover:bg-teal-700/20'
                              : 'bg-teal-700/10 text-teal-700 hover:bg-teal-700/20'
                          }`}
                        >
                          {risk.status}
                        </button>
                      </div>

                      <p className="text-xs font-medium text-black/40 leading-relaxed bg-black/[0.02] p-4 rounded-[18px] border border-black/[0.03]">
                        {risk.description}
                      </p>

                      <div className="grid grid-cols-1 gap-3 mt-6">
                        <div className="p-3 rounded-2xl bg-black/[0.02] border border-black/[0.03]">
                          <span className="text-micro text-black/30 block font-normal uppercase tracking-widest mb-1 truncate">Brokerage</span>
                          <span className="text-xs font-normal text-emerald-600 block">{risk.brokeragePercentage !== undefined ? risk.brokeragePercentage : 15}%</span>
                        </div>
                      </div>
                    </div>

                    <div className="mt-8 pt-4 border-t border-black/[0.03] flex items-center justify-end gap-3">
                      <button
                        onClick={() => handleOpenRiskModal(risk)}
                        className="inline-flex h-9 items-center justify-center gap-2 rounded-xl bg-teal-700 px-4 text-xs font-semibold uppercase tracking-widest text-white shadow-sm transition-colors hover:bg-teal-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-600 focus-visible:ring-offset-2"
                      >
                        <Edit2 className="w-3.5 h-3.5" />
                        Edit Profile
                      </button>
                      <button
                        onClick={() => handleDeleteRisk(risk.id, risk.name)}
                        className="p-2 hover:bg-teal-50 text-teal-700 hover:text-teal-800 rounded-xl transition-all"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>

              {filteredRisks.length === 0 && (
                <div className="apple-card p-24 text-center">
                  <div className="w-16 h-16 rounded-full bg-black/5 flex items-center justify-center mx-auto mb-6">
                    <Layers className="w-8 h-8 text-black/20" />
                  </div>
                  <h3 className="text-xl font-normal text-apple-dark">No Profiles Found</h3>
                  <p className="text-sm font-medium text-black/40 mt-2 max-w-xs mx-auto">
                    Adjust your filters or add a new risk type.
                  </p>
                </div>
              )}
            </>
          )}
        </div>
      )}

      {/* -------------------------------------------------------------------------------- */}
      {/* TAB 3: TEAM & ACCESS CONTROL */}
      {/* -------------------------------------------------------------------------------- */}
      {activeTab === 'users' && (
        <div className="space-y-8">
          {/* Sub Tab Switcher */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-6">
            <ModuleNavigation
              ariaLabel="Team sections"
              compact
              items={[
                { id: 'accounts', label: `User Accounts (${users.length})` },
                { id: 'roles', label: `Access Roles (${roles.length})` },
              ]}
              activeModule={userSubTab}
              onNavigate={(moduleId) => {
                setUserSubTab(moduleId as 'accounts' | 'roles');
                setSearchTerm('');
                setStatusFilter('all');
                setRoleFilter('all');
              }}
            />
          </div>

          {/* ----------------- USER ACCOUNTS SUB-VIEW ----------------- */}
          {userSubTab === 'accounts' && (
            <div className="space-y-6">
  {/* Search & Filter Controls */}
  <div className="flex w-full items-center justify-between gap-4">
    <SettingsControlsBar
      value={searchTerm}
      onChange={setSearchTerm}
      placeholder="Search team members..."
      className="w-full max-w-[80%] flex-none"
    >
      <div className="flex w-full items-center gap-3 md:w-auto">
        <div className="w-44">
          <FilterDropdown
            options={[
              { value: 'all', label: 'All Roles' },
              ...roles.map((r) => ({ value: r.id, label: r.name }))
            ]}
            value={roleFilter}
            onChange={(val) => setRoleFilter(val)}
            storageKey="smartbroker.settings.team.role"
            className="!h-[42px]"
          />
        </div>

        <div className="w-44">
          <FilterDropdown
            options={[
              { value: 'all', label: 'All Statuses' },
              { value: 'Active', label: 'Active' },
              { value: 'Pending Invite', label: 'Invited' },
              { value: 'Suspended', label: 'Suspended' }
            ]}
            value={statusFilter}
            onChange={(val) => setStatusFilter(val as any)}
            storageKey="smartbroker.settings.team.status"
            className="!h-[42px]"
          />
        </div>
      </div>
     </SettingsControlsBar>

                <button
                  type="button"
                  onClick={() => handleOpenUserModal()}
                  className={`${SETTINGS_ACTION_BUTTON_CLASS} shrink-0`}
                >
                  <UserPlus className="w-4 h-4" />
                  <span>Invite Team Member</span>
                </button>
  </div>
              {/* Users Table */}
              <div className="apple-card overflow-hidden">
                <div className="overflow-x-auto">
                  <Table aria-label="Team member accounts" className="w-full text-left border-collapse">
                    <TableHead>
                      <TableRow className="bg-black/[0.02] border-b border-black/[0.03]">
                        <TableHeader className="py-4 px-6 text-micro font-normal text-black/40 uppercase tracking-widest">Team Member</TableHeader>
                        <TableHeader className="py-4 px-6 text-micro font-normal text-black/40 uppercase tracking-widest">Position</TableHeader>
                        <TableHeader className="py-4 px-6 text-micro font-normal text-black/40 uppercase tracking-widest">Annual Revenue Goal</TableHeader>
                        <TableHeader className="py-4 px-6 text-micro font-normal text-black/40 uppercase tracking-widest">Authorizations</TableHeader>
                        <TableHeader className="py-4 px-6 text-micro font-normal text-black/40 uppercase tracking-widest">Recent Activity</TableHeader>
                        <TableHeader className="py-4 px-6 text-micro font-normal text-black/40 uppercase tracking-widest text-right">Actions</TableHeader>
                      </TableRow>
                    </TableHead>
                    <TableBody className="divide-y divide-black/[0.03]">
                      {filteredUsers.map((usr) => {
                        const assignedRoles = roles.filter((r) => (usr.roleIds?.length ? usr.roleIds : [usr.roleId]).includes(r.id));
                        const effectivePermissions =
                          usr.customPermissions && usr.customPermissions.length > 0
                            ? usr.customPermissions
                            : [...new Set(assignedRoles.flatMap((role) => role.permissions))];

                        return (
                          <TableRow key={usr.id} className="hover:bg-black/[0.01] transition-colors group">
                            <TableCell className="py-5 px-6">
                              <div className="flex items-center gap-4">
                                <div
                                  className={`w-10 h-10 rounded-2xl flex items-center justify-center font-normal text-white text-xs shadow-sm ring-4 ring-white ${
                                    /(teal)/i.test(usr.avatarColor || '')
                                      ? 'bg-teal-600'
                                      : usr.avatarColor || 'bg-apple-blue'
                                  }`}
                                >
                                  {usr.name
                                    .split(' ')
                                    .map((n) => n[0])
                                    .join('')
                                    .toUpperCase()}
                                </div>
                                <div>
                                  <h4 className="font-normal text-apple-dark text-body">{usr.name}</h4>
                                  <div className="flex items-center gap-2 mt-0.5">
                                    <span className="text-helper text-black/40 font-medium">{usr.email}</span>
                                    <span
                                      className={`text-micro font-normal uppercase tracking-wider px-2 py-0.5 rounded-full ${
                                        usr.status === 'Active'
                                          ? 'bg-emerald-500/10 text-emerald-600'
                                          : usr.status === 'Pending Invite'
                                          ? 'bg-apple-blue/10 text-apple-blue'
                                          : 'bg-rose-500/10 text-rose-600'
                                      }`}
                                    >
                                      {usr.status}
                                    </span>
                                  </div>
                                </div>
                              </div>
                            </TableCell>

                            <TableCell className="py-5 px-6">
                              <span className="text-body font-normal text-apple-dark block">{usr.roleName}</span>
                              <span className="text-helper text-black/40 font-medium">{usr.department}</span>
                            </TableCell>

                            <TableCell className="py-5 px-6">
                              <span className="text-body font-mono text-apple-dark">
                                {formatAccounting(usr.targetAmount || 0, 'GH₵')}
                              </span>
                            </TableCell>

                            <TableCell className="py-5 px-6">
                              <div className="flex flex-col gap-1.5">
                                <div className="h-1.5 w-24 bg-black/5 rounded-full overflow-hidden">
                                  <div
                                    className="h-full bg-apple-blue rounded-full"
                                    style={{ width: `${(effectivePermissions.length / PERMISSIONS_LIST.length) * 100}%` }}
                                  />
                                </div>
                                <div className="flex items-center gap-2">
                                  <span className="text-helper font-normal text-apple-blue">
                                    {effectivePermissions.length} / {PERMISSIONS_LIST.length}
                                  </span>
                                  {usr.customPermissions && usr.customPermissions.length > 0 && (
                                    <span className="text-micro font-normal text-amber-600 bg-apple-blue/10 px-1.5 py-0.5 rounded uppercase tracking-tighter">
                                      Modified
                                    </span>
                                  )}
                                </div>
                              </div>
                            </TableCell>

                            <TableCell className="py-5 px-6">
                              <div className="flex flex-col gap-0.5">
                                <span className="text-helper text-apple-dark font-normal">{usr.lastActive}</span>
                                {usr.lastInviteSent && (
                                  <span className="text-micro text-black/40 font-medium">
                                    Last invite: {new Date(usr.lastInviteSent).toLocaleDateString()} {new Date(usr.lastInviteSent).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                                  </span>
                                )}
                              </div>
                            </TableCell>

                            <TableCell className="py-5 px-6 text-right">
                              <div className="flex items-center justify-end gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                                {usr.status === 'Pending Invite' && <button
                                  onClick={() => handleResendInvite(usr)}
                                  disabled={loadingUsers[usr.id]}
                                  className="p-2 hover:bg-teal-50 text-teal-700 hover:text-teal-800 rounded-xl transition-all disabled:opacity-50 disabled:cursor-not-allowed"
                                  title="Resend Invite Email"
                                  aria-label={`Resend invitation to ${usr.email}`}
                                >
                                  {loadingUsers[usr.id] ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
                                </button>}
                                <button
                                  onClick={() => handleOpenUserModal(usr)}
                                  className="p-2 hover:bg-teal-50 text-teal-700 hover:text-teal-800 rounded-xl transition-all"
                                  title="Edit Permissions"
                                >
                                  <Edit2 className="w-4 h-4" />
                                </button>
                                <button
                                  onClick={() => handleToggleUserStatus(usr.id)}
                                  disabled={usr.status === 'Pending Invite'}
                                  className={`p-2 rounded-xl transition-all ${
                                    usr.status === 'Active'
                                      ? 'hover:bg-teal-50 text-teal-700 hover:text-teal-800'
                                      : 'hover:bg-teal-50 text-teal-700 hover:text-teal-800'
                                  }`}
                                  title={usr.status === 'Pending Invite' ? 'Pending invite — access activates after first sign-in' : usr.status === 'Active' ? 'Suspend Access' : 'Restore Access'}
                                  aria-label={usr.status === 'Pending Invite' ? `Invitation pending for ${usr.name}` : usr.status === 'Active' ? `Suspend access for ${usr.name}` : `Restore access for ${usr.name}`}
                                >
                                  <Lock className="w-4 h-4" />
                                </button>
                                <button
                                  onClick={() => handleDeleteUser(usr.id, usr.name)}
                                  className="p-2 hover:bg-teal-50 text-teal-700 hover:text-teal-800 rounded-xl transition-all"
                                  title="Remove Member"
                                >
                                  <Trash2 className="w-4 h-4" />
                                </button>
                              </div>
                            </TableCell>
                          </TableRow>
                        );
                      })}
                      {filteredUsers.length === 0 && (
                        <TableRow>
                          <TableCell colSpan={6} className="px-6 py-8 text-center text-sm text-slate-500">
                            No team members match your search and filters.
                          </TableCell>
                        </TableRow>
                      )}
                    </TableBody>
                    <tfoot>
                      <TableRow className="bg-black/[0.02] border-t-2 border-black/[0.04]">
                        <TableCell className="py-5 px-6 text-support font-medium text-apple-dark" colSpan={2}>
                          Total Aggregated Goal
                        </TableCell>
                        <TableCell className="py-5 px-6 text-body font-semibold text-apple-dark font-mono">
                          {formatAccounting(totalRevenueGoal, 'GH₵')}
                        </TableCell>
                        <TableCell className="py-5 px-6" colSpan={3}></TableCell>
                      </TableRow>
                    </tfoot>
                  </Table>
                </div>
              </div>
            </div>
          )}

          {userSubTab === 'roles' && (
            <RoleManagementView roles={roles} setRoles={setRoles} users={users} setUsers={setUsers} showToast={showToast} />
          )}
        </div>
      )}



      {/* -------------------------------------------------------------------------------- */}
      {/* TAB: CURRENCIES MANAGEMENT */}
      {/* -------------------------------------------------------------------------------- */}
      {activeTab === 'currencies' && (
        <div className="space-y-6">
          {/* Controls Bar for Currencies */}
          <div className="flex flex-col sm:flex-row items-center justify-between gap-4">
            <SettingsControlsBar value={searchTerm} onChange={setSearchTerm} placeholder="Search currencies by code, name, or symbol..." className="w-full flex-1 max-w-[60%]">
              <div className="w-48">
                <Combobox
                  options={[
                    { value: 'all', label: 'All Statuses' },
                    { value: 'Active', label: 'Active Only' },
                    { value: 'Inactive', label: 'Inactive Only' }
                  ]}
                  value={statusFilter}
                  onChange={(val) => setStatusFilter(val as any)}
                  className="!h-[42px]"
                />
              </div>
              
            </SettingsControlsBar>
            <button
                type="button"
                onClick={() => handleOpenCurrencyModal()}
                className={SETTINGS_ACTION_BUTTON_CLASS}
              >
                <Plus className="w-5 h-5" />
                <span>Add Currency</span>
              </button>
          </div>

          {/* Currencies Grid */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {filteredCurrencies.map((curr) => (
              <div
                key={curr.id}
                className={`apple-card p-6 flex flex-col justify-between transition-all group ${
                  curr.status === 'Active' ? 'opacity-100' : 'opacity-60 grayscale-[0.5]'
                }`}
              >
                <div>
                  <div className="flex items-start justify-between gap-2 mb-3">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-xl bg-black/[0.02] border border-black/[0.05] flex items-center justify-center font-normal text-lg text-apple-blue shadow-inner">
                        {curr.symbol}
                      </div>
                      <div>
                        <h3 className="font-normal text-apple-dark text-base">{curr.code}</h3>
                        <span className="text-xs text-black/40">{curr.name}</span>
                      </div>
                    </div>

                    <button
                      onClick={() => handleToggleCurrencyStatus(curr.id)}
                      className={`p-1 rounded-lg transition-colors ${
                        curr.status === 'Active'
                          ? 'text-teal-700 hover:bg-teal-700/10'
                          : 'text-teal-700 hover:bg-teal-50'
                      }`}
                      title={`Toggle Status (Current: ${curr.status})`}
                    >
                      {curr.status === 'Active' ? <CheckCircle2 className="w-4 h-4" /> : <XCircle className="w-4 h-4" />}
                    </button>
                  </div>

                  <div className="bg-black/[0.02] p-3.5 rounded-xl border border-black/[0.05] flex items-center justify-between text-xs mb-4">
                    <span className="text-black/40 font-medium">Status: <strong className={curr.status === 'Active' ? 'text-emerald-600' : 'text-black/40'}>{curr.status}</strong></span>
                    <span className="font-mono text-micro text-black/30">Updated: {curr.lastUpdated && curr.lastUpdated !== 'Just now' ? new Date(curr.lastUpdated).toLocaleDateString() : 'Date unavailable'}</span>
                  </div>
                </div>

                {/* Actions Footer */}
                <div className="pt-4 mt-4 border-t border-black/[0.05] flex items-center justify-between gap-2">
                  <span className="text-xs text-black/40 font-medium">Currency Registry</span>
                  <div className="flex items-center gap-1">
                    <button
                      onClick={() => handleOpenCurrencyModal(curr)}
                      className="p-1.5 rounded-lg text-teal-700 hover:text-white hover:bg-teal-700 transition-colors"
                      title="Edit Currency"
                    >
                      <Edit2 className="w-3.5 h-3.5" />
                    </button>
                    <button
                      onClick={() => handleDeleteCurrency(curr.id, curr.code)}
                      className="p-1.5 rounded-lg text-teal-700 hover:text-teal-800 hover:bg-teal-50 transition-colors"
                      title="Delete Currency"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>

          {filteredCurrencies.length === 0 && (
            <div className="apple-card p-20 text-center space-y-4">
              <div className="w-20 h-20 bg-black/[0.02] rounded-[32px] flex items-center justify-center mx-auto">
                <Coins className="w-10 h-10 text-black/10" />
              </div>
              <div>
                <h3 className="text-xl font-normal text-apple-dark">No currencies found</h3>
                <p className="text-sm text-black/30 mt-1">Try adjusting your search or filters to find what you are looking for.</p>
              </div>
            </div>
          )}
        </div>
      )}



      {/* -------------------------------------------------------------------------------- */}
      {/* TAB 5: BRANCH MANAGEMENT */}
      {/* -------------------------------------------------------------------------------- */}
      {activeTab === 'branches' && (
        <div className="space-y-6">
          {/* Controls Bar for Branches */}
          <div className="flex flex-col sm:flex-row items-center justify-between gap-4">
            <SettingsControlsBar value={searchTerm} onChange={setSearchTerm} placeholder="Search branches by name, location, or manager..." className="w-full flex-1 max-w-[60%]">
              <div className="w-48">
                <Combobox
                  options={[
                    { value: 'all', label: 'All Statuses' },
                    { value: 'Active', label: 'Active Only' },
                    { value: 'Inactive', label: 'Inactive Only' }
                  ]}
                  value={statusFilter}
                  onChange={(val) => setStatusFilter(val as any)}
                  className="!h-[42px]"
                />
              </div>
              
            </SettingsControlsBar>
            <button
                type="button"
                onClick={() => handleOpenBranchModal()}
                className={SETTINGS_ACTION_BUTTON_CLASS}
              >
                <Plus className="w-5 h-5" />
                <span>Add New Branch</span>
              </button>
          </div>

          {/* Branches Grid */}
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6">
            {filteredBranches.map((br) => (
              <div
                key={br.id}
                className={`apple-card p-6 flex flex-col justify-between transition-all group hover:shadow-xl ${
                  br.status === 'Active' ? 'opacity-100' : 'opacity-60 grayscale-[0.5]'
                }`}
              >
                <div>
                  <div className="flex items-start justify-between mb-4">
                    <div className="flex items-center gap-3">
                      <div className="p-3 rounded-2xl bg-apple-blue/10 text-apple-blue">
                        <Building2 className="w-6 h-6" />
                      </div>
                      <div>
                        <h3 className="font-bold text-apple-dark text-lg group-hover:text-apple-blue transition-colors">
                          {br.name}
                        </h3>
                        <span className="text-micro font-normal text-black/30 uppercase tracking-widest">
                          {br.code}
                        </span>
                      </div>
                    </div>
                    <span
                      className={`text-micro font-normal uppercase tracking-wider px-2 py-1 rounded-full ${
                        br.status === 'Active'
                          ? 'bg-emerald-500/10 text-emerald-600'
                          : 'bg-rose-500/10 text-rose-600'
                      }`}
                    >
                      {br.status}
                    </span>
                  </div>

                  <div className="space-y-3 pt-2">
                    <div className="flex items-start gap-3">
                      <Globe className="w-4 h-4 text-black/20 shrink-0 mt-0.5" />
                      <div className="space-y-1">
                        <span className="text-micro font-normal text-black/30 uppercase tracking-widest block leading-none">Location</span>
                        <span className="text-body font-medium text-apple-dark">{br.location}</span>
                      </div>
                    </div>

                    <div className="flex items-start gap-3">
                      <Mail className="w-4 h-4 text-black/20 shrink-0 mt-0.5" />
                      <div className="space-y-1">
                        <span className="text-micro font-normal text-black/30 uppercase tracking-widest block leading-none">Contact</span>
                        <span className="text-body font-medium text-apple-dark">{br.email}</span>
                      </div>
                    </div>

                    <div className="flex items-start gap-3">
                      <Users className="w-4 h-4 text-black/20 shrink-0 mt-0.5" />
                      <div className="space-y-1">
                        <span className="text-micro font-normal text-black/30 uppercase tracking-widest block leading-none">Branch Manager</span>
                        <span className="text-body font-medium text-apple-dark">{br.manager}</span>
                      </div>
                    </div>
                  </div>
                </div>

                <div className="mt-8 pt-4 border-t border-black/[0.03] flex items-center justify-between">
                  <div className="flex items-center gap-1">
                    <button
                      onClick={() => handleToggleBranchStatus(br.id)}
                      className="p-2 hover:bg-teal-50 text-teal-700 hover:text-teal-800 rounded-xl transition-all"
                      title={br.status === 'Active' ? 'Set as Inactive' : 'Set as Active'}
                    >
                      {br.status === 'Active' ? <CheckCircle2 className="w-4 h-4" /> : <RefreshCw className="w-4 h-4" />}
                    </button>
                    <button
                      onClick={() => handleOpenBranchModal(br)}
                      className="p-2 hover:bg-teal-50 text-teal-700 hover:text-teal-800 rounded-xl transition-all"
                      title="Edit Branch"
                    >
                      <Edit2 className="w-4 h-4" />
                    </button>
                    <button
                      onClick={() => handleDeleteBranch(br.id, br.name)}
                      className="p-2 hover:bg-teal-50 text-teal-700 hover:text-teal-800 rounded-xl transition-all"
                      title="Delete Branch"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>

          {filteredBranches.length === 0 && (
            <div className="apple-card p-20 text-center space-y-4">
              <div className="w-20 h-20 bg-black/[0.02] rounded-[32px] flex items-center justify-center mx-auto">
                <Building2 className="w-10 h-10 text-black/10" />
              </div>
              <div>
                <h3 className="text-xl font-normal text-apple-dark">No branches found</h3>
                <p className="text-sm text-black/30 mt-1">Try adjusting your search or filters to find what you are looking for.</p>
              </div>
            </div>
          )}
        </div>
      )}

      {activeTab === 'claimStatuses' && (
        <div className="space-y-6 animate-in fade-in slide-in-from-bottom-4 duration-500">
          <header className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <h2 className="text-2xl font-semibold tracking-tight text-slate-900">Claim Status Types</h2>
              <p className="mt-1 text-sm text-slate-500">
                Configure claim workflow statuses and their informational percentages. Percentages do not calculate claim payments.
              </p>
            </div>
          </header>

          {isClaimStatusFormOpen && (
            <form onSubmit={handleSaveClaimStatus} className="apple-card space-y-5 p-5 sm:p-6">
              <h3 className="text-base font-semibold text-slate-900">
                {editingClaimStatus ? 'Edit Claim Status' : 'New Claim Status'}
              </h3>
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-2">
                  <label htmlFor="claim-status-name" className="block text-helper font-medium uppercase tracking-widest text-slate-500">
                    Status Name *
                  </label>
                  <input
                    id="claim-status-name"
                    type="text"
                    required
                    value={claimStatusForm.name}
                    onChange={(event) => setClaimStatusForm((form) => ({ ...form, name: event.target.value }))}
                    placeholder="e.g. Awaiting Assessment"
                    className="w-full rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm text-slate-900 focus:border-blue-500 focus:outline-none focus:ring-4 focus:ring-blue-500/10"
                  />
                </div>
                <div className="space-y-2">
                  <label htmlFor="claim-status-percentage" className="block text-helper font-medium uppercase tracking-widest text-slate-500">
                    Percentage (%) *
                  </label>
                  <input
                    id="claim-status-percentage"
                    type="number"
                    min="0"
                    max="100"
                    step="0.01"
                    required
                    value={claimStatusForm.percentage}
                    onChange={(event) => setClaimStatusForm((form) => ({ ...form, percentage: event.target.value }))}
                    className="w-full rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm text-slate-900 focus:border-blue-500 focus:outline-none focus:ring-4 focus:ring-blue-500/10"
                  />
                </div>
              </div>
              {claimStatusFormError && <p role="alert" className="text-sm text-rose-600">{claimStatusFormError}</p>}
              <div className="flex justify-end gap-3">
                <button type="button" onClick={closeClaimStatusForm} className="rounded-xl px-4 py-2.5 text-sm font-medium text-teal-700 transition hover:bg-teal-50">
                  Cancel
                </button>
                <button type="submit" className="rounded-xl bg-teal-700 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-teal-800">
                  {editingClaimStatus ? 'Save Changes' : 'Create Status'}
                </button>
              </div>
            </form>
          )}

          <div className="flex w-full items-center justify-between gap-4">
         <SettingsControlsBar
          value={claimStatusSearch}
          onChange={setClaimStatusSearch}
          placeholder="Search claim statuses..."
          ariaLabel="Search claim statuses"
          className="w-full max-w-[40%] flex-none"
          />

         {!isClaimStatusFormOpen && (
         <button
         type="button"
         onClick={() => openClaimStatusForm()}
         className={`${SETTINGS_ACTION_BUTTON_CLASS} shrink-0`}
         >
      <Plus className="h-4 w-4" />
      <span>Add Claim Status</span>
    </button>
  )}
</div>

          <div className="apple-card overflow-hidden">
            <div className="overflow-x-auto">
              <Table aria-label="Claim status settings" className="w-full border-collapse text-left">
                <TableHead>
                  <TableRow className="border-b border-slate-200 bg-slate-50/80">
                    <TableHeader className="px-5 py-3.5 text-xs font-semibold uppercase tracking-wide text-slate-500">Claim Status</TableHeader>
                    <TableHeader className="px-5 py-3.5 text-xs font-semibold uppercase tracking-wide text-slate-500">Percentage</TableHeader>
                    <TableHeader className="px-5 py-3.5 text-right text-xs font-semibold uppercase tracking-wide text-slate-500">Actions</TableHeader>
                  </TableRow>
                </TableHead>
                <TableBody className="divide-y divide-slate-100">
                  {filteredClaimStatuses.map((status: ClaimStatusSetting | undefined) => status && (
                    <TableRow key={status.id} className="hover:bg-slate-50">
                      <TableCell className="px-5 py-4 text-sm font-medium text-slate-900">{status.name}</TableCell>
                      <TableCell className="px-5 py-4">
                        <span className="rounded-full bg-blue-50 px-2.5 py-1 text-xs font-semibold text-blue-700">{status.percentage}%</span>
                      </TableCell>
                      <TableCell className="px-5 py-4 text-right">
                        <button
                          type="button"
                          aria-label={`Edit ${status.name}`}
                          onClick={() => openClaimStatusForm(status)}
                          className="rounded-lg p-2 text-teal-700 transition hover:bg-teal-50 hover:text-teal-800"
                        >
                          <Edit2 className="h-4 w-4" />
                        </button>
                      </TableCell>
                    </TableRow>
                  ))}
                  {filteredClaimStatuses.length === 0 && (
                    <TableRow>
                      <TableCell colSpan={3} className="px-5 py-8 text-center text-sm text-slate-500">
                        No claim statuses match your search.
                      </TableCell>
                    </TableRow>
                  )}
                </TableBody>
              </Table>
            </div>
          </div>
        </div>
      )}

      {/* -------------------------------------------------------------------------------- */}
      {/* TAB 7: TAX RATES & STATUTORY LEVIES (WHT & VAT) */}
      {/* -------------------------------------------------------------------------------- */}
      {activeTab === 'taxes' && (
        <div className="space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-500">
          <div className="bg-white p-8 rounded-[32px] border border-slate-100 shadow-sm space-y-8">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-6 pb-6 border-b border-slate-100">
              <div className="flex items-center gap-4">
                <div>
                  <h3 className="text-xl font-normal text-slate-900 tracking-tight">Tax & Statutory Rates</h3>
                  <p className="text-xs font-normal text-slate-500 mt-1">
                    Set Withholding Tax (WHT) and VAT rates in percentage (%) for statutory deductions and revenue calculations.
                  </p>
                </div>
              </div>
              
              
            </div>

            <div className="space-y-8">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                
                {/* Withholding Tax Card */}
                <div className="bg-slate-50/70 p-6 rounded-3xl border border-slate-200/80 space-y-5 hover:border-indigo-300 transition-all">
                  <div className="flex items-center justify-between gap-3">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-2xl bg-indigo-100 text-indigo-700 flex items-center justify-center font-normal">
                        <Percent className="w-5 h-5" />
                      </div>
                      <div>
                        <h4 className="font-normal text-slate-900 text-sm">Withholding Tax (WHT)</h4>
                        <span className="text-helper font-normal text-slate-500">Statutory Commission Deduction</span>
                      </div>
                    </div>
                    <span className="px-3 py-1 bg-indigo-100 text-indigo-700 text-xs font-bold rounded-full font-mono">
                      {currentTaxSettings.withholdingTaxPercentage ?? 7.5}%
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-2 -mt-2">
                    <p className="text-xs text-slate-600 leading-relaxed font-medium">
                      Configure the percentage of Withholding Tax (WHT) deducted at source on brokerage earnings and agency payouts.
                    </p>
                    <span className="shrink-0 text-[10px] font-medium text-slate-400">Effective {currentTaxSettings.withholdingTaxEffectiveDate || taxEffectiveDateFallback.wht || currentTaxSettings.lastUpdated?.slice(0, 10) || '—'}</span>
                  </div>
                  <div className="flex items-center justify-between gap-3 border-t border-slate-200 pt-4">
                    <button type="button" onClick={() => void handleOpenTaxHistory('wht')} className="text-sm font-semibold text-teal-700 hover:text-teal-800">View WHT History</button>
                    <button type="button" onClick={() => { setTaxForm((form) => ({ ...form, withholdingTaxPercentage: String(currentTaxSettings.withholdingTaxPercentage ?? 7.5), withholdingTaxEffectiveDate: currentTaxSettings.withholdingTaxEffectiveDate?.slice(0, 10) || new Date().toISOString().slice(0, 10) })); setTaxEditType('wht'); }} className="inline-flex items-center justify-center gap-2 rounded-xl bg-teal-700 px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-teal-800"><span>Update</span>
                    </button>
                  </div>
                </div>

                {/* VAT Card */}
                <div className="bg-slate-50/70 p-6 rounded-3xl border border-slate-200/80 space-y-5 hover:border-emerald-300 transition-all">
                  <div className="flex items-center justify-between gap-3">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-2xl bg-emerald-100 text-emerald-700 flex items-center justify-center font-normal">
                        <Coins className="w-5 h-5" />
                      </div>
                      <div>
                        <h4 className="font-normal text-slate-900 text-sm">VAT (Value Added Tax)</h4>
                        <span className="text-helper font-normal text-slate-500">Statutory Value Added Tax</span>
                      </div>
                    </div>
                    <span className="px-3 py-1 bg-emerald-100 text-emerald-700 text-xs font-bold rounded-full font-mono">
                      {currentTaxSettings.vatPercentage ?? currentTaxSettings.graTaxPercentage ?? 15}%
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-2 -mt-2">
                    <p className="text-xs text-slate-600 leading-relaxed font-medium">
                      Configure the standard Value Added Tax (VAT) percentage applied across statutory policy premium calculations.
                    </p>
                    <span className="shrink-0 text-[10px] font-medium text-slate-400">Effective {currentTaxSettings.vatEffectiveDate || taxEffectiveDateFallback.vat || currentTaxSettings.lastUpdated?.slice(0, 10) || '—'}</span>
                  </div>
                  <div className="flex items-center justify-between gap-3 border-t border-slate-200 pt-4">
                    <button type="button" onClick={() => void handleOpenTaxHistory('vat')} className="text-sm font-semibold text-teal-700 hover:text-teal-800">View VAT History</button>
                    <button type="button" onClick={() => { setTaxForm((form) => ({ ...form, vatPercentage: String(currentTaxSettings.vatPercentage ?? currentTaxSettings.graTaxPercentage ?? 15), vatEffectiveDate: currentTaxSettings.vatEffectiveDate?.slice(0, 10) || new Date().toISOString().slice(0, 10) })); setTaxEditType('vat'); }} className="inline-flex items-center justify-center gap-2 rounded-xl bg-teal-700 px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-teal-800"><span>Update</span>
                    </button>
                  </div>
                </div>
              </div>

            </div>

            
          </div>
        </div>
      )}

      <AnimatePresence>
        {taxEditType && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="fixed inset-0 z-[95] flex items-center justify-center bg-slate-950/50 p-4 backdrop-blur-sm" onMouseDown={(event) => { if (event.target === event.currentTarget && !taxSaving) setTaxEditType(null); }}>
            <motion.div initial={{ opacity: 0, y: 16, scale: 0.98 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: 12, scale: 0.98 }} role="dialog" aria-modal="true" aria-labelledby="tax-edit-title" className="w-full max-w-md overflow-y-auto rounded-2xl bg-white p-6 shadow-2xl">
              <h3 id="tax-edit-title" className="text-lg font-semibold text-slate-900">Update {taxEditType === 'wht' ? 'Withholding Tax (WHT)' : 'VAT'}</h3>
              <p className="mt-1 text-sm text-slate-500">Enter the new rate and when it takes effect.</p>
              <div className="mt-5 space-y-4">
                <div><label htmlFor="tax-edit-rate" className="mb-1.5 block text-xs font-medium text-slate-600">Rate (%)</label><input id="tax-edit-rate" type="number" min="0" max="100" step="0.01" value={taxEditType === 'wht' ? taxForm.withholdingTaxPercentage : taxForm.vatPercentage} onChange={(event) => setTaxForm((form) => taxEditType === 'wht' ? { ...form, withholdingTaxPercentage: event.target.value } : { ...form, vatPercentage: event.target.value })} className="w-full rounded-xl border border-slate-200 px-4 py-3 text-sm focus:border-teal-700 focus:outline-none" /></div>
                <div><label htmlFor="tax-edit-date" className="mb-1.5 block text-xs font-medium text-slate-600">Effective date</label><input id="tax-edit-date" type="date" value={taxEditType === 'wht' ? taxForm.withholdingTaxEffectiveDate : taxForm.vatEffectiveDate} onChange={(event) => setTaxForm((form) => taxEditType === 'wht' ? { ...form, withholdingTaxEffectiveDate: event.target.value } : { ...form, vatEffectiveDate: event.target.value })} className="w-full rounded-xl border border-slate-200 px-4 py-3 text-sm focus:border-teal-700 focus:outline-none" /></div>
              </div>
              <div className="mt-6 flex justify-end gap-3"><button type="button" onClick={() => setTaxEditType(null)} disabled={taxSaving !== null} className="rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-semibold text-slate-600">Cancel</button><button type="button" onClick={() => void handleSaveTaxSettings(taxEditType)} disabled={taxSaving !== null} className="inline-flex items-center gap-2 rounded-xl bg-teal-700 px-5 py-2.5 text-sm font-semibold text-white disabled:opacity-60">{taxSaving === taxEditType && <Loader2 className="h-4 w-4 animate-spin" />}{taxSaving === taxEditType ? 'Saving...' : 'Save rate'}</button></div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Tax rate history modal */}
      <AnimatePresence>
        {taxHistoryType && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-[90] flex items-stretch justify-end bg-slate-950/50 backdrop-blur-sm"
            onMouseDown={(event) => { if (event.target === event.currentTarget) setTaxHistoryType(null); }}
          >
            <motion.div
              initial={{ opacity: 0, x: 24 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: 24 }}
              transition={{ duration: 0.2 }}
              role="dialog"
              aria-modal="true"
              aria-labelledby="tax-history-title"
              className="flex h-full w-full max-w-5xl flex-col overflow-hidden bg-white shadow-2xl"
            >
              <div className="flex items-center justify-between border-b border-slate-100 px-6 py-5">
                <div>
                  <h3 id="tax-history-title" className="text-lg font-semibold text-slate-900">
                    {taxHistoryType === 'wht' ? 'Withholding Tax (WHT) History' : 'VAT History'}
                  </h3>
                  <p className="mt-1 text-xs text-slate-500">Previous rates are retained for reference. Dates and user details are recorded by the server.</p>
                </div>
                <button type="button" onClick={() => setTaxHistoryType(null)} aria-label="Close tax history" className="rounded-full p-2 text-slate-500 transition hover:bg-slate-100 hover:text-slate-800">
                  <X className="h-5 w-5" />
                </button>
              </div>
              <div className="min-h-0 flex-1 overflow-auto p-6">
                {taxHistoryLoading ? (
                  <div className="flex items-center justify-center gap-2 py-12 text-sm text-slate-500"><Loader2 className="h-5 w-5 animate-spin" /> Loading history…</div>
                ) : taxHistoryError ? (
                  <div role="alert" className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">{taxHistoryError}</div>
                ) : (
                  <div className="overflow-x-auto rounded-xl border border-slate-200">
                    <table className="w-full min-w-[760px] text-left text-sm">
                      <thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
                        <tr>
                          <th className="px-4 py-3 font-semibold">Rate</th>
                          <th className="px-4 py-3 font-semibold">Effective Date</th>
                          <th className="px-4 py-3 font-semibold">Changed By</th>
                          <th className="px-4 py-3 font-semibold">Changed At</th>
                          <th className="px-4 py-3 font-semibold">Status</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {taxHistory.map((entry) => (
                          <tr key={entry.id} className="hover:bg-slate-50/70">
                            <td className="whitespace-nowrap px-4 py-3 font-semibold text-slate-900">{Number(entry.percentage).toLocaleString(undefined, { maximumFractionDigits: 2 })}%</td>
                            <td className="whitespace-nowrap px-4 py-3 text-slate-700">{entry.effectiveDate ? new Date(entry.effectiveDate).toLocaleDateString() : '—'}</td>
                            <td className="px-4 py-3 text-slate-700">{entry.changedBy || '—'}</td>
                            <td className="whitespace-nowrap px-4 py-3 text-slate-700">{entry.changedAt ? new Date(entry.changedAt).toLocaleString() : '—'}</td>
                            <td className="px-4 py-3"><span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${entry.status === 'Active' ? 'bg-emerald-50 text-emerald-700' : 'bg-slate-100 text-slate-600'}`}>{entry.status}</span></td>
                          </tr>
                        ))}
                        {taxHistory.length === 0 && (
                          <tr><td colSpan={5} className="px-4 py-10 text-center text-sm text-slate-500">No history has been recorded for this tax rate yet.</td></tr>
                        )}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
              <div className="flex justify-end border-t border-slate-100 px-6 py-4">
                <button type="button" onClick={() => setTaxHistoryType(null)} className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-semibold text-slate-700 transition hover:bg-slate-50">Close</button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* -------------------------------------------------------------------------------- */}
      {/* MODAL 1: ADD / EDIT INSURANCE COMPANY */}
      {/* -------------------------------------------------------------------------------- */}
      {<AnimatePresence>{isCompanyModalOpen && (
        <motion.div initial={{ opacity: 0, x: "100%" }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: "100%" }} transition={{ duration: 0.4, ease: [0.22, 1, 0.36, 1] }} className="fixed inset-0 z-[70] flex justify-end animate-in fade-in duration-200">
          <button type="button" aria-label="Close company form" onClick={() => setIsCompanyModalOpen(false)} className="absolute inset-0 bg-slate-950/60 backdrop-blur-[2px]" />
          <div role="dialog" aria-modal="true" aria-labelledby="company-drawer-title" className="relative flex h-full w-full max-w-[1200px] flex-col overflow-hidden bg-white shadow-2xl animate-in slide-in-from-right duration-300 sm:w-[min(68vw,1200px)]">
            <div className="sticky top-0 z-20 flex shrink-0 items-center justify-between border-b border-black/[0.06] bg-white px-6 py-6 sm:px-8">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-2xl bg-apple-blue/10 text-apple-blue flex items-center justify-center font-normal">
                  <Building className="w-5 h-5" />
                </div>
                <div>
                  <h3 id="company-drawer-title" className="font-semibold text-2xl text-apple-dark tracking-tight">
                    {editingCompany ? 'Edit Insurance Company' : 'Add Insurance Company'}
                  </h3>
                  <p className="text-sm font-normal text-slate-500 mt-1">Carrier partner directory configuration</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setIsCompanyModalOpen(false)}
                className="w-9 h-9 rounded-full bg-teal-50 hover:bg-teal-100 flex items-center justify-center transition-all text-teal-700 hover:text-teal-800 cursor-pointer active:scale-90"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveCompany} className="flex min-h-0 flex-1 flex-col space-y-4 overflow-y-auto p-6 text-xs sm:p-8">
              <div>
                <label className="block text-black/50 font-normal mb-1.5 text-helper uppercase tracking-widest ml-1">Company Name *</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Berkshire Hathaway Commercial"
                  value={companyForm.name || ''}
                  onChange={(e) => setCompanyForm({ ...companyForm, name: e.target.value })}
                  className="w-full bg-black/[0.02] border border-black/[0.08] rounded-2xl px-4 py-3 text-apple-dark font-normal focus:outline-none focus:ring-2 focus:ring-apple-blue/20 focus:border-apple-blue focus:bg-white transition-all"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-black/50 font-normal mb-1.5 text-helper uppercase tracking-widest ml-1">Company Code</label>
                  <input
                    type="text"
                    placeholder="e.g. BARK-US"
                    value={companyForm.code || ''}
                    onChange={(e) => setCompanyForm({ ...companyForm, code: e.target.value })}
                    className="w-full bg-black/[0.02] border border-black/[0.08] rounded-2xl px-4 py-3 text-apple-dark font-mono font-normal focus:outline-none focus:ring-2 focus:ring-apple-blue/20 focus:border-apple-blue focus:bg-white transition-all uppercase"
                  />
                </div>

                <div>
                  <Combobox
                    label="AM Best Rating"
                    options={[
                      { value: 'A++ (Superior)', label: 'A++ (Superior)' },
                      { value: 'A+ (Excellent)', label: 'A+ (Excellent)' },
                      { value: 'A (Excellent)', label: 'A (Excellent)' },
                      { value: 'A- (Excellent)', label: 'A- (Excellent)' },
                      { value: 'B++ (Good)', label: 'B++ (Good)' }
                    ]}
                    value={companyForm.rating || 'A++ (Superior)'}
                    onChange={(val) => setCompanyForm({ ...companyForm, rating: val })}
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-black/50 font-normal mb-1.5 text-helper uppercase tracking-widest ml-1">Contact Email</label>
                  <input
                    type="email"
                    placeholder="underwriting@company.com"
                    value={companyForm.contactEmail || ''}
                    onChange={(e) => setCompanyForm({ ...companyForm, contactEmail: e.target.value })}
                    className="w-full bg-black/[0.02] border border-black/[0.08] rounded-2xl px-4 py-3 text-apple-dark font-normal focus:outline-none focus:ring-2 focus:ring-apple-blue/20 focus:border-apple-blue focus:bg-white transition-all"
                  />
                </div>

                <div>
                  <label className="block text-black/50 font-normal mb-1.5 text-helper uppercase tracking-widest ml-1">Phone Number</label>
                  <input
                    type="text"
                    placeholder="+1 (800) 555-0199"
                    value={companyForm.phone || ''}
                    onChange={(e) => setCompanyForm({ ...companyForm, phone: e.target.value })}
                    className="w-full bg-black/[0.02] border border-black/[0.08] rounded-2xl px-4 py-3 text-apple-dark font-normal focus:outline-none focus:ring-2 focus:ring-apple-blue/20 focus:border-apple-blue focus:bg-white transition-all"
                  />
                </div>
              </div>

              <div>
                <label className="block text-black/50 font-normal mb-1.5 text-helper uppercase tracking-widest ml-1">Underwriting Notes</label>
                <textarea
                  rows={2}
                  placeholder="Specific appetite, appetite exceptions, or binder notes..."
                  value={companyForm.notes || ''}
                  onChange={(e) => setCompanyForm({ ...companyForm, notes: e.target.value })}
                  className="w-full bg-black/[0.02] border border-black/[0.08] rounded-2xl px-4 py-3 text-apple-dark font-medium focus:outline-none focus:ring-2 focus:ring-apple-blue/20 focus:border-apple-blue focus:bg-white transition-all resize-y min-h-[60px]"
                />
              </div>

              <div className="sticky bottom-0 z-10 -mx-6 -mb-6 mt-4 flex shrink-0 items-center justify-end gap-3 border-t border-slate-200 bg-white px-6 py-5 sm:-mx-8 sm:-mb-8 sm:px-8">
                <button
                  type="button"
                  onClick={() => setIsCompanyModalOpen(false)}
                  className="px-6 py-2.5 text-xs font-normal text-teal-700 hover:text-teal-800 transition-colors rounded-full cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="rounded-xl bg-teal-700 px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-teal-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-600 focus-visible:ring-offset-2"
                >
                  {editingCompany ? 'Save Changes' : 'Add Insurance Company'}
                </button>
              </div>
            </form>
          </div>
        </motion.div>
      )}</AnimatePresence>}

      {/* -------------------------------------------------------------------------------- */}
      {/* MODAL 2: ADD / EDIT RISK TYPE */}
      {/* -------------------------------------------------------------------------------- */}
      {<AnimatePresence>{isRiskModalOpen && (
        <motion.div initial={{ opacity: 0, y: 14, scale: 0.99 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: 14, scale: 0.99 }} transition={{ duration: 0.4, ease: [0.22, 1, 0.36, 1] }} className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-md flex items-center justify-center p-4 sm:p-6 animate-in fade-in duration-200">
          <div className="bg-white rounded-[32px] w-full max-w-lg max-h-[calc(100dvh-2rem)] p-8 shadow-2xl shadow-slate-900/25 border border-white/60 animate-in zoom-in-95 duration-200 relative overflow-hidden flex flex-col">
            <div className="absolute top-0 left-0 right-0 h-1.5 bg-gradient-to-r" />

            <div className="sticky top-0 z-20 flex shrink-0 items-center justify-between border-b border-black/[0.06] bg-white pb-4">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-2xl bg-apple-blue/10 text-apple-blue flex items-center justify-center font-normal">
                  <Layers className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="font-normal text-xl text-apple-dark tracking-tight">
                    {editingRisk ? 'Edit Risk Type' : 'Add New Risk Type'}
                  </h3>
                  <p className="text-xs font-normal text-black/40 mt-0.5">Insurance policy classification & commission</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setIsRiskModalOpen(false)}
                className="w-9 h-9 rounded-full bg-teal-50 hover:bg-teal-100 flex items-center justify-center transition-all text-teal-700 hover:text-teal-800 cursor-pointer active:scale-90"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveRisk} className="-mx-8 mt-6 space-y-4 overflow-y-auto px-8 text-xs">
              <div>
                <label className="block text-black/50 font-normal mb-1.5 text-helper uppercase tracking-widest ml-1">Risk Type Name *</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Environmental Liability & Pollution"
                  value={riskForm.name || ''}
                  onChange={(e) => setRiskForm({ ...riskForm, name: e.target.value })}
                  className="w-full bg-black/[0.02] border border-black/[0.08] rounded-2xl px-4 py-3 text-apple-dark font-normal focus:outline-none focus:ring-2 focus:ring-apple-blue/20 focus:border-apple-blue focus:bg-white transition-all"
                />
              </div>

              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="block text-black/50 font-normal text-helper uppercase tracking-widest ml-1">Risk Category *</label>
                  <button
                    type="button"
                    onClick={() => handleOpenCategoryModal()}
                    className="text-helper text-teal-700 hover:text-teal-700 font-normal flex items-center gap-1 cursor-pointer transition-colors"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    Create New Category
                  </button>
                </div>
                <Combobox
                  options={allCategoryOptions.map((catName) => ({ value: catName, label: catName }))}
                  value={riskForm.category || categoryList[0]?.name || 'Casualty & Operations'}
                  onChange={(val) => setRiskForm({ ...riskForm, category: val })}
                />
              </div>

              <div>
                <label className="block text-black/50 font-normal mb-1.5 text-helper uppercase tracking-widest ml-1">Description / Coverage Scope</label>
                <textarea
                  rows={2}
                  required
                  placeholder="Explains what perils and legal exposures this policy line mitigates..."
                  value={riskForm.description || ''}
                  onChange={(e) => setRiskForm({ ...riskForm, description: e.target.value })}
                  className="w-full bg-black/[0.02] border border-black/[0.08] rounded-2xl px-4 py-3 text-apple-dark font-medium focus:outline-none focus:ring-2 focus:ring-apple-blue/20 focus:border-apple-blue focus:bg-white transition-all resize-y min-h-[60px]"
                />
              </div>

              <div>
                <label className="block text-black/50 font-normal mb-1.5 text-helper uppercase tracking-widest ml-1">Brokerage %</label>
                <input
                  type="text"
                  placeholder="e.g. 15.00"
                  value={riskForm.brokeragePercentage !== undefined ? formatAccounting(riskForm.brokeragePercentage) : ''}
                  onChange={(e) => setRiskForm({ ...riskForm, brokeragePercentage: e.target.value === '' ? undefined : parseAccounting(e.target.value) })}
                  className="w-full bg-black/[0.02] border border-black/[0.08] rounded-2xl px-4 py-3 text-apple-dark font-mono font-normal text-xs focus:outline-none focus:ring-2 focus:ring-apple-blue/20 focus:border-apple-blue focus:bg-white transition-all"
                />
              </div>

              <div className="pt-3 border-t border-black/[0.06] flex items-center justify-end gap-3 bg-slate-50/80 -mx-8 -mb-8 p-6 mt-4">
                <button
                  type="button"
                  onClick={() => setIsRiskModalOpen(false)}
                  className="px-6 py-2.5 text-xs font-normal text-teal-700 hover:text-teal-800 transition-colors rounded-full cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="rounded-xl bg-teal-700 px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-teal-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-600 focus-visible:ring-offset-2"
                >
                  {editingRisk ? 'Save Changes' : 'Add Risk Type'}
                </button>
              </div>
            </form>
          </div>
        </motion.div>
      )}</AnimatePresence>}

      {/* -------------------------------------------------------------------------------- */}
      {/* MODAL 6: ADD / EDIT RISK CATEGORY */}
      {/* -------------------------------------------------------------------------------- */}
      {<AnimatePresence>{isCategoryModalOpen && (
        <motion.div initial={{ opacity: 0, x: "100%" }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: "100%" }} transition={{ duration: 0.4, ease: [0.22, 1, 0.36, 1] }} className="fixed inset-0 z-[70] flex justify-end animate-in fade-in duration-200">
          <button type="button" aria-label="Close category form" onClick={() => setIsCategoryModalOpen(false)} className="absolute inset-0 bg-slate-950/60 backdrop-blur-[2px]" />
          <div role="dialog" aria-modal="true" aria-labelledby="category-drawer-title" className="relative flex h-full w-full max-w-[1200px] flex-col overflow-hidden bg-white shadow-2xl animate-in slide-in-from-right duration-300 sm:w-[min(68vw,1200px)]">
            <div className="sticky top-0 z-20 flex shrink-0 items-center justify-between border-b border-black/[0.06] bg-white px-6 py-6 sm:px-8">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-2xl bg-purple-500/10 text-purple-600 flex items-center justify-center font-normal">
                  <SlidersHorizontal className="w-5 h-5" />
                </div>
                <div>
                  <h3 id="category-drawer-title" className="font-semibold text-2xl text-apple-dark tracking-tight">
                    {editingCategory ? 'Edit Risk Category' : 'New Risk Category'}
                  </h3>
                  <p className="text-sm font-normal text-slate-500 mt-1">High-level risk grouping</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setIsCategoryModalOpen(false)}
                className="w-9 h-9 rounded-full bg-teal-50 hover:bg-teal-100 flex items-center justify-center transition-all text-teal-700 hover:text-teal-800 cursor-pointer active:scale-90"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveCategory} className="flex min-h-0 flex-1 flex-col space-y-4 overflow-y-auto p-6 text-xs sm:p-8">
              <div>
                <label htmlFor="risk-category-name" className="block text-black/50 font-normal mb-1.5 text-helper uppercase tracking-widest ml-1">Category Name *</label>
                <input
                  id="risk-category-name"
                  type="text"
                  required
                  placeholder="e.g. Marine & Heavy Logistics"
                  value={categoryForm.name || ''}
                  onChange={(e) => setCategoryForm({ ...categoryForm, name: e.target.value })}
                  className="w-full bg-black/[0.02] border border-black/[0.08] rounded-2xl px-4 py-3 text-apple-dark font-normal focus:outline-none focus:ring-2 focus:ring-apple-blue/20 focus:border-apple-blue focus:bg-white transition-all"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label htmlFor="risk-category-code" className="block text-black/50 font-normal mb-1.5 text-helper uppercase tracking-widest ml-1">Category Code</label>
                  <input
                    id="risk-category-code"
                    type="text"
                    value={generateRiskCategoryCode(categoryForm.name || '')}
                    readOnly
                    aria-readonly="true"
                    className="w-full bg-black/[0.02] border border-black/[0.08] rounded-2xl px-4 py-3 text-apple-dark font-mono font-normal uppercase"
                  />
                </div>

                <div>
                  <Combobox
                    label="Status"
                    options={[
                      { value: 'Active', label: 'Active' },
                      { value: 'Inactive', label: 'Inactive' }
                    ]}
                    value={categoryForm.status || 'Active'}
                    onChange={(val) => setCategoryForm({ ...categoryForm, status: val as any })}
                  />
                </div>
              </div>

              <div>
                <label className="block text-black/50 font-normal mb-1.5 text-helper uppercase tracking-widest ml-1">Category Description</label>
                <textarea
                  rows={3}
                  placeholder="Summarize the underwriting domain, loss exposures, or policy scope for this category..."
                  value={categoryForm.description || ''}
                  onChange={(e) => setCategoryForm({ ...categoryForm, description: e.target.value })}
                  className="w-full bg-black/[0.02] border border-black/[0.08] rounded-2xl px-4 py-3 text-apple-dark font-medium focus:outline-none focus:ring-2 focus:ring-apple-blue/20 focus:border-apple-blue focus:bg-white transition-all resize-y min-h-[70px]"
                />
              </div>

              <div className="p-4 bg-emerald-50/70 border border-emerald-200/80 rounded-2xl flex items-start gap-3">
                <input
                  type="checkbox"
                  id="applyVatCategoryCheckbox"
                  checked={!!(categoryForm.applyVat ?? categoryForm.applyGraTax)}
                  onChange={(e) => setCategoryForm({ ...categoryForm, applyVat: e.target.checked, applyGraTax: e.target.checked })}
                  className="mt-0.5 w-4 h-4 rounded border-slate-300 text-emerald-600 focus:ring-emerald-500 cursor-pointer"
                />
                <label htmlFor="applyVatCategoryCheckbox" className="cursor-pointer space-y-0.5 select-none">
                  <span className="font-normal text-slate-900 text-xs flex items-center gap-1.5">
                    <Percent className="w-3.5 h-3.5 text-emerald-600" />
                    Apply VAT ({currentTaxSettings?.vatPercentage ?? currentTaxSettings?.graTaxPercentage ?? 15}%) to Net Premium
                  </span>
                  <span className="text-helper text-slate-500 font-medium block leading-normal">
                    When checked, VAT will be deducted from the gross premium first, before calculating brokerage share on the remaining balance for all Risk Types under this category.
                  </span>
                </label>
              </div>

              <div className="p-4 bg-amber-50/70 border border-amber-200/80 rounded-2xl flex items-start gap-3">
                <input
                  type="checkbox"
                  id="applyNicCategoryCheckbox"
                  checked={categoryForm.applyNicStickerFee ?? true}
                  onChange={(e) => setCategoryForm({ ...categoryForm, applyNicStickerFee: e.target.checked })}
                  className="mt-0.5 w-4 h-4 rounded border-slate-300 text-amber-600 focus:ring-amber-500 cursor-pointer"
                />
                <label htmlFor="applyNicCategoryCheckbox" className="cursor-pointer space-y-0.5 select-none">
                  <span className="font-normal text-slate-900 text-xs flex items-center gap-1.5">
                    <ShieldCheck className="w-3.5 h-3.5 text-amber-600" />
                    Apply NIC Sticker fee
                  </span>
                  <span className="text-helper text-slate-500 font-medium block leading-normal">
                    When checked, the policy creation form will include an input for the NIC Sticker fee and apply it to calculations for all Risk Types under this category.
                  </span>
                </label>
              </div>

              <div className="sticky bottom-0 z-10 -mx-6 -mb-6 mt-4 flex shrink-0 items-center justify-end gap-3 border-t border-slate-200 bg-white px-6 py-5 sm:-mx-8 sm:-mb-8 sm:px-8">
                <button
                  type="button"
                  onClick={() => setIsCategoryModalOpen(false)}
                  className="px-6 py-2.5 text-xs font-normal text-teal-700 hover:text-teal-800 transition-colors rounded-full cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="rounded-xl bg-teal-700 px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-teal-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-600 focus-visible:ring-offset-2"
                >
                  {editingCategory ? 'Save Changes' : 'Create Category'}
                </button>
              </div>
            </form>
          </div>
        </motion.div>
      )}</AnimatePresence>}

      {/* -------------------------------------------------------------------------------- */}
      {/* MODAL 3: PROVISION / EDIT USER ACCOUNT */}
      {/* -------------------------------------------------------------------------------- */}
      {<AnimatePresence>{isUserModalOpen && (
        <motion.div initial={{ opacity: 0, x: "100%" }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: "100%" }} transition={{ duration: 0.4, ease: [0.22, 1, 0.36, 1] }} className="fixed inset-0 z-[70] flex justify-end animate-in fade-in duration-200">
          <button type="button" aria-label="Close team member form" onClick={() => setIsUserModalOpen(false)} className="absolute inset-0 bg-slate-950/60 backdrop-blur-[2px]" />
          <div role="dialog" aria-modal="true" aria-labelledby="user-drawer-title" className="relative flex h-full w-full max-w-[1200px] flex-col overflow-hidden bg-white shadow-2xl animate-in slide-in-from-right duration-300 sm:w-[min(68vw,1200px)]">
            {/* Header */}
            <div className="sticky top-0 z-20 px-6 py-6 border-b border-black/[0.04] flex items-center justify-between bg-white shrink-0 sm:px-8">
              <div className="flex items-center gap-4">
                <div className="w-12 h-12 rounded-2xl bg-apple-blue/10 text-apple-blue flex items-center justify-center transition-transform hover:scale-110 duration-300">
                  <UserPlus className="w-6 h-6" />
                </div>
                <div>
                  <h3 id="user-drawer-title" className="font-semibold text-apple-dark text-2xl tracking-tight leading-none">
                    {editingUser ? 'Account Profile' : 'Onboard Team Member'}
                  </h3>
                  <p className="text-sm font-medium text-slate-500 mt-1.5 flex items-center gap-1.5">
                    <span className="w-1.5 h-1.5 rounded-full bg-apple-blue/40" />
                    Secure identity & access control management
                  </p>
                </div>
              </div>
              <button 
                type="button"
                onClick={() => setIsUserModalOpen(false)}
                className="w-10 h-10 rounded-full bg-teal-50 text-teal-700 hover:bg-teal-100 hover:text-teal-800 flex items-center justify-center transition-all cursor-pointer active:scale-90 group"
              >
                <X className="w-5 h-5 group-hover:rotate-90 transition-transform duration-300" />
              </button>
            </div>

            {/* Scrollable Content */}
            <div className="flex-1 overflow-y-auto custom-scrollbar">
              <form onSubmit={handleSaveUser} id="user-form" className="p-6 space-y-8 sm:p-8">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-x-8 gap-y-6">
                  {/* Basic Info Section */}
                  <div className="space-y-6 col-span-full">
                    <div className="flex items-center gap-2 mb-2">
                      <div className="h-4 w-1 bg-apple-blue rounded-full" />
                      <span className="text-helper font-normal text-apple-dark/60 uppercase tracking-widest">Core Identity</span>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                      <div className="space-y-2">
                        <label className="text-helper font-normal text-black/40 uppercase tracking-widest ml-1">Full Name</label>
                        <input
                          type="text"
                          required
                          placeholder="John Doe"
                          value={userForm.name}
                          onChange={(e) => setUserForm({ ...userForm, name: e.target.value })}
                          className="w-full bg-black/[0.02] border border-black/[0.06] rounded-2xl px-5 py-4 text-md text-apple-dark font-normal focus:outline-none focus:ring-4 focus:ring-apple-blue/5 focus:border-apple-blue focus:bg-white transition-all placeholder:text-black/20"
                        />
                      </div>

                      <div className="space-y-2">
                        <label className="text-helper font-normal text-black/40 uppercase tracking-widest ml-1">Work Email</label>
                        <input
                          type="email"
                          required
                          placeholder="name@brokerguard.com"
                          value={userForm.email}
                          disabled={Boolean(editingUser)}
                          onChange={(e) => setUserForm({ ...userForm, email: e.target.value })}
                          className="w-full bg-black/[0.02] border border-black/[0.06] rounded-2xl px-5 py-4 text-md text-apple-dark font-normal focus:outline-none focus:ring-4 focus:ring-apple-blue/5 focus:border-apple-blue focus:bg-white transition-all placeholder:text-black/20 disabled:cursor-not-allowed disabled:opacity-60"
                        />
                        {editingUser && <p className="ml-1 text-helper text-black/40">Email is tied to the sign-in identity. To change it, remove this account and invite the new address.</p>}
                      </div>
                    </div>
                  </div>

                  {/* Organization Section */}
                  <div className="space-y-6 col-span-full pt-4">
                    <div className="flex items-center gap-2 mb-2">
                      <div className="h-4 w-1 bg-indigo-500 rounded-full" />
                      <span className="text-helper font-normal text-apple-dark/60 uppercase tracking-widest">Placement & Hierarchy</span>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                      <div className="space-y-2">
                        <Combobox
                          label="Permission Set"
                          options={roles.map((r) => ({ value: r.id, label: r.name }))}
                          value={userForm.roleId}
                          onChange={(val) => setUserForm({ ...userForm, roleId: val })}
                        />
                      </div>

                      <div className="space-y-2">
                        <label className="text-helper font-normal text-black/40 uppercase tracking-widest ml-1">Department</label>
                        <input
                          type="text"
                          placeholder="e.g. Risk Ops"
                          value={userForm.department}
                          onChange={(e) => setUserForm({ ...userForm, department: e.target.value })}
                          className="w-full bg-black/[0.02] border border-black/[0.06] rounded-2xl px-5 py-4 text-md text-apple-dark font-normal focus:outline-none focus:ring-4 focus:ring-apple-blue/5 focus:border-apple-blue focus:bg-white transition-all placeholder:text-black/20"
                        />
                      </div>
                    </div>
                  </div>

                  {/* Performance Targets */}
                  <div className="space-y-6 col-span-full pt-4">
                    <div className="flex items-center gap-2 mb-2">
                      <div className="h-4 w-1 bg-emerald-500 rounded-full" />
                      <span className="text-helper font-normal text-apple-dark/60 uppercase tracking-widest">Performance Targets</span>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                      <div className="space-y-2">
                        <label className="text-helper font-normal text-black/40 uppercase tracking-widest ml-1">Annual Revenue Goal (GH₵)</label>
                        <div className="relative">
                          <input
                            type="number"
                            step="any"
                            placeholder="0.00"
                            value={revenueGoalInput}
                            onChange={(e) => {
                              const val = e.target.value;
                              setRevenueGoalInput(val);
                              setUserForm({ ...userForm, targetAmount: val === '' ? 0 : parseFloat(val) || 0 });
                            }}
                            onBlur={() => {
                              setRevenueGoalInput(userForm.targetAmount ? String(userForm.targetAmount) : '0');
                            }}
                            className="w-full bg-black/[0.02] border border-black/[0.06] rounded-2xl px-5 py-4 pl-12 text-md text-apple-dark font-normal focus:outline-none focus:ring-4 focus:ring-apple-blue/5 focus:border-apple-blue focus:bg-white transition-all"
                          />
                          <span className="absolute left-5 top-1/2 -translate-y-1/2 text-black/20 font-normal text-sm">₵</span>
                        </div>
                      </div>

                      <div className="space-y-2">
                        <Combobox
                          label="Target Fiscal Year"
                          options={Array.from({ length: 10 }, (_, i) => new Date().getFullYear() + i).map(year => ({
                            value: year.toString(),
                            label: year.toString()
                          }))}
                          value={userForm.targetYear || ''}
                          onChange={(val) => setUserForm({ ...userForm, targetYear: val })}
                        />
                      </div>
                    </div>
                  </div>

                  {/* Assigned Role Permissions */}
                  <div className="space-y-4 col-span-full pt-4">
                    <div className="flex items-center justify-between mb-2">
                      <div className="flex items-center gap-2">
                        <div className="h-4 w-1 bg-emerald-500 rounded-full" />
                        <span className="text-helper font-normal text-apple-dark/60 uppercase tracking-widest">Inherited Permissions</span>
                      </div>
                      <span className="text-micro font-normal text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-full uppercase tracking-tighter">
                        {assignedRolePermissions.length} permissions
                      </span>
                    </div>

                    <div className="rounded-2xl border border-emerald-100 bg-emerald-50/40 p-4">
                      <p className="text-helper leading-relaxed text-slate-600">
                        This member inherits permissions from {assignedUserRoles.length
                          ? assignedUserRoles.map((role) => role.name).join(', ')
                          : 'the selected permission set'}. To change access, update the permission set.
                      </p>
                      {assignedRolePermissions.length > 0 ? (
                        <div className="mt-3 flex flex-wrap gap-2">
                          {assignedRolePermissions.map((permissionKey) => {
                            const permission = PERMISSIONS_LIST.find(({ key }) => key === permissionKey);
                            const label = permission?.label ?? permissionKey.split('_').map((part) => part.charAt(0).toUpperCase() + part.slice(1)).join(' ');
                            return (
                              <span key={permissionKey} title={permission?.description} className="rounded-full border border-emerald-200 bg-white px-3 py-1.5 text-xs font-medium text-emerald-800">
                                {label}
                              </span>
                            );
                          })}
                        </div>
                      ) : (
                        <p className="mt-3 text-helper font-medium text-slate-500">The selected permission set has no permissions.</p>
                      )}
                    </div>
                  </div>

                  {/* Help Section */}
                  <div className="space-y-4 col-span-full pt-6 border-t border-black/[0.04]">
                    <div className="bg-indigo-50/50 rounded-[24px] p-6 border border-indigo-100/50 flex gap-4">
                      <div className="w-10 h-10 rounded-xl bg-indigo-500/10 text-indigo-600 flex items-center justify-center shrink-0">
                        <ShieldAlert className="w-5 h-5" />
                      </div>
                      <div className="space-y-1">
                        <h4 className="text-body font-normal text-indigo-900">Email Invitation Note</h4>
                        <p className="text-support leading-relaxed text-indigo-700/70 font-medium">
                          Invited members will receive a password reset link. 
                          If they don't receive it, please verify that the email provider and invitation template are active in your 
                          <a href="https://supabase.com/dashboard/project/_/auth/templates" target="_blank" rel="noreferrer" className="underline hover:text-indigo-900 mx-1">
                            Supabase Dashboard
                          </a> 
                          and check the spam folder.
                        </p>
                      </div>
                    </div>
                  </div>
                </div>
              </form>
            </div>

            {/* Footer */}
            <div className="p-5 border-t border-slate-200 flex items-center justify-between bg-white shrink-0 sm:px-8 sm:py-5">
              <button
                type="button"
                onClick={() => setIsUserModalOpen(false)}
                className="px-8 py-3.5 text-xs font-normal text-teal-700 hover:text-teal-800 transition-all rounded-2xl active:scale-95 flex items-center gap-2 group"
              >
                <X className="w-4 h-4 opacity-50 group-hover:opacity-100" />
                Dismiss
              </button>
              <button
                type="submit"
                form="user-form"
                disabled={isInviteLoading}
                className="inline-flex items-center justify-center gap-3 rounded-xl bg-teal-700 px-5 py-3 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-teal-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-600 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50 group"
              >
                <div className="w-6 h-6 rounded-lg bg-white/10 flex items-center justify-center group-hover:scale-110 transition-transform">
                  {isInviteLoading ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : editingUser ? (
                    <Check className="w-4 h-4" />
                  ) : (
                    <Send className="w-4 h-4" />
                  )}
                </div>
                {isInviteLoading ? 'Sending Invite...' : editingUser ? 'Commit Profile Changes' : 'Onboard & Invite Member'}
              </button>
            </div>
          </div>
        </motion.div>
      )}</AnimatePresence>}

      {/* -------------------------------------------------------------------------------- */}
      {/* MODAL 4: CREATE / EDIT ROLE DEFINITION */}
      {/* -------------------------------------------------------------------------------- */}
      {<AnimatePresence>{isRoleModalOpen && (
        <motion.div initial={{ opacity: 0, x: "100%" }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: "100%" }} transition={{ duration: 0.4, ease: [0.22, 1, 0.36, 1] }} className="fixed inset-0 z-[70] flex justify-end animate-in fade-in duration-200">
          <button type="button" aria-label="Close role form" onClick={() => setIsRoleModalOpen(false)} className="absolute inset-0 bg-slate-950/60 backdrop-blur-[2px]" />
          <div role="dialog" aria-modal="true" aria-labelledby="role-drawer-title" className="relative flex h-full w-full max-w-[1200px] flex-col overflow-hidden bg-white shadow-2xl animate-in slide-in-from-right duration-300 sm:w-[min(68vw,1200px)]">
            <div className="sticky top-0 z-20 flex shrink-0 items-center justify-between border-b border-black/[0.06] bg-white px-6 py-6 sm:px-8">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-2xl bg-indigo-50 text-indigo-600 flex items-center justify-center font-normal">
                  <Key className="w-5 h-5" />
                </div>
                <div>
                  <h3 id="role-drawer-title" className="font-semibold text-2xl text-apple-dark tracking-tight">
                    {editingRole ? 'Update Role Profile' : 'Define New Role'}
                  </h3>
                  <p className="text-sm font-normal text-slate-500 mt-1">Configure functional hierarchy and rights.</p>
                </div>
              </div>
              <button 
                type="button"
                onClick={() => setIsRoleModalOpen(false)}
                className="w-9 h-9 rounded-full bg-teal-50 hover:bg-teal-100 flex items-center justify-center transition-all text-teal-700 hover:text-teal-800 cursor-pointer active:scale-90"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveRole} className="flex min-h-0 flex-1 flex-col overflow-hidden">
              <div className="min-h-0 flex-1 space-y-6 overflow-y-auto p-6 custom-scrollbar sm:p-8">
              <div className="space-y-4">
                <div className="space-y-2">
                  <label className="text-helper font-normal text-black/40 uppercase tracking-widest ml-1">Role Designation</label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. Risk Audit Lead"
                    value={roleForm.name}
                    onChange={(e) => setRoleForm({ ...roleForm, name: e.target.value })}
                    className="w-full bg-black/[0.02] border border-black/[0.08] rounded-2xl px-4 py-3.5 text-md text-apple-dark font-normal focus:outline-none focus:ring-2 focus:ring-apple-blue/20 focus:border-apple-blue focus:bg-white transition-all"
                  />
                </div>

                <div className="space-y-2">
                  <label className="text-helper font-normal text-black/40 uppercase tracking-widest ml-1">Scope Description</label>
                  <textarea
                    rows={2}
                    placeholder="Briefly describe the operational boundaries..."
                    value={roleForm.description}
                    onChange={(e) => setRoleForm({ ...roleForm, description: e.target.value })}
                    className="w-full bg-black/[0.02] border border-black/[0.08] rounded-2xl px-4 py-3.5 text-md text-apple-dark font-medium focus:outline-none focus:ring-2 focus:ring-apple-blue/20 focus:border-apple-blue focus:bg-white transition-all resize-y min-h-[60px]"
                  />
                </div>
              </div>

              <div className="space-y-3">
                <div className="flex items-center justify-between mb-1">
                  <label className="text-helper font-normal text-apple-blue uppercase tracking-widest ml-1">Functional Rights (CRUD)</label>
                  <span className="text-micro font-normal text-black/30 uppercase">Sidebar Pages Access</span>
                </div>
                
                <div className="space-y-4 max-h-[360px] overflow-y-auto pr-2 custom-scrollbar">
                  {[
                    { key: 'dashboard', label: 'Dashboard Page', description: 'Analyze business performance & loss ratios' },
                    { key: 'marketing', label: 'Marketing Page', description: 'Execute campaigns & client prospecting' },
                    { key: 'clients', label: 'Clients Page', description: 'Onboard and manage client profiles' },
                    { key: 'policies', label: 'Policies Page', description: 'Issue, edit, and bind insurance policies & binders' },
                    { key: 'claims', label: 'Claims Page', description: 'Register FNOL claims, loss adjustment & settlements' },
                    { key: 'accounts', label: 'Accounts Page', description: 'Inspect relationship officer ledger & brokerage shares' },
                    { key: 'reports', label: 'Reports Page', description: 'Access production, expiring, relationship & claims reports' },
                    { key: 'settings', label: 'Settings Page', description: 'Configure system settings, users, branches, risk types & rules' }
                  ].map((feat) => {
                    return (
                      <div key={feat.key} className="bg-black/[0.01] border border-black/[0.04] p-4 rounded-2xl space-y-3">
                        <div className="flex flex-col gap-0.5">
                          <span className="text-body font-normal text-apple-dark">{feat.label}</span>
                          <span className="text-micro text-black/40 font-medium leading-tight">{feat.description}</span>
                        </div>
                        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                          {[
                            { op: 'create', label: 'Create (C)', activeClass: 'bg-teal-700/10 text-teal-700 border-teal-700/20' },
                            { op: 'read', label: 'Read (R)', activeClass: 'bg-teal-700/10 text-teal-700 border-teal-700/20' },
                            { op: 'update', label: 'Update (U)', activeClass: 'bg-teal-700/10 text-teal-700 border-teal-700/20' },
                            { op: 'delete', label: 'Delete (D)', activeClass: 'bg-teal-700/10 text-teal-700 border-teal-700/20' }
                          ].map((crud) => {
                            const permKey = `${crud.op}_${feat.key}` as PermissionKey;
                            const isSelected = roleForm.permissions.includes(permKey);
                            return (
                              <button
                                type="button"
                                key={crud.op}
                                onClick={() => {
                                  if (isSelected) {
                                    setRoleForm({
                                      ...roleForm,
                                      permissions: roleForm.permissions.filter((k) => k !== permKey),
                                    });
                                  } else {
                                    setRoleForm({
                                      ...roleForm,
                                      permissions: [...roleForm.permissions, permKey],
                                    });
                                  }
                                }}
                                className={`px-3 py-2 rounded-xl text-helper font-medium border text-center transition-all cursor-pointer ${
                                  isSelected
                                    ? `${crud.activeClass} font-semibold shadow-xs`
                                    : 'bg-teal-50 text-teal-700 border-teal-200 hover:bg-teal-100 hover:text-teal-800'
                                }`}
                              >
                                {crud.label}
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              </div>
              <div className="flex shrink-0 items-center justify-end gap-3 border-t border-slate-200 bg-white px-6 py-5 sm:px-8">
                <button
                  type="button"
                  onClick={() => setIsRoleModalOpen(false)}
                  className="px-6 py-2.5 text-xs font-normal text-teal-700 hover:text-teal-800 transition-colors rounded-xl cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="rounded-xl bg-teal-700 px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-teal-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-600 focus-visible:ring-offset-2"
                >
                  {editingRole ? 'Update Profile' : 'Create Role'}
                </button>
              </div>
            </form>
          </div>
        </motion.div>
      )}</AnimatePresence>}


      {/* -------------------------------------------------------------------------------- */}
      {/* MODAL: ADD / EDIT CURRENCY */}
      {/* -------------------------------------------------------------------------------- */}
      {<AnimatePresence>{isCurrencyModalOpen && (
        <motion.div initial={{ opacity: 0, x: "100%" }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: "100%" }} transition={{ duration: 0.4, ease: [0.22, 1, 0.36, 1] }} className="fixed inset-0 z-[70] flex justify-end animate-in fade-in duration-200">
          <button type="button" aria-label="Close currency form" onClick={() => setIsCurrencyModalOpen(false)} className="absolute inset-0 bg-slate-950/60 backdrop-blur-[2px]" />
          <div role="dialog" aria-modal="true" aria-labelledby="currency-drawer-title" className="relative flex h-full w-full max-w-[1200px] flex-col overflow-hidden bg-white shadow-2xl animate-in slide-in-from-right duration-300 sm:w-[min(68vw,1200px)]">
            <div className="sticky top-0 z-20 flex shrink-0 items-center justify-between border-b border-black/[0.06] bg-white px-6 py-6 sm:px-8">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-2xl bg-apple-blue/10 text-apple-blue flex items-center justify-center font-normal">
                  <Coins className="w-5 h-5" />
                </div>
                <div>
                  <h3 id="currency-drawer-title" className="font-semibold text-2xl text-apple-dark tracking-tight">
                    {editingCurrency ? 'Edit Currency' : 'Add New Currency'}
                  </h3>
                  <p className="text-sm font-normal text-slate-500 mt-1">Currency Configuration</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setIsCurrencyModalOpen(false)}
                className="w-9 h-9 rounded-full bg-teal-50 hover:bg-teal-100 flex items-center justify-center transition-all text-teal-700 hover:text-teal-800 cursor-pointer active:scale-90"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveCurrency} className="flex min-h-0 flex-1 flex-col space-y-4 overflow-y-auto p-6 text-xs sm:p-8">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-black/50 font-normal mb-1.5 text-helper uppercase tracking-widest ml-1">Currency Code *</label>
                  <input
                    type="text"
                    required
                    maxLength={5}
                    placeholder="e.g. USD"
                    value={currencyForm.code || ''}
                    onChange={(e) => setCurrencyForm({ ...currencyForm, code: e.target.value.toUpperCase() })}
                    className="w-full bg-black/[0.02] border border-black/[0.08] rounded-2xl px-4 py-3 text-apple-dark font-mono font-normal focus:outline-none focus:ring-2 focus:ring-apple-blue/20 focus:border-apple-blue focus:bg-white transition-all uppercase"
                  />
                </div>

                <div>
                  <label className="block text-black/50 font-normal mb-1.5 text-helper uppercase tracking-widest ml-1">Symbol *</label>
                  <input
                    type="text"
                    required
                    maxLength={5}
                    placeholder="e.g. $"
                    value={currencyForm.symbol || ''}
                    onChange={(e) => setCurrencyForm({ ...currencyForm, symbol: e.target.value })}
                    className="w-full bg-black/[0.02] border border-black/[0.08] rounded-2xl px-4 py-3 text-apple-dark font-normal focus:outline-none focus:ring-2 focus:ring-apple-blue/20 focus:border-apple-blue focus:bg-white transition-all"
                  />
                </div>
              </div>

              <div>
                <label className="block text-black/50 font-normal mb-1.5 text-helper uppercase tracking-widest ml-1">Currency Name *</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. US Dollar"
                  value={currencyForm.name || ''}
                  onChange={(e) => setCurrencyForm({ ...currencyForm, name: e.target.value })}
                  className="w-full bg-black/[0.02] border border-black/[0.08] rounded-2xl px-4 py-3 text-apple-dark font-normal focus:outline-none focus:ring-2 focus:ring-apple-blue/20 focus:border-apple-blue focus:bg-white transition-all"
                />
              </div>

              <div>
                <Combobox
                  label="Status"
                  options={[
                    { value: 'Active', label: 'Active' },
                    { value: 'Inactive', label: 'Inactive' }
                  ]}
                  value={currencyForm.status || 'Active'}
                  onChange={(val) => setCurrencyForm({ ...currencyForm, status: val as any })}
                />
              </div>

              <div className="sticky bottom-0 z-10 -mx-6 -mb-6 mt-4 flex shrink-0 items-center justify-end gap-3 border-t border-slate-200 bg-white px-6 py-5 sm:-mx-8 sm:-mb-8 sm:px-8">
                <button
                  type="button"
                  onClick={() => setIsCurrencyModalOpen(false)}
                  className="px-6 py-2.5 text-xs font-normal text-teal-700 hover:text-teal-800 transition-colors rounded-full cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="rounded-xl bg-teal-700 px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-teal-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-600 focus-visible:ring-offset-2"
                >
                  {editingCurrency ? 'Save Changes' : 'Add Currency'}
                </button>
              </div>
            </form>
          </div>
        </motion.div>
      )}</AnimatePresence>}


      {/* -------------------------------------------------------------------------------- */}
      {/* MODAL 6: ADD / EDIT BRANCH */}
      {/* -------------------------------------------------------------------------------- */}
      {<AnimatePresence>{isBranchModalOpen && (
        <motion.div initial={{ opacity: 0, x: "100%" }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: "100%" }} transition={{ duration: 0.4, ease: [0.22, 1, 0.36, 1] }} className="fixed inset-0 z-[70] flex justify-end animate-in fade-in duration-200">
          <button type="button" aria-label="Close branch form" onClick={() => setIsBranchModalOpen(false)} className="absolute inset-0 bg-slate-950/60 backdrop-blur-[2px]" />
          <div role="dialog" aria-modal="true" aria-labelledby="branch-drawer-title" className="relative flex h-full w-full max-w-[1200px] flex-col overflow-hidden bg-white shadow-2xl animate-in slide-in-from-right duration-300 sm:w-[min(68vw,1200px)]">
            <div className="sticky top-0 z-20 flex shrink-0 items-center justify-between border-b border-black/[0.06] bg-white px-6 py-6 sm:px-8">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-2xl bg-apple-blue/10 text-apple-blue flex items-center justify-center font-normal">
                  <Building2 className="w-5 h-5" />
                </div>
                <div>
                  <h3 id="branch-drawer-title" className="font-semibold text-2xl text-apple-dark tracking-tight">
                    {editingBranch ? 'Edit Branch Office' : 'Register New Branch'}
                  </h3>
                  <p className="text-sm font-normal text-slate-500 mt-1">Regional office network setup</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setIsBranchModalOpen(false)}
                className="w-9 h-9 rounded-full bg-teal-50 hover:bg-teal-100 flex items-center justify-center transition-all text-teal-700 hover:text-teal-800 cursor-pointer active:scale-90"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveBranch} className="flex min-h-0 flex-1 flex-col space-y-4 overflow-y-auto p-6 text-xs sm:p-8">
              <div className="grid grid-cols-2 gap-3">
                <div className="col-span-2 sm:col-span-1">
                  <label className="block text-black/50 font-normal mb-1.5 text-helper uppercase tracking-widest ml-1">Branch Name *</label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. London HQ"
                    value={branchForm.name || ''}
                    onChange={(e) => setBranchForm({ ...branchForm, name: e.target.value })}
                    className="w-full bg-black/[0.02] border border-black/[0.08] rounded-2xl px-4 py-3 text-apple-dark font-normal focus:outline-none focus:ring-2 focus:ring-apple-blue/20 focus:border-apple-blue focus:bg-white transition-all"
                  />
                </div>
                <div className="col-span-2 sm:col-span-1">
                  <label className="block text-black/50 font-normal mb-1.5 text-helper uppercase tracking-widest ml-1">Branch Code</label>
                  <input
                    type="text"
                    placeholder="e.g. LON-01"
                    value={branchForm.code || ''}
                    onChange={(e) => setBranchForm({ ...branchForm, code: e.target.value })}
                    className="w-full bg-black/[0.02] border border-black/[0.08] rounded-2xl px-4 py-3 text-apple-dark font-mono font-normal focus:outline-none focus:ring-2 focus:ring-apple-blue/20 focus:border-apple-blue focus:bg-white transition-all uppercase"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-black/50 font-normal mb-1.5 text-helper uppercase tracking-widest ml-1">Location *</label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. London, UK"
                    value={branchForm.location || ''}
                    onChange={(e) => setBranchForm({ ...branchForm, location: e.target.value })}
                    className="w-full bg-black/[0.02] border border-black/[0.08] rounded-2xl px-4 py-3 text-apple-dark font-normal focus:outline-none focus:ring-2 focus:ring-apple-blue/20 focus:border-apple-blue focus:bg-white transition-all"
                  />
                </div>
                <div>
                  <label className="block text-black/50 font-normal mb-1.5 text-helper uppercase tracking-widest ml-1">Branch Manager</label>
                  <input
                    type="text"
                    placeholder="e.g. Sarah Jenkins"
                    value={branchForm.manager || ''}
                    onChange={(e) => setBranchForm({ ...branchForm, manager: e.target.value })}
                    className="w-full bg-black/[0.02] border border-black/[0.08] rounded-2xl px-4 py-3 text-apple-dark font-normal focus:outline-none focus:ring-2 focus:ring-apple-blue/20 focus:border-apple-blue focus:bg-white transition-all"
                  />
                </div>
              </div>

              <div>
                <label className="block text-black/50 font-normal mb-1.5 text-helper uppercase tracking-widest ml-1">Full Address</label>
                <textarea
                  rows={2}
                  placeholder="Street, City, Postal Code"
                  value={branchForm.address || ''}
                  onChange={(e) => setBranchForm({ ...branchForm, address: e.target.value })}
                  className="w-full bg-black/[0.02] border border-black/[0.08] rounded-2xl px-4 py-3 text-apple-dark font-medium focus:outline-none focus:ring-2 focus:ring-apple-blue/20 focus:border-apple-blue focus:bg-white transition-all resize-y min-h-[60px]"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-black/50 font-normal mb-1.5 text-helper uppercase tracking-widest ml-1">Contact Email</label>
                  <input
                    type="email"
                    placeholder="london@brokerguard.com"
                    value={branchForm.email || ''}
                    onChange={(e) => setBranchForm({ ...branchForm, email: e.target.value })}
                    className="w-full bg-black/[0.02] border border-black/[0.08] rounded-2xl px-4 py-3 text-apple-dark font-normal focus:outline-none focus:ring-2 focus:ring-apple-blue/20 focus:border-apple-blue focus:bg-white transition-all"
                  />
                </div>
                <div>
                  <label className="block text-black/50 font-normal mb-1.5 text-helper uppercase tracking-widest ml-1">Phone Number</label>
                  <input
                    type="tel"
                    placeholder="+44 20 7946 0000"
                    value={branchForm.phone || ''}
                    onChange={(e) => setBranchForm({ ...branchForm, phone: e.target.value })}
                    className="w-full bg-black/[0.02] border border-black/[0.08] rounded-2xl px-4 py-3 text-apple-dark font-normal focus:outline-none focus:ring-2 focus:ring-apple-blue/20 focus:border-apple-blue focus:bg-white transition-all"
                  />
                </div>
              </div>

              <div>
                <Combobox
                  label="Status"
                  options={[
                    { value: 'Active', label: 'Active' },
                    { value: 'Inactive', label: 'Inactive' }
                  ]}
                  value={branchForm.status || 'Active'}
                  onChange={(val) => setBranchForm({ ...branchForm, status: val as any })}
                />
              </div>

              <div className="sticky bottom-0 z-10 -mx-6 -mb-6 mt-4 flex shrink-0 items-center justify-end gap-3 border-t border-slate-200 bg-white px-6 py-5 sm:-mx-8 sm:-mb-8 sm:px-8">
                <button
                  type="button"
                  onClick={() => setIsBranchModalOpen(false)}
                  className="px-6 py-2.5 text-xs font-normal text-teal-700 hover:text-teal-800 transition-colors rounded-full cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="rounded-xl bg-teal-700 px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-teal-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-600 focus-visible:ring-offset-2"
                >
                  {editingBranch ? 'Save Changes' : 'Register Branch'}
                </button>
              </div>
            </form>
          </div>
        </motion.div>
      )}</AnimatePresence>}
    </div>
  );
};
