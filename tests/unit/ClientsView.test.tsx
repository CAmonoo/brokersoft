import React from 'react';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { Claim, Client, Policy } from '../../src/types';
import { ClientsView } from '../../src/components/ClientsView';

const clientA: Client = {
  id: 'client-a',
  name: 'Avery Mensah',
  companyName: 'Avery Mensah',
  clientType: 'Individual',
  industry: 'Consulting',
  ein: 'ID-100',
  email: 'avery@example.test',
  phone: '0240000000',
  address: '1 Market Street',
  location: 'Accra',
  relationshipOfficerId: 'officer-1',
  status: 'Active',
  statusUpdatedAt: '2026-02-01T00:00:00.000Z',
  riskProfile: 'Low Risk',
  preferredChannel: 'Email',
  onboardingStep: 5,
  createdAt: '2025-01-01T00:00:00.000Z',
  primaryContact: 'Avery Mensah',
  annualRevenue: 120000,
  employeeCount: 1,
};

const clientB: Client = {
  ...clientA,
  id: 'client-b',
  name: 'Northstar Ltd',
  companyName: 'Northstar Ltd',
  clientType: 'Corporate',
  ein: 'EIN-200',
  email: 'contact@northstar.test',
  status: 'Pending Review',
  statusUpdatedAt: undefined,
};

const policyA: Policy = {
  id: 'policy-a',
  clientId: clientA.id,
  clientName: clientA.name,
  policyNumber: 'POL-A-001',
  riskType: 'Commercial Property',
  insuranceCompany: 'Chubb',
  effectiveDate: '2026-01-01',
  expirationDate: '2027-01-01',
  annualPremium: 2400,
  coverageLimit: 'GHS 500,000',
  status: 'Active',
  paymentStatus: 'Paid',
  autoRenewal: true,
  documentIds: [],
};

const claimA: Claim = {
  id: 'claim-a',
  clientId: clientA.id,
  clientName: clientA.name,
  policyId: policyA.id,
  policyNumber: policyA.policyNumber,
  riskType: 'Commercial Property',
  claimNumber: 'CLM-A-001',
  title: 'Water damage',
  lossDate: '2026-03-02',
  filedDate: '2026-03-04',
  status: 'Under Review',
  claimedAmount: 1250,
  lossDescription: 'Water damage to the insured office.',
  location: 'Accra',
  claimantContact: 'Avery Mensah',
  adjusterName: 'Jordan Lee',
  notes: '',
  evidenceDocIds: [],
  activityLog: [],
};

const renderClients = (overrides: Partial<React.ComponentProps<typeof ClientsView>> = {}) => render(
  <ClientsView
    clients={[clientA, clientB]}
    policies={[policyA]}
    claims={[claimA]}
    users={[{
      id: 'officer-1',
      name: 'Jordan Lee',
      email: 'jordan@example.test',
      roleId: 'role-1',
      roleName: 'Broker',
      department: 'Brokerage',
      status: 'Active',
      lastActive: 'Today',
    }]}
    onAddClient={vi.fn()}
    onUpdateClient={vi.fn()}
    onNavigateTab={vi.fn()}
    {...overrides}
  />,
);

