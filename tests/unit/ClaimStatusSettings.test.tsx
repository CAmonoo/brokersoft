import React from 'react';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { ClaimStatusSetting } from '../../src/types';
import { INITIAL_CLAIM_STATUSES } from '../../src/mockData';
import { saveToDb } from '../../src/database';
import { SettingsView } from '../../src/components/SettingsView';

vi.mock('../../src/database', () => ({
  saveToDb: vi.fn(),
  deleteFromDb: vi.fn(),
}));
vi.mock('../../src/firebase', () => ({ inviteUser: vi.fn() }));
vi.mock('firebase/auth', () => ({ sendSignInLinkToEmail: vi.fn() }));

describe('Claim status configuration', () => {
  beforeEach(() => {
    vi.mocked(saveToDb).mockResolvedValue(undefined);
  });

  it('creates a claim status with an informational percentage and persists it', async () => {
    const setClaimStatuses: React.Dispatch<React.SetStateAction<ClaimStatusSetting[]>> = vi.fn();
    render(
      <SettingsView
        activeModule="claimStatuses"
        insuranceCompanies={[]}
        setInsuranceCompanies={vi.fn()}
        riskTypes={[]}
        setRiskTypes={vi.fn()}
        users={[]}
        setUsers={vi.fn()}
        roles={[]}
        setRoles={vi.fn()}
        claimStatuses={INITIAL_CLAIM_STATUSES}
        setClaimStatuses={setClaimStatuses}
      />,
    );

    fireEvent.click(screen.getByRole('button', { name: 'Add Claim Status' }));
    fireEvent.change(screen.getByLabelText('Status Name *'), { target: { value: 'Awaiting Assessment' } });
    fireEvent.change(screen.getByLabelText('Percentage (%) *'), { target: { value: '35' } });
    fireEvent.click(screen.getByRole('button', { name: 'Create Status' }));

    await waitFor(() => {
      expect(saveToDb).toHaveBeenCalledWith(
        'claim_statuses',
        expect.stringMatching(/^claim-status-/),
        expect.objectContaining({ name: 'Awaiting Assessment', percentage: 35 }),
      );
    });

    const update = vi.mocked(setClaimStatuses).mock.calls[0][0];
    expect(typeof update).toBe('function');
    if (typeof update === 'function') {
      expect(update(INITIAL_CLAIM_STATUSES)).toContainEqual(
        expect.objectContaining({ name: 'Awaiting Assessment', percentage: 35 }),
      );
    }
  });
});
