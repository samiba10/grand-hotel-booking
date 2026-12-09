import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';
import { AuthContext, type AuthState } from '../auth/AuthContext';
import { I18nProvider } from '../i18n/I18nProvider';
import { ApiError } from '../sdk';
import { fakeSdk, users, type RouteEntry } from '../test/utils';
import { LoginPage } from './LoginPage';

function setup(login: AuthState['login'], route: RouteEntry = '/login') {
  const auth: AuthState = { user: null, ready: true, sdk: fakeSdk(), login, logout: vi.fn() };
  render(
    <I18nProvider defaultLang="en">
      <MemoryRouter initialEntries={[route]}>
        <AuthContext.Provider value={auth}>
          <Routes>
            <Route path="/login" element={<LoginPage />} />
            <Route path="/search" element={<p>search page</p>} />
            <Route path="/booking/:id" element={<p>booking page</p>} />
          </Routes>
        </AuthContext.Provider>
      </MemoryRouter>
    </I18nProvider>,
  );
}

describe('/login', () => {
  it('requires both fields before calling the backend', async () => {
    const login = vi.fn();
    setup(login);
    await userEvent.click(screen.getByRole('button', { name: 'Sign in' }));

    expect(screen.getAllByText('Required')).toHaveLength(2);
    expect(login).not.toHaveBeenCalled();
  });

  it('a demo account button fills the form; signing in goes to /search', async () => {
    const login = vi.fn().mockResolvedValue(users.guest);
    setup(login);
    await userEvent.click(screen.getByRole('button', { name: 'guest1 - Guest (Dana)' }));
    expect(screen.getByLabelText('Username')).toHaveValue('guest1');

    await userEvent.click(screen.getByRole('button', { name: 'Sign in' }));

    expect(login).toHaveBeenCalledWith('guest1', 'Guest123!');
    expect(await screen.findByText('search page')).toBeInTheDocument();
  });

  it('returns to the page that asked for login', async () => {
    const login = vi.fn().mockResolvedValue(users.staff);
    setup(login, { pathname: '/login', state: { from: '/booking/16' } });
    await userEvent.type(screen.getByLabelText('Username'), 'staff');
    await userEvent.type(screen.getByLabelText('Password'), 'Staff123!');
    await userEvent.click(screen.getByRole('button', { name: 'Sign in' }));

    expect(await screen.findByText('booking page')).toBeInTheDocument();
  });

  it('wrong credentials (401) show one clear message with the reference', async () => {
    const login = vi.fn().mockRejectedValue(new ApiError(401, 'Bad credentials', [], 'AUTH_LOGIN-x'));
    setup(login);
    await userEvent.type(screen.getByLabelText('Username'), 'guest1');
    await userEvent.type(screen.getByLabelText('Password'), 'wrong');
    await userEvent.click(screen.getByRole('button', { name: 'Sign in' }));

    expect(await screen.findByText('Invalid username or password')).toBeInTheDocument();
    expect(screen.getByText(/AUTH_LOGIN-x/)).toBeInTheDocument();
    expect(screen.queryByText('search page')).not.toBeInTheDocument();
  });

  it('a network failure is explained as such', async () => {
    const login = vi.fn().mockRejectedValue(new ApiError(0, 'Network error'));
    setup(login);
    await userEvent.type(screen.getByLabelText('Username'), 'guest1');
    await userEvent.type(screen.getByLabelText('Password'), 'x');
    await userEvent.click(screen.getByRole('button', { name: 'Sign in' }));

    expect(await screen.findByText('Cannot reach the server. Check your connection and try again.')).toBeInTheDocument();
  });
});