describe('ClientsView', () => {
  afterEach(cleanup);

  it('renders client contact fields in separate columns and opens overall client details from the row', () => {
    renderClients();
    const table = screen.getByRole('table');
    expect(table.querySelectorAll('thead th')).toHaveLength(7);
    expect(table.querySelectorAll('thead th')[0].textContent).toBe('Client');
    expect(table.querySelectorAll('thead th')[1].textContent).toBe('Type');
    expect(table.querySelectorAll('thead th')[2].textContent).toBe('Email');
    expect(table.querySelectorAll('thead th')[3].textContent).toBe('Phone');
    const firstDataRow = table.querySelector('tbody tr')!;
    expect(firstDataRow.querySelectorAll('td')[1].textContent).toBe('Individual');
    expect(firstDataRow.querySelectorAll('td')[2].textContent).toBe('avery@example.test');
    expect(firstDataRow.querySelectorAll('td')[3].textContent).toBe('0240000000');
    const firstRow = table.querySelector('tbody tr')!;
    fireEvent.click(firstRow);
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(screen.getByRole('heading', { name: 'Avery Mensah' })).toBeTruthy();
    expect(screen.getByRole('region', { name: 'Client overview' })).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Status' })).toBeNull();
    expect(screen.queryByRole('table')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Back to clients' }));

    fireEvent.keyDown(screen.getByRole('table').querySelector('tbody tr')!, { key: 'Enter' });
    expect(screen.getByRole('region', { name: 'Client overview' })).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Back to clients' }));

    const clientNameButton = screen.getByRole('button', { name: 'View Avery Mensah client details' });
    expect(clientNameButton.tagName).toBe('BUTTON');
    expect(clientNameButton.className).not.toMatch(/text-blue|underline/);
    fireEvent.click(clientNameButton);
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(screen.getByRole('heading', { name: 'Avery Mensah' })).toBeTruthy();
    expect(screen.getByText('Primary contact')).toBeTruthy();
    expect(screen.getByText('1 Market Street')).toBeTruthy();
    expect(screen.getByText('GHS 120,000.00')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Back to clients' }));

    fireEvent.click(screen.getByRole('button', { name: 'View Avery Mensah status details' }));
    const statusDialog = screen.getByRole('dialog');
    expect(statusDialog.className).toContain('sm:w-[min(50vw,600px)]');
    expect(statusDialog.className).toContain('h-full');
    expect(screen.getByText('Current relationship status')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Status' })).toBeTruthy();
    expect(screen.getAllByText('Jordan Lee').length).toBeGreaterThan(0);
    expect(screen.getAllByText('Status last updated').length).toBeGreaterThan(0);
    fireEvent.keyDown(document, { key: 'Escape' });
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('shows the newest client entries first', () => {
    const newestClient = { ...clientA, id: 'client-new', name: 'Newest Client', companyName: 'Newest Client', createdAt: '2026-12-09T12:00:00.000Z' };
    renderClients({ clients: [clientA, newestClient, clientB] });

    const rows = screen.getByRole('table').querySelectorAll('tbody tr');
    expect(rows[0].textContent).toContain('Newest Client');
    expect(rows[1].textContent).toContain('Avery Mensah');
    expect(rows[2].textContent).toContain('Northstar Ltd');
  });

  it('offers policy and claim creation from the corresponding client detail tabs', () => {
    const onCreatePolicy = vi.fn();
    const onCreateClaim = vi.fn();
    renderClients({ onCreatePolicy, onCreateClaim });

    fireEvent.click(screen.getByRole('row', { name: 'Open Avery Mensah client details' }));
    fireEvent.click(screen.getByRole('button', { name: 'Policies' }));
    expect(screen.getByText('Insurance provider')).toBeTruthy();
    expect(screen.getByText('Chubb')).toBeTruthy();
    expect(screen.getByText('Coverage limit')).toBeTruthy();
    expect(screen.queryByText('View summary')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'New Policy' }));
    expect(onCreatePolicy).toHaveBeenCalledWith(clientA);

    fireEvent.click(screen.getByRole('button', { name: 'Claims' }));
    expect(screen.getByText('Claim reference')).toBeTruthy();
    expect(screen.getByText('Water damage to the insured office.')).toBeTruthy();
    expect(screen.getByText('GHS 1,250.00')).toBeTruthy();
    expect(screen.queryByText('View summary')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'New Claim' }));
    expect(onCreateClaim).toHaveBeenCalledWith(clientA);
  });

  it('opens policy details directly from the count and handles empty record states', () => {
    renderClients();
    fireEvent.click(screen.getByRole('button', { name: 'View Avery Mensah policies' }));
    expect(screen.getByRole('table')).toBeTruthy();
    expect(screen.getByRole('dialog').className).toContain('sm:w-[min(42vw,480px)]');
    expect(screen.getByRole('heading', { name: 'POL-A-001' })).toBeTruthy();
    expect(screen.queryByText('Client profile')).toBeNull();
    expect(screen.queryByText('Client identifier')).toBeNull();
    expect(screen.getByText('Insurance provider')).toBeTruthy();
    expect(screen.getByText('Chubb')).toBeTruthy();
    expect(screen.getByText('Policy type')).toBeTruthy();
    expect(screen.getByText('Commercial Property')).toBeTruthy();
    expect(screen.getByText('Policy status')).toBeTruthy();
    expect(screen.getByText('Start date')).toBeTruthy();
    expect(screen.getByText('Expiry date')).toBeTruthy();
    expect(screen.getByText('Premium amount')).toBeTruthy();
    expect(screen.getByText('Coverage limit')).toBeTruthy();
    expect(screen.getByText(/2027/)).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: 'Close client dialog' }));
    fireEvent.click(screen.getByRole('button', { name: 'View Northstar Ltd policies' }));
    expect(screen.getByText('No policies found')).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: 'Close client dialog' }));
    fireEvent.click(screen.getByRole('button', { name: 'View Northstar Ltd claims' }));
    expect(screen.getByText('No claims found')).toBeTruthy();
  });

  it('opens claim details directly from the count and closes when the backdrop is clicked', () => {
    renderClients();
    fireEvent.click(screen.getByRole('button', { name: 'View Avery Mensah claims' }));
    expect(screen.queryByText('Client profile')).toBeNull();
    expect(screen.queryByText('Client identifier')).toBeNull();
    expect(screen.getByRole('heading', { name: 'CLM-A-001' })).toBeTruthy();
    expect(screen.getByText('Claim reference')).toBeTruthy();
    expect(screen.getByText('Policy')).toBeTruthy();
    expect(screen.getByText('Claim type')).toBeTruthy();
    expect(screen.getByText('Claim status')).toBeTruthy();
    expect(screen.getByText('Date reported')).toBeTruthy();
    expect(screen.getByText('Water damage to the insured office.')).toBeTruthy();
    expect(screen.getByText('GHS 1,250.00')).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: 'Close client dialog' }));
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('shows the full details for every policy and claim in each count drawer', () => {
    const secondPolicy = {
      ...policyA,
      id: 'policy-b',
      policyNumber: 'POL-A-002',
      insuranceCompany: 'Serene Insurance',
    };
    const secondClaim = {
      ...claimA,
      id: 'claim-b',
      claimNumber: 'CLM-A-002',
      title: 'Vehicle damage',
      lossDescription: 'Damage to the insured vehicle.',
    };
    renderClients({ policies: [policyA, secondPolicy], claims: [claimA, secondClaim] });

    fireEvent.click(screen.getByRole('button', { name: 'View Avery Mensah policies' }));
    expect(screen.getByRole('heading', { name: '2 Policies' })).toBeTruthy();
    expect(screen.getByRole('heading', { name: 'POL-A-001' })).toBeTruthy();
    expect(screen.getByRole('heading', { name: 'POL-A-002' })).toBeTruthy();
    expect(screen.getByText('Chubb')).toBeTruthy();
    expect(screen.getByText('Serene Insurance')).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: 'Close client dialog' }));
    fireEvent.click(screen.getByRole('button', { name: 'View Avery Mensah claims' }));
    expect(screen.getByRole('heading', { name: '2 Claims' })).toBeTruthy();
    expect(screen.getByRole('heading', { name: 'CLM-A-001' })).toBeTruthy();
    expect(screen.getByRole('heading', { name: 'CLM-A-002' })).toBeTruthy();
    expect(screen.getByText('Water damage to the insured office.')).toBeTruthy();
    expect(screen.getByText('Damage to the insured vehicle.')).toBeTruthy();
  });

  it('searches client identifiers and filters legacy review statuses as Pending', () => {
    renderClients();
    const search = screen.getByRole('textbox', { name: 'Search clients' });
    fireEvent.change(search, { target: { value: 'EIN-200' } });
    expect(screen.getByText('Northstar Ltd')).toBeTruthy();
    expect(screen.queryByText('Avery Mensah')).toBeNull();

    fireEvent.change(search, { target: { value: '' } });
    fireEvent.click(screen.getByRole('button', { name: 'Filter clients by status' }));
    fireEvent.click(screen.getByRole('option', { name: 'Pending' }));
    expect(screen.getByText('Northstar Ltd')).toBeTruthy();
    expect(screen.queryByText('Avery Mensah')).toBeNull();
  });
});
