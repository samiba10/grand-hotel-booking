import { screen, within } from '@testing-library/react';
import { Route, Routes } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';
import { ApiError } from '../sdk';
import { booking, guest } from '../test/fixtures';
import { fakeSdk, renderWithProviders, users } from '../test/utils';
import { GuestPage } from './GuestPage';

const page = (
  <Routes>
    <Route path="/guest/:id" element={<GuestPage />} />
  </Routes>
);

describe('/guest/:id', () => {
  it('shows the profile and the booking history, each linking to its booking', async () => {
    const sdk = fakeSdk();
    vi.mocked(sdk.guests.get).mockResolvedValue(guest);
    vi.mocked(sdk.guests.bookings).mockResolvedValue([
      booking({ id: 16 }),
      booking({ id: 12, status: 'CANCELLED', totalAmountMinor: 25828 }),
      booking({ id: 3, checkIn: '2020-01-01', checkOut: '2020-01-03' }), // past stay
    ]);
    renderWithProviders(page, { user: users.guest, sdk, route: '/guest/1' });

    expect(await screen.findByRole('heading', { name: 'Dana Levi' })).toBeInTheDocument();
    expect(sdk.guests.get).toHaveBeenCalledWith(1);
    expect(sdk.guests.bookings).toHaveBeenCalledWith(1);
    expect(screen.getByText('dana@example.com')).toBeInTheDocument();

    const links = screen.getAllByRole('link').filter((a) => a.getAttribute('href')?.startsWith('/booking/'));
    expect(links.map((a) => a.getAttribute('href'))).toEqual(['/booking/16', '/booking/12', '/booking/3']);
    expect(within(links[1]).getByText('Cancelled')).toBeInTheDocument();
    expect(within(links[1]).getByText('$258.28')).toBeInTheDocument();
  });

  it('counts only confirmed stays that have not ended as upcoming', async () => {
    const sdk = fakeSdk();
    vi.mocked(sdk.guests.get).mockResolvedValue(guest);
    vi.mocked(sdk.guests.bookings).mockResolvedValue([
      booking({ id: 1 }),
      booking({ id: 2, status: 'CANCELLED' }),
      booking({ id: 3, checkIn: '2020-01-01', checkOut: '2020-01-03' }),
    ]);
    renderWithProviders(page, { user: users.guest, sdk, route: '/guest/1' });

    const upcoming = await screen.findByText(/Upcoming stays/);
    expect(upcoming).toHaveTextContent('Upcoming stays: 1');
  });

  it('offers a search link when there are no bookings', async () => {
    const sdk = fakeSdk();
    vi.mocked(sdk.guests.get).mockResolvedValue(guest);
    vi.mocked(sdk.guests.bookings).mockResolvedValue([]);
    renderWithProviders(page, { user: users.guest, sdk, route: '/guest/1' });

    expect(await screen.findByText(/No bookings yet/)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Find a room' })).toHaveAttribute('href', '/search');
  });

  it("shows the backend's 403 when a guest opens another guest's page", async () => {
    const sdk = fakeSdk();
    vi.mocked(sdk.guests.get).mockRejectedValue(new ApiError(403, 'Not allowed to read this guest', [], 'GUEST_GET-1'));
    vi.mocked(sdk.guests.bookings).mockResolvedValue([]);
    renderWithProviders(page, { user: users.guest, sdk, route: '/guest/2' });

    expect(await screen.findByText('Not allowed to read this guest')).toBeInTheDocument();
    expect(screen.getByText(/GUEST_GET-1/)).toBeInTheDocument();
  });
});
