import React from 'react';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { saveToDb } from '../../src/database';
import { SettingsView } from '../../src/components/SettingsView';

vi.mock('../../src/database', () => ({
  saveToDb: vi.fn(),
  deleteFromDb: vi.fn(),
}));
vi.mock('../../src/firebase', () => ({ inviteUser: vi.fn() }));
vi.mock('firebase/auth', () => ({ sendSignInLinkToEmail: vi.fn() }));

describe('Risk category code generation', () => {
  beforeEach(() => {
    vi.mocked(saveToDb).mockResolvedValue(undefined);
  });

  it('generates and persists a code from the category name', async () => {
    render(
      <SettingsView
        activeModule="riskTypes"
        insuranceCompanies={[]}
        setInsuranceCompanies={vi.fn()}
        riskTypes={[]}
        setRiskTypes={vi.fn()}
        users={[]}
        setUsers={vi.fn()}
        roles={[]}
        setRoles={vi.fn()}
      />,
    );

    fireEvent.click(screen.getByRole('button', { name: 'Create Category' }));
    fireEvent.change(screen.getByLabelText('Category Name *'), {
      target: { value: 'Marine & Heavy Logistics' },
    });

    expect((screen.getByLabelText('Category Code') as HTMLInputElement).value).toBe('MAR-HEA-LOG');

    const createButtons = screen.getAllByRole('button', { name: 'Create Category' });
    fireEvent.click(createButtons[createButtons.length - 1]);

    await waitFor(() => {
      expect(saveToDb).toHaveBeenCalledWith(
        'risk_categories',
        expect.stringMatching(/^cat-/),
        expect.objectContaining({ name: 'Marine & Heavy Logistics', code: 'MAR-HEA-LOG' }),
      );
    });
  });
});
