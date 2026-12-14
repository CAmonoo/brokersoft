import React from 'react';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { AccountsView } from '../../src/components/AccountsView';

const renderAccounts = () => render(
  <AccountsView
    policies={[]}
    clients={[]}
    currencies={[]}
    onUpdatePolicy={vi.fn()}
    transactions={[]}
    onAddTransaction={vi.fn()}
  />,
);

describe('AccountsView summary cards', () => {
  afterEach(cleanup);

  it('uses the app font and opens the related section when a card is activated', () => {
    renderAccounts();

    const grossWrittenCard = screen.getByRole('button', { name: 'Open the accounting ledger for all premiums' });
    expect(grossWrittenCard.querySelector('.font-mono')).toBeNull();
    fireEvent.keyDown(grossWrittenCard, { key: 'Enter' });
    expect(screen.getByText('Client Premium Receivables')).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: 'Open brokerage fee management' }));
    expect(screen.getByText('Expected Commissions')).toBeTruthy();
  });
});
