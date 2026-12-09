import type { Booking, Guest, Settings } from '../sdk';

/** Wire-shaped test data. Money is integer minor units, as the backend sends it. */
export function booking(overrides: Partial<Booking> = {}): Booking {
  return {
    id: 16,
    guestId: 1,
    guestName: 'Dana Levi',
    roomId: 5,
    roomNumber: '105',
    roomType: 'STANDARD',
    checkIn: '2030-01-10',
    checkOut: '2030-01-12',
    nights: 2,
    status: 'CONFIRMED',
    totalAmountMinor: 19948,
    currency: 'USD',
    fxRateMicros: 270270,
    createdAt: '2029-12-01T10:00:00Z',
    updatedAt: '2029-12-01T10:00:00Z',
    ...overrides,
  };
}

export const guest: Guest = { id: 1, firstName: 'Dana', lastName: 'Levi', email: 'dana@example.com', phone: '+972-50-0000000' };

export const settings: Settings = {
  defaultCurrency: 'USD',
  supportedCurrencies: ['USD', 'ILS'],
  regionCurrencies: { IL: 'ILS' },
  priceableCurrencies: ['USD', 'ILS', 'EUR'],
  updatedBy: 'admin',
  updatedAt: '2029-12-01T10:00:00Z',
};
