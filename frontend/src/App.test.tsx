import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';
import { App } from './App';
import { AuthContext, type AuthState } from './auth/AuthContext';
import { I18nProvider } from './i18n/I18nProvider';
import { CurrencyContext } from './prefs/CurrencyContext';
import type { UserProfile } from './sdk';
import { fakeSdk, users } from './test/utils';

/** The real route table with the guards and the layout. Pages behind it use a fake SDK. */
function renderApp(route: string, user: UserProfile | null, ready = true) {
  const sdk = fakeSdk();
  vi.mocked(sdk.settings.get).mockResolvedValue({
    defaultCurrency: 'USD', supportedCurrencies: ['USD'], regionCurrencies: {}, priceableCurrencies: ['USD'], updatedBy: 'admin', updatedAt: '2030-01-01T00:00:00Z',
  });
  vi.mocked(sdk.audit.search).mockResolvedValue([]);
  const logout = vi.fn();
  const auth: AuthState = { user, ready, sdk, login: vi.fn(), logout };
  render(
    <I18nProvider defaultLang="en">
      <MemoryRouter initialEntries={[route]}>
        <AuthContext.Provider value={auth}>
          <CurrencyContext.Provider value={{ currency: 'USD', setCurrency: vi.fn(), settings: null, reloadSettings: vi.fn() }}>
            <App />
          </CurrencyContext.Provider>
        </AuthContext.Provider>
      </MemoryRouter>
    </I18nProvider>,
  );
  return { logout };
}

describe('routes and guards', () => {
  it('signed out: any app page redirects to login', () => {
    renderApp('/booking/16', null);
    expect(screen.getByRole('heading', { name: 'Sign in' })).toBeInTheDocument();
  });

  it('while the stored token is being checked it shows a spinner, not the login page', () => {
    renderApp('/search', null, false);
    expect(screen.getByRole('status')).toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: 'Sign in' })).not.toBeInTheDocument();
  });

  it('"/" goes to search', () => {
    renderApp('/', users.guest);
    expect(screen.getByRole('heading', { name: 'Find a room' })).toBeInTheDocument();
  });

  it('a page the user has no permission for explains why instead of rendering blank', () => {
    renderApp('/admin/audit', users.guest);
    expect(screen.getByText('Not allowed')).toBeInTheDocument();
    expect(screen.getByText('Your account does not have access to this page.')).toBeInTheDocument();
  });

  it('admin reaches the audit log', async () => {
    renderApp('/admin/audit', users.admin);
    expect(await screen.findByRole('heading', { name: 'Audit log' })).toBeInTheDocument();
  });

  it('unknown paths show the not-found page with a way back', () => {
    renderApp('/nope', users.guest);
    expect(screen.getByRole('heading', { name: 'Page not found' })).toBeInTheDocument();
    const main = screen.getByRole('main');
    expect(within(main).getByRole('link', { name: 'Search' })).toHaveAttribute('href', '/search');
  });
});

describe('layout', () => {
  it('a guest sees search and their own bookings, not admin links', () => {
    renderApp('/search', users.guest);
    expect(screen.getByRole('link', { name: 'My bookings' })).toHaveAttribute('href', '/guest/1');
    expect(screen.queryByRole('link', { name: 'Audit log' })).not.toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Settings' })).not.toBeInTheDocument();
    expect(screen.getByText('Dana Levi')).toBeInTheDocument();
  });

  it('admin sees the audit and settings links but no "My bookings"', () => {
    renderApp('/search', users.admin);
    expect(screen.getByRole('link', { name: 'Audit log' })).toHaveAttribute('href', '/admin/audit');
    expect(screen.getByRole('link', { name: 'Settings' })).toHaveAttribute('href', '/admin/settings');
    expect(screen.queryByRole('link', { name: 'My bookings' })).not.toBeInTheDocument();
  });

  it('the language button switches to Hebrew, right to left', async () => {
    renderApp('/search', users.guest);
    await userEvent.click(screen.getByRole('button', { name: 'עברית' }));
    expect(document.documentElement).toHaveAttribute('dir', 'rtl');
  });

  it('log out calls logout', async () => {
    const { logout } = renderApp('/search', users.guest);
    await userEvent.click(screen.getByRole('button', { name: 'Log out' }));
    expect(logout).toHaveBeenCalled();
  });
});
