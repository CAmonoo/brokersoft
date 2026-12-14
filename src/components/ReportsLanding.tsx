import React from 'react';
import {
  BarChart3,
  CalendarDays,
  ChartNoAxesCombined,
  ClipboardList,
  UsersRound,
  type LucideIcon,
} from 'lucide-react';

interface ReportsLandingProps {
  onSelectReport: (tab: string) => void;
}

const reports: {
  title: string;
  description: string;
  tab: string;
  icon: LucideIcon;
  color: string;
}[] = [
  {
    title: 'Production Report',
    description: 'Review premium, commission, and policy production.',
    tab: 'reports-production',
    icon: ChartNoAxesCombined,
    color: 'bg-blue-50 text-blue-700 ring-blue-100',
  },
  {
    title: 'Expiring Policies',
    description: 'Track upcoming renewals and policies nearing expiry.',
    tab: 'reports-expiring',
    icon: CalendarDays,
    color: 'bg-amber-50 text-amber-700 ring-amber-100',
  },
  {
    title: 'Relationship Officer',
    description: 'Explore policy performance by relationship officer.',
    tab: 'reports-officer',
    icon: UsersRound,
    color: 'bg-violet-50 text-violet-700 ring-violet-100',
  },
  {
    title: 'Claims Report',
    description: 'Review claims activity and related policy details.',
    tab: 'reports-claims',
    icon: ClipboardList,
    color: 'bg-emerald-50 text-emerald-700 ring-emerald-100',
  },
  {
    title: 'Brokerage Report',
    description: 'Analyze brokerage earnings and commission status.',
    tab: 'reports-brokerage',
    icon: BarChart3,
    color: 'bg-rose-50 text-rose-700 ring-rose-100',
  },
];

export const ReportsLanding: React.FC<ReportsLandingProps> = ({ onSelectReport }) => (
  <section className="space-y-6">
    <header>
      <h2 className="mt-1 text-3xl font-semibold tracking-tight text-slate-900">Reports</h2>
      <p>Manage your reports and track their status.</p>
    </header>

    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
      {reports.map(({ title, description, tab, icon: Icon, color }) => (
        <button
          key={tab}
          type="button"
          onClick={() => onSelectReport(tab)}
          className="group flex min-h-48 flex-col items-start rounded-2xl border border-slate-200/80 bg-white p-5 text-left shadow-sm transition hover:-translate-y-0.5 hover:border-slate-300 hover:shadow-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-700 focus-visible:ring-offset-2"
        >
          <span className={`flex h-12 w-12 items-center justify-center rounded-xl ring-1 ${color}`}>
            <Icon aria-hidden="true" className="h-6 w-6" />
          </span>
          <span className="mt-5 flex w-full items-center justify-between gap-3 text-base font-semibold text-slate-900">
            {title}
          </span>
          <span className="mt-2 text-sm leading-6 text-slate-500">{description}</span>
        </button>
      ))}
    </div>
  </section>
);
