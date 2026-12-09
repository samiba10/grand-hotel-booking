import { fireEvent, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Route, Routes } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';
import { ApiError } from '../sdk';
import { booking } from '../test/fixtures';
import { fakeSdk, renderWithProviders, users, type RouteEntry } from '../test/utils';
import { BookingPage } from './BookingPage';

const page = (
  <Routes>
    <Route path="/booking/:id" element={<BookingPage />} />
  </Routes>
);

function setup(user = users.guest, data = booking(), route: RouteEntry = '/booking/16') {
  const sdk = fakeSdk();
  vi.mocked(sdk.bookings.get).mockResolvedValue(data);
  return renderWithProviders(page, { user, sdk, route });
}

describe('/booking/:id', () => {
  it('loads the booking by the id in the URL and shows integer money as currency', async () => {
    const { sdk } = setup();
    expect(await screen.findByRole('heading', { name: 'Booking #16' })).toBeInTheDocument();
    expect(sdk.bookings.get).toHaveBeenCalledWith(16);
    expect(screen.getByText('$199.48')).toBeInTheDocument();
    expect(screen.getByText('Confirmed')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Guest dashboard' })).toHaveAttribute('href', '/guest/1');
  });

  it('says "Booking confirmed!" right after creation', async () => {
    setup(users.guest, booking(), { pathname: '/booking/16', state: { justCreated: true } });
    expect(await screen.findByText('Booking confirmed!')).toBeInTheDocument();
  });

  it('lets the owner change dates and sends the same room with the new stay', async () => {
    const { sdk } = setup();
    vi.mocked(sdk.bookings.update).mockResolvedValue(booking({ checkIn: '2030-01-11', checkOut: '2030-01-14', nights: 3 }));

    await userEvent.click(await screen.findByRole('button', { name: 'Change dates' }));
    fireEvent.change(screen.getByLabelText('Check-in'), { target: { value: '2030-01-11' } });
    fireEvent.change(screen.getByLabelText('Check-out'), { target: { value: '2030-01-14' } });
    await userEvent.click(screen.getByRole('button', { name: 'Save' }));

    expect(await screen.findByText('Booking updated.')).toBeInTheDocument();
    expect(sdk.bookings.update).toHaveBeenCalledWith(16, { roomId: 5, checkIn: '2030-01-11', checkOut: '2030-01-14' });
    expect(screen.getByText(/3 nights/)).toBeInTheDocument();
  });

  it('does not call the API when the new stay is invalid', async () => {
    const { sdk } = setup();
    await userEvent.click(await screen.findByRole('button', { name: 'Change dates' }));
    fireEvent.change(screen.getByLabelText('Check-out'), { target: { value: '2030-01-09' } });
    await userEvent.click(screen.getByRole('button', { name: 'Save' }));

    expect(sdk.bookings.update).not.toHaveBeenCalled();
  });

  it('shows the backend message and reference when the new dates are taken (409)', async () => {
    const { sdk } = setup();
    vi.mocked(sdk.bookings.update).mockRejectedValue(
      new ApiError(409, 'Room 105 is already booked for these dates', [], 'BOOKING_UPDATE-abc'),
    );
    await userEvent.click(await screen.findByRole('button', { name: 'Change dates' }));
    await userEvent.click(screen.getByRole('button', { name: 'Save' }));

    expect(await screen.findByText('Room 105 is already booked for these dates')).toBeInTheDocument();
    expect(screen.getByText(/BOOKING_UPDATE-abc/)).toBeInTheDocument();
  });

  it('cancels only after confirmation, then shows the cancelled booking read-only', async () => {
    const { sdk } = setup();
    vi.mocked(sdk.bookings.cancel).mockResolvedValue(undefined);

    await userEvent.click(await screen.findByRole('button', { name: 'Cancel booking' }));
    expect(sdk.bookings.cancel).not.toHaveBeenCalled();
    expect(screen.getByText('Cancel this booking? This cannot be undone.')).toBeInTheDocument();

    vi.mocked(sdk.bookings.get).mockResolvedValue(booking({ status: 'CANCELLED' }));
    await userEvent.click(screen.getByRole('button', { name: 'Yes, cancel it' }));

    expect(await screen.findByText('Booking cancelled.')).toBeInTheDocument();
    expect(sdk.bookings.cancel).toHaveBeenCalledWith(16);
    expect(screen.getByText('Cancelled')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Change dates' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Cancel booking' })).not.toBeInTheDocument();
  });

  it('backing out of the confirmation keeps the booking', async () => {
    const { sdk } = setup();
    await userEvent.click(await screen.findByRole('button', { name: 'Cancel booking' }));
    await userEvent.click(screen.getByRole('button', { name: 'Back' }));

    expect(sdk.bookings.cancel).not.toHaveBeenCalled();
    expect(screen.getByRole('button', { name: 'Cancel booking' })).toBeInTheDocument();
  });

  it('staff may change any guest booking', async () => {
    setup(users.staff, booking({ guestId: 2, guestName: 'John Smith' }));
    expect(await screen.findByRole('button', { name: 'Change dates' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Cancel booking' })).toBeInTheDocument();
  });

  it('without update or cancel permission the booking is shown read-only', async () => {
    setup(users.readOnly);
    expect(await screen.findByText('You can view this booking but not change it.')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Change dates' })).not.toBeInTheDocument();
  });

  it("explains the backend's 403 for another guest's booking, with the reference", async () => {
    const sdk = fakeSdk();
    vi.mocked(sdk.bookings.get).mockRejectedValue(
      new ApiError(403, 'Not allowed to read this booking', [], 'BOOKING_GET-123'),
    );
    renderWithProviders(page, { user: users.guest, sdk, route: '/booking/99' });

    expect(await screen.findByText('Not allowed')).toBeInTheDocument();
    expect(screen.getByText('Not allowed to read this booking')).toBeInTheDocument();
    expect(screen.getByText(/BOOKING_GET-123/)).toBeInTheDocument();
  });
});
