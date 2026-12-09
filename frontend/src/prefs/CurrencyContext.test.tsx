import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { AuthContext, type AuthState } from '../auth/AuthContext';
import { I18nProvider } from '../i18n/I18nProvider';
import type { UserProfile } from '../sdk';
import { settings } from '../test/fixtures';
import { fakeSdk, users } from '../test/utils';
import { CurrencyProvider, CurrencySelect, useCurrency } from './CurrencyContext';

function Probe() {
  const { currency } = useCurrency();
  return <p>currency: {currency}</p>;
}

function setup(user: UserProfile | null, s = settings) {
  const sdk = fakeSdk();
  vi.mocked(sdk.settings.get).mockResolvedValue(s);
  const auth: AuthState = { user, ready: true, sdk, login: vi.fn(), logout: vi.fn() };
  render(
    <I18nProvider defaultLang="en">
      <AuthContext.Provider value={auth}>
        <CurrencyProvider>
          <CurrencySelect />
          <Probe />
        </CurrencyProvider>
      </AuthContext.Provider>
    </I18nProvider>,
  );
  return sdk;
}

describe('CurrencyProvider', () => {
  it('signed out: no settings call, USD, no picker', () => {
    const sdk = setup(null);
    expect(sdk.settings.get).not.toHaveBeenCalled();
    expect(screen.getByText('currency: USD')).toBeInTheDocument();
    expect(screen.queryByLabelText('Currency')).not.toBeInTheDocument();
  });

  it("picks the currency mapped to the user's region", async () => {
    setup({ ...users.guest, region: 'IL' });
    expect(await screen.findByText('currency: ILS')).toBeInTheDocument();
  });

  it("the user's own choice wins and is remembered per user", async () => {
    localStorage.setItem('gh.currency.guest1', 'USD');
    setup({ ...users.guest, region: 'IL' });
    const picker = await screen.findByLabelText('Currency');
    expect(screen.getByText('currency: USD')).toBeInTheDocument();

    await userEvent.selectOptions(picker, 'ILS');
    expect(screen.getByText('currency: ILS')).toBeInTheDocument();
    expect(localStorage.getItem('gh.currency.guest1')).toBe('ILS');
  });

  it('hides the picker when only one currency is offered', async () => {
    const sdk = setup(users.guest, { ...settings, supportedCurrencies: ['USD'] });
    await waitFor(() => expect(sdk.settings.get).toHaveBeenCalled());
    expect(screen.queryByLabelText('Currency')).not.toBeInTheDocument();
  });

  it('falls back to USD when settings cannot be loaded', async () => {
    const sdk = fakeSdk();
    vi.mocked(sdk.settings.get).mockRejectedValue(new Error('down'));
    const auth: AuthState = { user: users.guest, ready: true, sdk, login: vi.fn(), logout: vi.fn() };
    render(
      <I18nProvider defaultLang="en">
        <AuthContext.Provider value={auth}>
          <CurrencyProvider>
            <Probe />
          </CurrencyProvider>
        </AuthContext.Provider>
      </I18nProvider>,
    );
    await waitFor(() => expect(sdk.settings.get).toHaveBeenCalled());
    expect(screen.getByText('currency: USD')).toBeInTheDocument();
  });
});
