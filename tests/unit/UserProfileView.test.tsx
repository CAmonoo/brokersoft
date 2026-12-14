import React from 'react';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { User } from 'firebase/auth';
import type { UserAccount, UserRole } from '../../src/types';
import { UserProfileView } from '../../src/components/UserProfileView';
import type { ProfileActivityEntry } from '../../src/database';

const { getOwnProfileActivity, updateOwnProfile, sendPasswordResetEmail } = vi.hoisted(() => ({
  getOwnProfileActivity: vi.fn(),
  updateOwnProfile: vi.fn(),
  sendPasswordResetEmail: vi.fn(),
}));

vi.mock('../../src/database', () => ({ getOwnProfileActivity, updateOwnProfile }));
vi.mock('../../src/firebase', () => ({ auth: {} }));
vi.mock('firebase/auth', () => ({ sendPasswordResetEmail }));

const authUser = {
  displayName: 'Avery Broker',
  email: 'avery@example.com',
  photoURL: 'https://example.test/avatar.png',
  phoneNumber: null,
  metadata: { creationTime: '2025-01-01T00:00:00.000Z', lastSignInTime: '2026-01-01T00:00:00.000Z' },
} as User;
const account: UserAccount = {
  id: 'user-1', name: 'Avery Broker', email: 'avery@example.com', roleId: 'role-1', roleIds: ['role-1'],
  roleName: 'Claims Specialist', department: 'Claims', status: 'Active', lastActive: 'Recently',
};
const roles: UserRole[] = [{ id: 'role-1', name: 'Claims Specialist', description: '', permissions: ['read_claims'] }];
const onNameSaved = vi.fn();
const profileProps = { documents: [], clients: [], canViewDocuments: true, canManageDocuments: true, onAddDocument: vi.fn() };

describe('UserProfileView', () => {
  afterEach(cleanup);
  beforeEach(() => {
    vi.clearAllMocks();
    getOwnProfileActivity.mockResolvedValue([]);
    updateOwnProfile.mockResolvedValue({ success: true, name: 'Avery Broker' });
    sendPasswordResetEmail.mockResolvedValue(undefined);
  });

  it('shows real account details, role, status, and the authenticated profile image', () => {
    const { container } = render(<UserProfileView {...profileProps} authUser={authUser} account={account} roles={roles} onNameSaved={onNameSaved} />);
    expect(screen.getByRole('heading', { name: 'Avery Broker' })).toBeTruthy();
    expect(screen.getAllByText('avery@example.com').length).toBeGreaterThan(0);
    expect(screen.getAllByText('Claims Specialist').length).toBeGreaterThan(0);
    expect(screen.getAllByText('Active').length).toBeGreaterThan(0);
    expect(container.querySelector('img[src="https://example.test/avatar.png"]')).toBeTruthy();
    expect(screen.getByRole('navigation', { name: 'Profile sections' }).className).toContain('overflow-x-auto');
    expect(container.querySelector('.sm\\:flex-row')).toBeTruthy();
  });

  it('validates and saves the editable name without changing role or status', async () => {
    render(<UserProfileView {...profileProps} authUser={authUser} account={account} roles={roles} onNameSaved={onNameSaved} initialSection="personal" />);
    fireEvent.click(screen.getByRole('button', { name: 'Edit name' }));
    const input = screen.getByLabelText(/Full name/);
    fireEvent.change(input, { target: { value: '   ' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save changes' }));
    expect((await screen.findByRole('alert')).textContent).toContain('Enter your full name.');
    expect(updateOwnProfile).not.toHaveBeenCalled();

    fireEvent.change(input, { target: { value: 'Avery Updated' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save changes' }));
    await waitFor(() => expect(updateOwnProfile).toHaveBeenCalledWith('Avery Updated'));
    expect(onNameSaved).toHaveBeenCalledWith('Avery Updated');
    expect(screen.getByText('Profile name updated.')).toBeTruthy();
  });

  it('sends a password reset through Firebase and loads only the account activity endpoint', async () => {
    const entry: ProfileActivityEntry = {
      id: 'activity-1', timestamp: '2026-01-02T12:00:00.000Z', user: account.email, role: account.roleName,
      module: 'Claims', resourceId: 'claim-1', action: 'Claim Updated', status: 'Success',
    };
    getOwnProfileActivity.mockResolvedValue([entry]);
    render(<UserProfileView {...profileProps} authUser={authUser} account={account} roles={roles} onNameSaved={onNameSaved} initialSection="security" />);
    fireEvent.click(screen.getByRole('button', { name: 'Send reset link' }));
    await waitFor(() => expect(sendPasswordResetEmail).toHaveBeenCalledWith({}, account.email));
    expect(await screen.findByText(/Password reset instructions were sent/)).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: /Activity History/ }));
    expect(await screen.findByText('Claim Updated')).toBeTruthy();
    expect(getOwnProfileActivity).toHaveBeenCalledTimes(1);
  });

  it('does not expose editing for an account that is not provisioned', () => {
    render(<UserProfileView {...profileProps} authUser={authUser} roles={roles} onNameSaved={onNameSaved} />);
    expect((screen.getByRole('button', { name: 'Edit profile' }) as HTMLButtonElement).disabled).toBe(true);
  });
});
