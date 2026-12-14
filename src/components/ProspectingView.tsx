import React, { useState, useMemo, useEffect } from 'react';
import { Table, TableHead, TableBody, TableRow, TableHeader, TableCell } from './Table';
import { motion, AnimatePresence } from 'motion/react';
import { 
  Target, 
  Plus, 
  Search, 
  TrendingUp, 
  DollarSign, 
  UserCheck, 
  Calendar, 
  Phone, 
  Mail, 
  Building2, 
  Edit2, 
  Trash2, 
  CheckCircle2, 
  X,
  ArrowRight,
  Briefcase,
  UserPlus,
  ArrowRightLeft,
  User,
  ChevronLeft,
  ChevronRight,
  ChevronsLeft,
  ChevronsRight,
  LayoutGrid,
  List,
} from 'lucide-react';
import { Combobox } from './Combobox';
import { formatAccounting, parseAccounting } from '../utils/formatUtils';
import { Prospect, ProspectStage, UserAccount, RiskTypeSetting, RiskLevel, CommunicationChannel } from '../types';
import { SearchFilterCard } from './SearchFilterCard';

interface ProspectingViewProps {
  prospects: Prospect[];
  onAddProspect: (prospect: Prospect) => void;
  onUpdateProspect: (prospect: Prospect) => void;
  onDeleteProspect: (id: string) => void;
  onConvertToClient?: (prospect: Prospect) => void;
  users: UserAccount[];
  riskTypes: RiskTypeSetting[];
}

const STAGES: ProspectStage[] = [
  'Prospecting',
  'Qualification',
  'Proposal',
  'Negotiation',
  'Closed Won',
  'Closed Lost',
];

