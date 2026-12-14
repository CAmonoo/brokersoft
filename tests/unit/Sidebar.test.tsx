import React from 'react';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { Sidebar } from '../../src/components/Sidebar';

describe('Sidebar', () => {
  afterEach(cleanup);

  it('shows Accounts under Financials and navigates to the accounts module', () => {
    const setActiveTab = vi.fn();
    const onClose = vi.fn();

    render(
      <Sidebar
        activeTab="dashboard"
        setActiveTab={setActiveTab}
        expiringCount={0}
        openClaimsCount={0}
        isOpen
        onClose={onClose}
        isExpanded
        onToggleExpand={vi.fn()}
      />,
    );

    fireEvent.click(screen.getByRole('button', { name: 'Accounts' }));
    expect(setActiveTab).toHaveBeenCalledWith('accounts');
    expect(onClose).toHaveBeenCalledOnce();
  });
});
