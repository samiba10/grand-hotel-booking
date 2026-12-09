import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { ApiError, sessionStore, type AuditEntry } from '../sdk';
import { fakeSdk, renderWithProviders, users } from '../test/utils';
import { AuditPage } from './AuditPage';

const entries: AuditEntry[] = [
  {
    id: 2,
    action: 'BOOKING_CREATED',
    entityType: 'Booking',
    entityId: '16',
    userId: 'guest1',
    timestamp: '2030-01-01T10:00:00Z',
    transactionId: 'BOOKING_CREATE-aaa',
    sessionId: 'sess-1',
    outcome: 201,
    details: 'room 105',
  },
  {
    id: 1,
    action: 'LOGIN',
    entityType: 'User',
    entityId: 'guest1',
    userId: 'guest1',
    timestamp: '2030-01-01T09:59:00Z',
    transactionId: 'AUTH_LOGIN-bbb',
    sessionId: 'sess-1',
    outcome: 200,
  },
];

function setup() {
  const sdk = fakeSdk();
  vi.mocked(sdk.audit.search).mockResolvedValue(entries);
  return renderWithProviders(<AuditPage />, { user: users.admin, sdk });
}

describe('/admin/audit', () => {
  it('lists the latest entries on open', async () => {
    const { sdk } = setup();
    expect(await screen.findByText('BOOKING_CREATED')).toBeInTheDocument();
    expect(screen.getByText('room 105')).toBeInTheDocument();
    expect(sdk.audit.search).toHaveBeenCalledWith({ limit: 100 });
  });

  it('filters by a transaction id typed in (trimmed)', async () => {
    const { sdk } = setup();
    await screen.findByText('BOOKING_CREATED');
    await userEvent.type(screen.getByLabelText('Transaction id'), '  BOOKING_CREATE-aaa ');
    await userEvent.click(screen.getByRole('button', { name: 'Filter' }));

    await waitFor(() =>
      expect(sdk.audit.search).toHaveBeenLastCalledWith({ transactionId: 'BOOKING_CREATE-aaa', sessionId: undefined, limit: 100 }),
    );
  });

  it('clicking a transaction id follows that transaction', async () => {
    const { sdk } = setup();
    await userEvent.click(await screen.findByRole('button', { name: 'AUTH_LOGIN-bbb' }));

    await waitFor(() => expect(sdk.audit.search).toHaveBeenLastCalledWith({ transactionId: 'AUTH_LOGIN-bbb', limit: 100 }));
    expect(screen.getByLabelText('Transaction id')).toHaveValue('AUTH_LOGIN-bbb');
  });

  it('"Use my session" fills in this browser\'s session id; "Latest" clears the filters', async () => {
    sessionStore.set('my-session-42');
    const { sdk } = setup();
    await screen.findByText('BOOKING_CREATED');

    await userEvent.click(screen.getByRole('button', { name: 'Use my session' }));
    expect(screen.getByLabelText('Session id')).toHaveValue('my-session-42');

    await userEvent.click(screen.getByRole('button', { name: 'Latest' }));
    expect(screen.getByLabelText('Session id')).toHaveValue('');
    await waitFor(() => expect(sdk.audit.search).toHaveBeenLastCalledWith({ limit: 100 }));
  });

  it('shows the error when the audit service fails', async () => {
    const sdk = fakeSdk();
    vi.mocked(sdk.audit.search).mockRejectedValue(new ApiError(503, 'down', [], 'AUDIT-1'));
    renderWithProviders(<AuditPage />, { user: users.admin, sdk });

    expect(await screen.findByText('A service is temporarily unavailable. Please try again in a moment.')).toBeInTheDocument();
  });
});