export const ProspectingView: React.FC<ProspectingViewProps> = ({
  prospects,
  onAddProspect,
  onUpdateProspect,
  onDeleteProspect,
  onConvertToClient,
  users,
  riskTypes,
}) => {
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedStageFilter, setSelectedStageFilter] = useState<string>('all');
  const [selectedOfficerFilter, setSelectedOfficerFilter] = useState<string>('all');
  const [startDate, setStartDate] = useState<string>('');
  const [endDate, setEndDate] = useState<string>('');
  const [viewMode, setViewMode] = useState<'kanban' | 'list'>('kanban');

  // Modal State
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingProspect, setEditingProspect] = useState<Prospect | null>(null);
  const [estPremiumInput, setEstPremiumInput] = useState<string>('25000');
  const [form, setForm] = useState<Partial<Prospect>>({
    companyName: '',
    contactName: '',
    email: '',
    phone: '',
    clientType: '' as any,
    leadSource: '',
    industry: 'Commercial Business',
    ein: '',
    address: '',
    riskProfile: '' as any,
    preferredChannel: '' as any,
    lineOfBusiness: '',
    estimatedPremium: 25000,
    probability: 50,
    stage: '' as any,
    expectedCloseDate: new Date(Date.now() + 30 * 86400000).toISOString().split('T')[0],
    assignedOfficer: '',
    notes: '',
    date: new Date().toISOString().split('T')[0],
  });

  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [formErrors, setFormErrors] = useState<Record<string, string>>({});
  const [comparingStage, setComparingStage] = useState<ProspectStage | null>(null);

  const triggerToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 4000);
  };

  const [currentPage, setCurrentPage] = useState<number>(1);
  const [itemsPerPage, setItemsPerPage] = useState<number>(10);

  useEffect(() => {
    setCurrentPage(1);
  }, [searchTerm, selectedStageFilter, selectedOfficerFilter, startDate, endDate]);

  const filteredProspects = useMemo(() => {
    return prospects.filter((p) => {
      const matchesSearch =
        p.companyName.toLowerCase().includes(searchTerm.toLowerCase()) ||
        p.contactName.toLowerCase().includes(searchTerm.toLowerCase()) ||
        (p.leadSource && p.leadSource.toLowerCase().includes(searchTerm.toLowerCase())) ||
        p.lineOfBusiness.toLowerCase().includes(searchTerm.toLowerCase());
      const matchesStage = selectedStageFilter === 'all' || p.stage === selectedStageFilter;
      const matchesOfficer = selectedOfficerFilter === 'all' || p.assignedOfficer === selectedOfficerFilter;
      
      const pDate = new Date(p.lastContactDate);
      const matchesStart = !startDate || pDate >= new Date(startDate);
      const matchesEnd = !endDate || pDate <= new Date(endDate);

      return matchesSearch && matchesStage && matchesOfficer && matchesStart && matchesEnd;
    });
  }, [prospects, searchTerm, selectedStageFilter, selectedOfficerFilter, startDate, endDate]);

  const totalPages = Math.ceil(filteredProspects.length / itemsPerPage) || 1;
  const startItem = filteredProspects.length === 0 ? 0 : (currentPage - 1) * itemsPerPage + 1;
  const endItem = Math.min(currentPage * itemsPerPage, filteredProspects.length);

  const paginatedProspects = useMemo(() => {
    const start = (currentPage - 1) * itemsPerPage;
    return filteredProspects.slice(start, start + itemsPerPage);
  }, [filteredProspects, currentPage, itemsPerPage]);

  const getPageNumbers = () => {
    const pages: (number | string)[] = [];
    if (totalPages <= 7) {
      for (let i = 1; i <= totalPages; i++) pages.push(i);
    } else {
      pages.push(1);
      if (currentPage > 3) pages.push('...');
      const start = Math.max(2, currentPage - 1);
      const end = Math.min(totalPages - 1, currentPage + 1);
      for (let i = start; i <= end; i++) pages.push(i);
      if (currentPage < totalPages - 2) pages.push('...');
      pages.push(totalPages);
    }
    return pages;
  };

  // Pipeline metrics
  const stats = useMemo(() => {
    const totalPipeline = filteredProspects
      .filter((p) => p.stage !== 'Closed Lost')
      .reduce((sum, p) => sum + (p.estimatedPremium || 0), 0);

    const weightedPipeline = filteredProspects
      .filter((p) => p.stage !== 'Closed Lost' && p.stage !== 'Closed Won')
      .reduce((sum, p) => sum + (p.estimatedPremium || 0) * ((p.probability || 0) / 100), 0);

    const closedWonCount = filteredProspects.filter((p) => p.stage === 'Closed Won').length;

    const activeCount = filteredProspects.filter((p) => p.stage !== 'Closed Won' && p.stage !== 'Closed Lost').length;

    return {
      totalPipeline,
      weightedPipeline,
      closedWonCount,
      activeCount,
    };
  }, [filteredProspects]);

  const handleOpenModal = (prospect?: Prospect) => {
    setFormErrors({});
    if (prospect) {
      setEditingProspect(prospect);
      setForm(prospect);
      setEstPremiumInput(prospect.estimatedPremium ? String(prospect.estimatedPremium) : '');
    } else {
      setEditingProspect(null);
      setForm({
        companyName: '',
        contactName: '',
        email: '',
        phone: '',
        clientType: '' as any,
        leadSource: '',
        industry: 'Commercial Business',
        ein: '',
        address: '',
        riskProfile: '' as any,
        preferredChannel: '' as any,
        lineOfBusiness: '',
        estimatedPremium: 25000,
        probability: 50,
        stage: '' as any,
        expectedCloseDate: new Date(Date.now() + 30 * 86400000).toISOString().split('T')[0],
        assignedOfficer: '',
        notes: '',
        date: new Date().toISOString().split('T')[0],
      });
      setEstPremiumInput('25000');
    }
    setIsModalOpen(true);
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.companyName || !form.contactName) {
      triggerToast('Please provide Company Name and Contact Name.');
      return;
    }

    // Validate dropdowns
    const errors: Record<string, string> = {};
    if (!form.clientType) errors.clientType = 'Please select a client type.';
    if (!form.riskProfile) errors.riskProfile = 'Please select a risk profile.';
    if (!form.leadSource) errors.leadSource = 'Please select a lead source.';
    if (!form.lineOfBusiness) errors.lineOfBusiness = 'Please select a line of business.';
    if (!form.stage) errors.stage = 'Please select a pipeline stage.';
    if (!form.preferredChannel) errors.preferredChannel = 'Please select a preferred channel.';
    if (!form.assignedOfficer) errors.assignedOfficer = 'Please select an assigned officer.';

    if (Object.keys(errors).length > 0) {
      setFormErrors(errors);
      triggerToast('Please select a value for all required dropdown fields.');
      return;
    }

    if (editingProspect) {
      onUpdateProspect({
        ...(editingProspect as Prospect),
        ...form,
        lastContactDate: new Date().toISOString().split('T')[0],
      } as Prospect);
      triggerToast(`Prospect "${form.companyName}" successfully updated.`);
    } else {
      const newPros: Prospect = {
        id: `pros-${Date.now()}`,
        companyName: form.companyName || '',
        contactName: form.contactName || '',
        email: form.email || '',
        phone: form.phone || '',
        clientType: form.clientType,
        leadSource: form.leadSource,
        industry: form.industry || 'Commercial Business',
        ein: form.ein || 'GH-000000',
        address: form.address || 'Address on file',
        location: '',
        riskProfile: form.riskProfile,
        preferredChannel: form.preferredChannel,
        lineOfBusiness: form.lineOfBusiness,
        estimatedPremium: Number(form.estimatedPremium) || 0,
        probability: Number(form.probability) || 50,
        stage: form.stage,
        expectedCloseDate: form.expectedCloseDate || new Date().toISOString().split('T')[0],
        assignedOfficer: form.assignedOfficer,
        notes: form.notes || '',
        lastContactDate: new Date().toISOString().split('T')[0],
        date: form.date || new Date().toISOString().split('T')[0],
      };
      onAddProspect(newPros);
      triggerToast(`New prospect "${newPros.companyName}" added to sales pipeline.`);
    }
    setIsModalOpen(false);
  };

  const handleStageChange = (prospectId: string, newStage: ProspectStage) => {
    const target = prospects.find((p) => p.id === prospectId);
    if (target) {
      const updated = {
        ...target,
        stage: newStage,
        probability: newStage === 'Closed Won' ? 100 : newStage === 'Closed Lost' ? 0 : target.probability,
        lastContactDate: new Date().toISOString().split('T')[0],
      };
      onUpdateProspect(updated);
      triggerToast(`Moved ${target.companyName} to stage "${newStage}".`);
    }
  };

  return (
    <div className="space-y-6 animate-in fade-in duration-500">
      {/* Toast Alert */}
      {toastMessage && (
        <div className="fixed bottom-6 right-6 z-50 bg-slate-900 text-white px-4 py-3 rounded-xl shadow-lg flex items-center gap-2.5 text-xs">
          <CheckCircle2 className="w-4 h-4 text-slate-300" />
          <span>{toastMessage}</span>
        </div>
      )}

      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <span className="text-helper font-normal text-slate-500 tracking-wide flex items-center gap-1.5">
            <Target className="w-3.5 h-3.5 text-slate-400" /> Sales Pipeline & CRM
          </span>
        </div>

        <div className="flex items-center gap-3 self-start sm:self-auto">
          {/* View Toggle Group */}
          <div className="flex items-center gap-1 bg-slate-100 p-1 rounded-xl border border-slate-200/80">
            <button
              type="button"
              onClick={() => setViewMode('kanban')}
              className={`px-3 py-1.5 rounded-lg text-xs font-normal transition-all flex items-center gap-1.5 cursor-pointer border-0 ${
                viewMode === 'kanban'
                  ? 'bg-white text-slate-900 shadow-2xs font-medium'
                  : 'text-slate-500 hover:text-slate-900'
              }`}
            >
              <LayoutGrid className="w-3.5 h-3.5" />
              Kanban Board
            </button>
            <button
              type="button"
              onClick={() => setViewMode('list')}
              className={`px-3 py-1.5 rounded-lg text-xs font-normal transition-all flex items-center gap-1.5 cursor-pointer border-0 ${
                viewMode === 'list'
                  ? 'bg-white text-slate-900 shadow-2xs font-medium'
                  : 'text-slate-500 hover:text-slate-900'
              }`}
            >
              <List className="w-3.5 h-3.5" />
              List View
            </button>
          </div>

          <button
            onClick={() => handleOpenModal()}
            className="px-4 py-2 bg-slate-900 text-white rounded-xl text-xs font-normal hover:bg-slate-800 transition-all flex items-center gap-2 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" /> Add Prospect
          </button>
        </div>
      </div>

      {/* Stats Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white p-5 rounded-2xl border border-slate-200/70 shadow-2xs relative overflow-hidden">
          <div className="absolute top-0 left-0 right-0 h-1 bg-apple-blue" />
          <span className="text-helper font-normal text-slate-500 flex items-center gap-1.5">
            <DollarSign className="w-3.5 h-3.5 text-apple-blue" /> Total Pipeline Value
          </span>
          <div className="mt-2 text-xl font-normal text-slate-900">
            {formatAccounting(stats.totalPipeline, 'GH₵')}
          </div>
          <p className="text-helper text-slate-400 mt-1 font-normal">Active gross premium volume</p>
        </div>

        <div className="bg-white p-5 rounded-2xl border border-slate-200/70 shadow-2xs relative overflow-hidden">
          <div className="absolute top-0 left-0 right-0 h-1 bg-apple-teal" />
          <span className="text-helper font-normal text-slate-500 flex items-center gap-1.5">
            <TrendingUp className="w-3.5 h-3.5 text-apple-teal" /> Weighted Pipeline
          </span>
          <div className="mt-2 text-xl font-normal text-slate-900">
            {formatAccounting(Math.round(stats.weightedPipeline), 'GH₵')}
          </div>
          <p className="text-helper text-slate-400 mt-1 font-normal">Adjusted by closing probability</p>
        </div>

        <div className="bg-white p-5 rounded-2xl border border-slate-200/70 shadow-2xs relative overflow-hidden">
          <div className="absolute top-0 left-0 right-0 h-1 bg-amber-500" />
          <span className="text-helper font-normal text-slate-500 flex items-center gap-1.5">
            <UserCheck className="w-3.5 h-3.5 text-amber-500" /> Active Prospects
          </span>
          <div className="mt-2 text-xl font-normal text-slate-900">
            {stats.activeCount} Leads
          </div>
          <p className="text-helper text-slate-400 mt-1 font-normal">In pipeline stages</p>
        </div>

        <div className="bg-white p-5 rounded-2xl border border-slate-200/70 shadow-2xs relative overflow-hidden">
          <div className="absolute top-0 left-0 right-0 h-1 bg-emerald-500" />
          <span className="text-helper font-normal text-slate-500 flex items-center gap-1.5">
            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500" /> Closed Won Deals
          </span>
          <div className="mt-2 text-xl font-normal text-slate-900">
            {stats.closedWonCount} Deals
          </div>
          <p className="text-helper text-slate-400 mt-1 font-normal">Successfully converted</p>
        </div>
      </div>

      {/* Filter and Search Bar */}
      <div className="bg-white p-4 rounded-2xl border border-slate-200/70 shadow-2xs flex flex-col gap-4">
        <div className="flex flex-col sm:flex-row items-center justify-between gap-3">
          <SearchFilterCard value={searchTerm} onChange={setSearchTerm} placeholder="Search company, contact, lead source, or line..." variant="bare" className="w-full max-w-md flex-1" />

          <div className="flex flex-wrap items-center gap-2.5 w-full sm:w-auto">
            <div className="w-40">
              <Combobox
                options={[
                  { value: 'all', label: 'All Stages' },
                  ...STAGES.map((s) => ({ value: s, label: s }))
                ]}
                value={selectedStageFilter}
                onChange={(val) => setSelectedStageFilter(val)}
                className="!h-[40px]"
              />
            </div>

            <div className="w-44">
              <Combobox
                options={[
                  { value: 'all', label: 'All Officers' },
                  ...users.map((u) => ({ value: u.name, label: u.name }))
                ]}
                value={selectedOfficerFilter}
                onChange={(val) => setSelectedOfficerFilter(val)}
                className="!h-[40px]"
              />
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3 pt-3 border-t border-slate-100">
          <div className="flex items-center gap-2">
            <Calendar className="w-3.5 h-3.5 text-slate-400" />
            <span className="text-micro font-bold text-slate-400 uppercase tracking-wider">Activity Filter:</span>
          </div>
          <div className="flex items-center gap-2">
            <input
              type="date"
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
              className="bg-slate-50 border border-slate-200 rounded-lg px-3 py-1.5 text-helper focus:outline-none focus:border-slate-400 transition-all"
            />
            <span className="text-slate-300 text-xs">to</span>
            <input
              type="date"
              value={endDate}
              onChange={(e) => setEndDate(e.target.value)}
              className="bg-slate-50 border border-slate-200 rounded-lg px-3 py-1.5 text-helper focus:outline-none focus:border-slate-400 transition-all"
            />
            {(startDate || endDate) && (
              <button
                onClick={() => { setStartDate(''); setEndDate(''); }}
                className="text-micro text-teal-700 hover:text-teal-700 font-medium ml-1 cursor-pointer"
              >
                Clear Dates
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Main Content Area: Kanban vs List View */}
      {viewMode === 'kanban' ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-4 items-start">
          {STAGES.map((stage) => {
            const stageProspects = filteredProspects.filter((p) => p.stage === stage);
            const stageTotal = stageProspects.reduce((sum, p) => sum + (p.estimatedPremium || 0), 0);

            const stageAccentColors: Record<ProspectStage, string> = {
              'Prospecting': 'bg-blue-500',
              'Qualification': 'bg-indigo-500',
              'Proposal': 'bg-amber-500',
              'Negotiation': 'bg-purple-500',
              'Closed Won': 'bg-emerald-500',
              'Closed Lost': 'bg-slate-400',
            };

            const stageDotColors: Record<ProspectStage, string> = {
              'Prospecting': 'bg-blue-500',
              'Qualification': 'bg-indigo-500',
              'Proposal': 'bg-amber-500',
              'Negotiation': 'bg-purple-500',
              'Closed Won': 'bg-emerald-500',
              'Closed Lost': 'bg-slate-400',
            };

            return (
              <div key={stage} className="rounded-2xl border border-slate-200/70 bg-slate-50/50 shadow-2xs flex flex-col overflow-hidden relative">
                <div className={`absolute top-0 left-0 right-0 h-1 ${stageAccentColors[stage]}`} />
                {/* Column Header */}
                <div className="p-3 bg-white border-b border-slate-200/70 flex items-center justify-between pt-3.5">
                  <div className="flex items-center gap-2">
                    <span className={`w-2 h-2 rounded-full ${stageDotColors[stage]}`} />
                    <div>
                      <h3 className="font-normal text-xs text-slate-800 tracking-wide">{stage}</h3>
                      <span className="text-micro text-slate-400 font-normal">{stageProspects.length} leads</span>
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <span className="text-helper font-mono text-slate-700 bg-slate-100 px-2 py-0.5 rounded-lg border border-slate-200/60">
                      {formatAccounting(stageTotal, 'GH₵')}
                    </span>
                    {stageProspects.length > 0 && (
                      <button
                        onClick={() => setComparingStage(stage)}
                        className="p-1 rounded-md text-slate-400 hover:text-slate-800 hover:bg-slate-100 transition-colors cursor-pointer"
                        title="Compare businesses in this stage"
                      >
                        <ArrowRightLeft className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>

                {/* Prospects Cards in Stage */}
                <div className="p-2.5 space-y-2.5 min-h-[350px] max-h-[600px] overflow-y-auto">
                  {stageProspects.length === 0 ? (
                    <div className="py-12 text-center text-slate-400 text-helper font-normal">
                      No leads
                    </div>
                  ) : (
                    stageProspects.map((pros) => {
                      const currentStageIndex = STAGES.indexOf(pros.stage);
                      return (
                        <div
                          key={pros.id}
                          className="p-3.5 rounded-xl bg-white border border-slate-200 shadow-sm hover:shadow-md transition-all space-y-3 relative group"
                        >
                          <div className="flex items-start justify-between gap-2">
                            <div className="flex-1 min-w-0">
                              <div className="flex items-center justify-between mb-1">
                                <h4 className="font-semibold text-xs text-slate-900 truncate pr-8" title={pros.companyName}>
                                  {pros.companyName}
                                </h4>
                                <div className="absolute top-3 right-3 flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-all">
                                  <button
                                    onClick={() => handleOpenModal(pros)}
                                    className="p-1 rounded-md text-slate-400 hover:text-teal-700 hover:bg-teal-50 transition-colors cursor-pointer"
                                    title="Edit Lead"
                                  >
                                    <Edit2 className="w-3 h-3" />
                                  </button>
                                  <button
                                    onClick={() => onDeleteProspect(pros.id)}
                                    className="p-1 rounded-md text-slate-400 hover:text-teal-700 hover:bg-teal-50 transition-colors cursor-pointer"
                                    title="Delete Lead"
                                  >
                                    <Trash2 className="w-3 h-3" />
                                  </button>
                                </div>
                              </div>
                              
                              <div className="flex items-center justify-between text-micro text-slate-500 mb-2">
                                <span className="font-normal">{pros.contactName}</span>
                                <span className="font-mono font-medium text-slate-900">
                                  {formatAccounting(pros.estimatedPremium, 'GH₵')}
                                </span>
                              </div>

                              <div className="flex items-center gap-1.5 mt-1">
                                <div className="flex-1 h-1.5 bg-slate-100 rounded-full overflow-hidden">
                                  <div 
                                    className="h-full bg-apple-blue transition-all" 
                                    style={{ width: `${pros.probability}%` }}
                                  />
                                </div>
                                <span className="text-micro text-slate-500 font-bold whitespace-nowrap">
                                  {pros.probability}%
                                </span>
                              </div>
                            </div>
                          </div>

                          {/* Stage Transition Control */}
                          <div className="pt-3 border-t border-slate-100 flex items-center justify-between gap-2">
                            <button
                              disabled={currentStageIndex === 0}
                              onClick={() => handleStageChange(pros.id, STAGES[currentStageIndex - 1])}
                              className="p-1.5 rounded-lg text-slate-400 hover:text-slate-900 hover:bg-slate-100 disabled:opacity-20 disabled:hover:bg-transparent transition-all cursor-pointer"
                              title="Move to previous stage"
                            >
                              <ChevronLeft className="w-3.5 h-3.5" />
                            </button>
                            
                            <div className="flex-1 text-center min-w-0">
                              <span className="text-micro font-bold text-slate-400 uppercase tracking-widest block leading-none mb-1">Stage</span>
                              <span className="text-micro font-semibold text-slate-600 truncate block leading-none">
                                {pros.stage}
                              </span>
                            </div>

                            <button
                              disabled={currentStageIndex === STAGES.length - 1}
                              onClick={() => handleStageChange(pros.id, STAGES[currentStageIndex + 1])}
                              className="p-1.5 rounded-lg text-slate-400 hover:text-slate-900 hover:bg-slate-100 disabled:opacity-20 disabled:hover:bg-transparent transition-all cursor-pointer"
                              title="Move to next stage"
                            >
                              <ChevronRight className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        /* List View */
        <div className="bg-white rounded-2xl border border-slate-200/70 shadow-2xs overflow-hidden flex flex-col">
          <div className="p-4 border-b border-slate-100 bg-slate-50/50 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h3 className="font-normal text-slate-900 text-sm">Prospect Directory & Leads List</h3>
              <p className="text-xs text-slate-400 font-normal">
                Showing {startItem} - {endItem} of {filteredProspects.length} prospect{filteredProspects.length !== 1 ? 's' : ''} in tabular layout
              </p>
            </div>
          </div>

          <div className="overflow-x-auto">
            <Table className="w-full text-left border-collapse">
              <TableHead>
                <TableRow className="border-b border-slate-100 bg-slate-50/70 text-micro font-normal text-slate-400 uppercase tracking-wider">
                  <TableHeader className="py-3 px-6">Company / Prospect</TableHeader>
                  <TableHeader className="py-3 px-6">Contact & Phone</TableHeader>
                  <TableHeader className="py-3 px-6">Pipeline Stage</TableHeader>
                  <TableHeader className="py-3 px-6">Line of Business</TableHeader>
                  <TableHeader className="py-3 px-6 text-right">Est. Premium</TableHeader>
                  <TableHeader className="py-3 px-6 text-center">Probability</TableHeader>
                  <TableHeader className="py-3 px-6">Officer</TableHeader>
                  <TableHeader className="py-3 px-6">Exp. Close</TableHeader>
                  <TableHeader className="py-3 px-6 text-right pr-6">Actions</TableHeader>
                </TableRow>
              </TableHead>
              <TableBody className="divide-y divide-slate-100 text-xs font-normal text-slate-700">
                {filteredProspects.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={9} className="py-12 text-center text-xs text-slate-400 font-normal">
                      No prospect leads match your search or filter criteria.
                    </TableCell>
                  </TableRow>
                ) : (
                  paginatedProspects.map((pros) => {
                    const stageBadgeColors: Record<ProspectStage, string> = {
                      'Prospecting': 'bg-blue-50 text-blue-700 border-blue-200',
                      'Qualification': 'bg-indigo-50 text-indigo-700 border-indigo-200',
                      'Proposal': 'bg-amber-50 text-amber-700 border-amber-200',
                      'Negotiation': 'bg-purple-50 text-purple-700 border-purple-200',
                      'Closed Won': 'bg-emerald-50 text-emerald-700 border-emerald-200',
                      'Closed Lost': 'bg-slate-100 text-slate-600 border-slate-200',
                    };

                    return (
                      <TableRow key={pros.id} className="hover:bg-slate-50/60 transition-colors">
                        <TableCell className="py-4 px-6">
                          <div className="font-normal text-slate-900 text-xs">{pros.companyName}</div>
                          <div className="text-micro text-slate-400 font-normal mt-0.5 flex items-center gap-1.5">
                            <span className="px-1.5 py-0.5 bg-slate-100 text-slate-600 rounded text-micro font-mono">
                              {pros.clientType}
                            </span>
                            {pros.industry && <span>• {pros.industry}</span>}
                          </div>
                        </TableCell>
                        <TableCell className="py-4 px-6">
                          <div className="text-xs text-slate-800 font-normal">{pros.contactName}</div>
                          <div className="text-micro text-slate-400 mt-0.5 flex items-center gap-2">
                            {pros.phone && <span>{pros.phone}</span>}
                            {pros.email && <span className="truncate max-w-[140px]">{pros.email}</span>}
                          </div>
                        </TableCell>
                        <TableCell className="py-4 px-6">
                          <select
                            value={pros.stage}
                            onChange={(e) => handleStageChange(pros.id, e.target.value as ProspectStage)}
                            className={`text-helper font-normal rounded-lg px-2.5 py-1 border focus:outline-none cursor-pointer ${stageBadgeColors[pros.stage] || 'bg-slate-100 text-slate-700'}`}
                          >
                            {STAGES.map((s) => (
                              <option key={s} value={s} className="bg-white text-slate-900">
                                {s}
                              </option>
                            ))}
                          </select>
                        </TableCell>
                        <TableCell className="py-4 px-6 text-slate-600 text-xs">
                          {pros.lineOfBusiness}
                        </TableCell>
                        <TableCell className="py-4 px-6 text-right font-mono font-normal text-slate-900">
                          {formatAccounting(pros.estimatedPremium, 'GH₵')}
                        </TableCell>
                        <TableCell className="py-4 px-6 text-center">
                          <div className="flex items-center justify-center gap-1.5">
                            <div className="w-16 h-1.5 bg-slate-100 rounded-full overflow-hidden">
                              <div
                                className="h-full bg-apple-blue transition-all"
                                style={{ width: `${pros.probability}%` }}
                              />
                            </div>
                            <span className="text-micro text-slate-600 font-mono">{pros.probability}%</span>
                          </div>
                        </TableCell>
                        <TableCell className="py-4 px-6 text-slate-600 text-xs truncate max-w-[120px]">
                          {pros.assignedOfficer}
                        </TableCell>
                        <TableCell className="py-4 px-6 font-mono text-helper text-slate-500">
                          {pros.expectedCloseDate || '—'}
                        </TableCell>
                        <TableCell className="py-4 px-6 text-right pr-6 space-x-1 whitespace-nowrap">
                          {onConvertToClient && pros.stage === 'Closed Won' && (
                            <button
                              type="button"
                              onClick={() => onConvertToClient(pros)}
                              className="px-2.5 py-1 bg-teal-50 text-teal-700 hover:bg-teal-100 rounded-lg text-xs font-normal border border-teal-300 transition-colors cursor-pointer mr-1"
                              title="Convert to Client"
                            >
                              Convert
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => handleOpenModal(pros)}
                            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-900 hover:bg-slate-100 transition-colors cursor-pointer"
                            title="Edit Prospect"
                          >
                            <Edit2 className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => onDeleteProspect(pros.id)}
                            className="p-1.5 rounded-lg text-slate-400 hover:text-teal-700 hover:bg-teal-50 transition-colors cursor-pointer"
                            title="Delete Prospect"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </TableCell>
                      </TableRow>
                    );
                  })
                )}
              </TableBody>
            </Table>
          </div>

          {/* Pagination Controls */}
          {filteredProspects.length > 0 && (
            <div className="p-4 border-t border-slate-100 bg-slate-50/30 flex flex-col sm:flex-row items-center justify-between gap-4">
              <div className="flex flex-wrap items-center gap-3 text-xs text-slate-600">
                <span>
                  Showing <strong className="text-slate-900 font-semibold">{startItem} - {endItem}</strong> of{' '}
                  <strong className="text-slate-900 font-semibold">{filteredProspects.length}</strong> prospects
                </span>
                <div className="flex items-center gap-1.5 ml-1">
                  <span className="text-slate-400">Rows per page:</span>
                  <select
                    value={itemsPerPage}
                    onChange={(e) => {
                      setItemsPerPage(Number(e.target.value));
                      setCurrentPage(1);
                    }}
                    className="bg-white border border-slate-200 text-slate-900 rounded-lg px-2 py-1 text-xs font-medium focus:outline-none focus:border-apple-blue cursor-pointer"
                  >
                    <option value={10}>10</option>
                    <option value={15}>15</option>
                    <option value={25}>25</option>
                    <option value={50}>50</option>
                    <option value={100}>100</option>
                  </select>
                </div>
              </div>

              <div className="flex items-center gap-1.5 flex-wrap justify-center">
                <button
                  disabled={currentPage === 1}
                  onClick={() => setCurrentPage(1)}
                  className="p-2 rounded-xl border border-slate-200 disabled:opacity-30 disabled:cursor-not-allowed hover:bg-slate-100 text-slate-700 transition-colors font-medium flex items-center justify-center cursor-pointer"
                  title="First Page"
                >
                  <ChevronsLeft className="w-4 h-4" />
                </button>

                <button
                  disabled={currentPage === 1}
                  onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                  className="px-3 py-2 rounded-xl border border-slate-200 disabled:opacity-30 disabled:cursor-not-allowed hover:bg-slate-100 text-slate-700 transition-colors font-medium flex items-center gap-1 text-xs cursor-pointer"
                  title="Previous Page"
                >
                  <ChevronLeft className="w-4 h-4" />
                  <span className="hidden sm:inline">Previous</span>
                </button>

                {/* Numbered Page Buttons */}
                <div className="flex items-center gap-1">
                  {getPageNumbers().map((page, idx) =>
                    typeof page === 'number' ? (
                      <button
                        key={idx}
                        onClick={() => setCurrentPage(page)}
                        className={`w-8 h-8 rounded-xl text-xs font-medium transition-all cursor-pointer ${
                          currentPage === page
                            ? 'bg-teal-700 text-white shadow-md shadow-teal-900/20'
                            : 'hover:bg-slate-100 text-slate-700 border border-slate-200'
                        }`}
                      >
                        {page}
                      </button>
                    ) : (
                      <span key={idx} className="px-1.5 text-slate-400 text-xs font-medium select-none">
                        ...
                      </span>
                    )
                  )}
                </div>

                <button
                  disabled={currentPage === totalPages}
                  onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                  className="px-3 py-2 rounded-xl border border-slate-200 disabled:opacity-30 disabled:cursor-not-allowed hover:bg-slate-100 text-slate-700 transition-colors font-medium flex items-center gap-1 text-xs cursor-pointer"
                  title="Next Page"
                >
                  <span className="hidden sm:inline">Next</span>
                  <ChevronRight className="w-4 h-4" />
                </button>

                <button
                  disabled={currentPage === totalPages}
                  onClick={() => setCurrentPage(totalPages)}
                  className="p-2 rounded-xl border border-slate-200 disabled:opacity-30 disabled:cursor-not-allowed hover:bg-slate-100 text-slate-700 transition-colors font-medium flex items-center justify-center cursor-pointer"
                  title="Last Page"
                >
                  <ChevronsRight className="w-4 h-4" />
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Add / Edit Prospect Modal */}
      {<AnimatePresence>{isModalOpen && (
        <motion.div initial={{ opacity: 0, y: 14, scale: 0.99 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: 14, scale: 0.99 }} transition={{ duration: 0.4, ease: [0.22, 1, 0.36, 1] }} className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-xs flex items-center justify-center p-4 sm:p-6 animate-in fade-in duration-200">
          <div className="bg-white rounded-2xl w-full max-w-4xl p-6 sm:p-8 space-y-6 shadow-xl border border-slate-200 animate-in zoom-in-95 duration-200 relative overflow-hidden max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between border-b border-slate-200 pb-4">
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-xl bg-slate-100 text-slate-700 flex items-center justify-center">
                  <Target className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="font-normal text-base text-slate-900">
                    {editingProspect ? 'Edit Prospect Lead' : 'Add New Sales Prospect'}
                  </h3>
                  <p className="text-xs text-slate-500 mt-0.5">Commercial pipeline registration</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setIsModalOpen(false)}
                className="w-8 h-8 rounded-full bg-slate-100 hover:bg-slate-200 flex items-center justify-center transition-all text-slate-500 hover:text-slate-900 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSave} className="space-y-5 text-xs text-left">
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
                <div className="space-y-1.5">
                  <label className="block text-xs font-normal text-slate-600">Company Name *</label>
                  <div className="relative">
                    <Building2 className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      required
                      placeholder="e.g. Volta Logistics"
                      value={form.companyName || ''}
                      onChange={(e) => setForm({ ...form, companyName: e.target.value })}
                      className="w-full bg-slate-50 border border-slate-200 rounded-xl pl-10 pr-3 py-2.5 text-xs text-slate-900 font-normal focus:outline-none focus:border-slate-400 focus:bg-white transition-all"
                    />
                  </div>
                </div>

                <div className="space-y-1.5">
                  <label className="block text-xs font-normal text-slate-600">Contact Person *</label>
                  <div className="relative">
                    <UserPlus className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      required
                      placeholder="e.g. Kofi Mensah"
                      value={form.contactName || ''}
                      onChange={(e) => setForm({ ...form, contactName: e.target.value })}
                      className="w-full bg-slate-50 border border-slate-200 rounded-xl pl-10 pr-3 py-2.5 text-xs text-slate-900 font-normal focus:outline-none focus:border-slate-400 focus:bg-white transition-all"
                    />
                  </div>
                </div>

                <div className="space-y-1.5">
                  <label className="block text-xs font-normal text-slate-600">Email Address</label>
                  <div className="relative">
                    <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input
                      type="email"
                      placeholder="contact@company.com"
                      value={form.email || ''}
                      onChange={(e) => setForm({ ...form, email: e.target.value })}
                      className="w-full bg-slate-50 border border-slate-200 rounded-xl pl-10 pr-3 py-2.5 text-xs text-slate-900 font-normal focus:outline-none focus:border-slate-400 focus:bg-white transition-all"
                    />
                  </div>
                </div>

                <div className="space-y-1.5">
                  <label className="block text-xs font-normal text-slate-600">Phone Number</label>
                  <div className="relative">
                    <Phone className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      placeholder="+233 ..."
                      value={form.phone || ''}
                      onChange={(e) => setForm({ ...form, phone: e.target.value })}
                      className="w-full bg-slate-50 border border-slate-200 rounded-xl pl-10 pr-3 py-2.5 text-xs text-slate-900 font-normal focus:outline-none focus:border-slate-400 focus:bg-white transition-all font-mono"
                    />
                  </div>
                </div>

                <div className="space-y-1.5">
                  <Combobox
                    label="Client Type *"
                    options={[
                      { value: 'Corporate', label: 'Corporate' },
                      { value: 'Individual', label: 'Individual' }
                    ]}
                    value={form.clientType || ''}
                    onChange={(val) => {
                      setForm({ ...form, clientType: val as 'Corporate' | 'Individual' });
                      if (formErrors.clientType) {
                        setFormErrors(prev => {
                          const copy = { ...prev };
                          delete copy.clientType;
                          return copy;
                        });
                      }
                    }}
                    placeholder="Select client type..."
                    error={formErrors.clientType}
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="block text-xs font-normal text-slate-600">Industry</label>
                  <input
                    type="text"
                    placeholder="e.g. Shipping & Logistics"
                    value={form.industry || ''}
                    onChange={(e) => setForm({ ...form, industry: e.target.value })}
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2.5 text-xs text-slate-900 font-normal focus:outline-none focus:border-slate-400 focus:bg-white transition-all"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="block text-xs font-normal text-slate-600">EIN / Reg No.</label>
                  <input
                    type="text"
                    placeholder="GH-000000"
                    value={form.ein || ''}
                    onChange={(e) => setForm({ ...form, ein: e.target.value })}
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2.5 text-xs text-slate-900 font-mono font-normal focus:outline-none focus:border-slate-400 focus:bg-white transition-all"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="block text-xs font-normal text-slate-600">Physical Address</label>
                  <input
                    type="text"
                    placeholder="Street address, city"
                    value={form.address || ''}
                    onChange={(e) => setForm({ ...form, address: e.target.value })}
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2.5 text-xs text-slate-900 font-normal focus:outline-none focus:border-slate-400 focus:bg-white transition-all"
                  />
                </div>

                <div className="space-y-1.5">
                  <Combobox
                    label="Risk Profile *"
                    options={[
                      { value: 'Low Risk', label: 'Low Risk' },
                      { value: 'Medium Risk', label: 'Medium Risk' },
                      { value: 'High Risk', label: 'High Risk' }
                    ]}
                    value={form.riskProfile || ''}
                    onChange={(val) => {
                      setForm({ ...form, riskProfile: val as RiskLevel });
                      if (formErrors.riskProfile) {
                        setFormErrors(prev => {
                          const copy = { ...prev };
                          delete copy.riskProfile;
                          return copy;
                        });
                      }
                    }}
                    placeholder="Select risk profile..."
                    error={formErrors.riskProfile}
                  />
                </div>

                <div className="space-y-1.5">
                  <Combobox
                    label="Lead Source *"
                    options={[
                      { value: 'Website', label: 'Website' },
                      { value: 'Referral', label: 'Referral' },
                      { value: 'Event', label: 'Event' },
                      { value: 'Direct', label: 'Direct' },
                      { value: 'Advertisement', label: 'Advertisement' }
                    ]}
                    value={form.leadSource || ''}
                    onChange={(val) => {
                      setForm({ ...form, leadSource: val });
                      if (formErrors.leadSource) {
                        setFormErrors(prev => {
                          const copy = { ...prev };
                          delete copy.leadSource;
                          return copy;
                        });
                      }
                    }}
                    placeholder="Select lead source..."
                    error={formErrors.leadSource}
                  />
                </div>

                <div className="space-y-1.5">
                  <Combobox
                    label="Line of Business *"
                    options={[
                      ...riskTypes.map((rt) => ({ value: rt.name, label: rt.name })),
                      { value: 'General Commercial', label: 'General Commercial' },
                      { value: 'Cyber Liability', label: 'Cyber Liability' }
                    ]}
                    value={form.lineOfBusiness || ''}
                    onChange={(val) => {
                      setForm({ ...form, lineOfBusiness: val });
                      if (formErrors.lineOfBusiness) {
                        setFormErrors(prev => {
                          const copy = { ...prev };
                          delete copy.lineOfBusiness;
                          return copy;
                        });
                      }
                    }}
                    placeholder="Select line of business..."
                    error={formErrors.lineOfBusiness}
                  />
                </div>

                <div className="space-y-1.5">
                  <Combobox
                    label="Stage *"
                    options={STAGES.map((s) => ({ value: s, label: s }))}
                    value={form.stage || ''}
                    onChange={(val) => {
                      setForm({ ...form, stage: val as ProspectStage });
                      if (formErrors.stage) {
                        setFormErrors(prev => {
                          const copy = { ...prev };
                          delete copy.stage;
                          return copy;
                        });
                      }
                    }}
                    placeholder="Select pipeline stage..."
                    error={formErrors.stage}
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="block text-xs font-normal text-slate-600">Est. Premium (GH₵)</label>
                  <div className="relative">
                    <DollarSign className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input
                      type="number"
                      step="any"
                      value={estPremiumInput}
                      onChange={(e) => {
                        const val = e.target.value;
                        setEstPremiumInput(val);
                        setForm({ ...form, estimatedPremium: val === '' ? 0 : parseFloat(val) || 0 });
                      }}
                      onBlur={() => {
                        setEstPremiumInput(form.estimatedPremium ? String(form.estimatedPremium) : '');
                      }}
                      className="w-full bg-slate-50 border border-slate-200 rounded-xl pl-10 pr-3 py-2.5 text-xs text-slate-900 font-mono font-normal focus:outline-none focus:border-slate-400 focus:bg-white transition-all"
                    />
                  </div>
                </div>

                <div className="space-y-1.5">
                  <label className="block text-xs font-normal text-slate-600">Win Probability (%) (0-100)</label>
                  <input
                    type="text"
                    value={form.probability ?? 50}
                    onChange={(e) => {
                      const val = e.target.value.replace(/[^0-9]/g, '');
                      if (val === '') {
                        setForm({ ...form, probability: 0 });
                      } else {
                        const num = parseInt(val, 10);
                        if (num <= 100) {
                          setForm({ ...form, probability: num });
                        }
                      }
                    }}
                    placeholder="e.g. 75"
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2.5 text-xs text-slate-900 font-mono font-normal focus:outline-none focus:border-slate-400 focus:bg-white transition-all"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="block text-xs font-normal text-slate-600">Expected Close</label>
                  <input
                    type="date"
                    value={form.expectedCloseDate || ''}
                    onChange={(e) => setForm({ ...form, expectedCloseDate: e.target.value })}
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2.5 text-xs text-slate-900 font-mono font-normal focus:outline-none focus:border-slate-400 focus:bg-white transition-all"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="block text-xs font-normal text-slate-600">Date *</label>
                  <input
                    type="date"
                    required
                    value={form.date || ''}
                    onChange={(e) => setForm({ ...form, date: e.target.value })}
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2.5 text-xs text-slate-900 font-mono font-normal focus:outline-none focus:border-slate-400 focus:bg-white transition-all"
                  />
                </div>

                <div className="space-y-1.5">
                  <Combobox
                    label="Preferred Channel *"
                    options={[
                      { value: 'Email', label: 'Email' },
                      { value: 'Phone', label: 'Phone' },
                      { value: 'Both', label: 'Both' }
                    ]}
                    value={form.preferredChannel || ''}
                    onChange={(val) => {
                      setForm({ ...form, preferredChannel: val as CommunicationChannel });
                      if (formErrors.preferredChannel) {
                        setFormErrors(prev => {
                          const copy = { ...prev };
                          delete copy.preferredChannel;
                          return copy;
                        });
                      }
                    }}
                    placeholder="Select preferred channel..."
                    error={formErrors.preferredChannel}
                  />
                </div>

                <div className="space-y-1.5">
                  <Combobox
                    label="Assigned Officer *"
                    options={users.map((u) => ({ value: u.name, label: u.name }))}
                    value={form.assignedOfficer || ''}
                    onChange={(val) => {
                      setForm({ ...form, assignedOfficer: val });
                      if (formErrors.assignedOfficer) {
                        setFormErrors(prev => {
                          const copy = { ...prev };
                          delete copy.assignedOfficer;
                          return copy;
                        });
                      }
                    }}
                    placeholder="Select assigned officer..."
                    error={formErrors.assignedOfficer}
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs font-normal text-slate-600">Pipeline Notes</label>
                <textarea
                  rows={3}
                  placeholder="Record discussions, underwriting terms, or follow-up tasks..."
                  value={form.notes || ''}
                  onChange={(e) => setForm({ ...form, notes: e.target.value })}
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2.5 text-xs text-slate-900 font-normal focus:outline-none focus:border-slate-400 focus:bg-white transition-all resize-y"
                />
              </div>

              <div className="pt-4 border-t border-slate-200 flex items-center justify-end gap-3 bg-slate-50/80 -mx-6 sm:-mx-8 -mb-6 sm:-mb-8 p-4 sm:p-6 mt-4">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="px-5 py-2.5 text-xs font-normal text-slate-600 hover:text-slate-900 transition-colors rounded-xl cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2.5 bg-slate-900 hover:bg-slate-800 text-white text-xs font-normal rounded-xl transition-all cursor-pointer flex items-center gap-2"
                >
                  <Plus className="w-3.5 h-3.5" /> {editingProspect ? 'Save Changes' : 'Add Lead to Pipeline'}
                </button>
              </div>
            </form>
          </div>
        </motion.div>
      )}</AnimatePresence>}

      {/* Compare Stage Modal */}
      {<AnimatePresence>{comparingStage && (
        <motion.div initial={{ opacity: 0, y: 14, scale: 0.99 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: 14, scale: 0.99 }} transition={{ duration: 0.4, ease: [0.22, 1, 0.36, 1] }} className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-xs flex items-center justify-center p-4 sm:p-6 animate-in fade-in duration-200">
          <div className="bg-white rounded-2xl w-full max-w-6xl p-6 sm:p-8 space-y-6 shadow-xl border border-slate-200 animate-in zoom-in-95 duration-200 relative overflow-hidden max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between border-b border-slate-200 pb-4">
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-xl bg-slate-100 text-slate-700 flex items-center justify-center">
                  <ArrowRightLeft className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="font-normal text-base text-slate-900">
                    Stage Comparison: {comparingStage}
                  </h3>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Side-by-side business differences and metrics for leads in this stage
                  </p>
                </div>
              </div>
              <button
                onClick={() => setComparingStage(null)}
                className="w-8 h-8 rounded-full bg-slate-100 hover:bg-slate-200 flex items-center justify-center transition-all text-slate-500 hover:text-slate-900 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {filteredProspects.filter((p) => p.stage === comparingStage).length === 0 ? (
              <div className="py-16 text-center text-slate-400 text-xs">
                No businesses found in {comparingStage} stage matching current filters.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <div className="inline-flex gap-4 pb-4 min-w-full">
                  {filteredProspects.filter((p) => p.stage === comparingStage).map((pros) => (
                    <div key={pros.id} className="w-80 bg-slate-50/70 border border-slate-200 rounded-xl p-5 space-y-4 shrink-0 flex flex-col justify-between">
                      <div className="space-y-3">
                        <div className="flex items-start justify-between">
                          <span className="text-micro text-slate-600 bg-white px-2 py-0.5 rounded border border-slate-200">{pros.lineOfBusiness}</span>
                          <span className="text-micro font-mono text-slate-500">{pros.clientType}</span>
                        </div>
                        <div>
                          <h4 className="font-normal text-sm text-slate-900">{pros.companyName}</h4>
                          <p className="text-xs text-slate-500 flex items-center gap-1 mt-1">
                            <Building2 className="w-3 h-3 text-slate-400" /> {pros.contactName}
                          </p>
                        </div>

                        <div className="space-y-2 pt-3 border-t border-slate-200/80 text-xs">
                          <div className="flex justify-between">
                            <span className="text-slate-500">Est. Premium</span>
                            <span className="font-mono text-slate-900">{formatAccounting(pros.estimatedPremium, 'GH₵')}</span>
                          </div>
                          <div className="flex justify-between">
                            <span className="text-slate-500">Win Probability</span>
                            <span className="font-mono text-slate-900">{pros.probability}%</span>
                          </div>
                          <div className="flex justify-between">
                            <span className="text-slate-500">Weighted Value</span>
                            <span className="font-mono text-slate-900">{formatAccounting(Math.round((pros.estimatedPremium * pros.probability) / 100), 'GH₵')}</span>
                          </div>
                          <div className="flex justify-between">
                            <span className="text-slate-500">Risk Profile</span>
                            <span className="text-slate-900">{pros.riskProfile}</span>
                          </div>
                          <div className="flex justify-between">
                            <span className="text-slate-500">Lead Source</span>
                            <span className="text-slate-900">{pros.leadSource}</span>
                          </div>
                          <div className="flex justify-between">
                            <span className="text-slate-500">Expected Close</span>
                            <span className="font-mono text-slate-900">{pros.expectedCloseDate || 'Not set'}</span>
                          </div>
                          <div className="flex justify-between">
                            <span className="text-slate-500">Officer</span>
                            <span className="text-slate-900 truncate max-w-[140px]">{pros.assignedOfficer}</span>
                          </div>
                        </div>

                        {pros.notes && (
                          <div className="pt-3 border-t border-slate-200/80 text-helper text-slate-600 italic">
                            "{pros.notes}"
                          </div>
                        )}
                      </div>

                      <div className="pt-3 border-t border-slate-200 flex justify-between items-center">
                        <span className="text-micro text-slate-400 font-mono">{pros.email || 'No email'}</span>
                        <button
                          onClick={() => {
                            setComparingStage(null);
                            handleOpenModal(pros);
                          }}
                          className="text-xs text-slate-700 hover:text-slate-900 underline cursor-pointer"
                        >
                          Edit Details
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            <div className="pt-3 border-t border-slate-200 flex justify-end">
              <button
                onClick={() => setComparingStage(null)}
                className="px-4 py-2 bg-slate-900 text-white text-xs rounded-xl hover:bg-slate-800 transition-colors cursor-pointer"
              >
                Close Comparison
              </button>
            </div>
          </div>
        </motion.div>
      )}</AnimatePresence>}
    </div>
  );
};
