import { act, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { users } from '../test/utils';
import { AuthProvider, useAuth } from './AuthContext';

function json(status: number, body: unknown) {
  return new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });
}

/** Records every request so tests can check the Authorization header the SDK sent. */
function stubFetch(handler: (url: string, init: RequestInit) => Response) {
  const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => handler(String(input), init ?? {}));
  vi.stubGlobal('fetch', fetchMock);
  return fetchMock;
}

function Probe() {
  const { user, ready, login, logout, sdk } = useAuth();
  return (
    <div>
      <p>ready: {String(ready)}</p>
      <p>user: {user?.username ?? 'none'}</p>
      <button onClick={() => login('guest1', 'Guest123!')}>login</button>
      <button onClick={logout}>logout</button>
      <button onClick={() => sdk.bookings.get(1).catch(() => undefined)}>call</button>
    </div>
  );
}

afterEach(() => vi.unstubAllGlobals());

describe('AuthProvider', () => {
  it('without a stored token it is ready at once and calls nothing', () => {
    const fetchMock = stubFetch(() => json(500, {}));
    render(
      <AuthProvider>
        <Probe />
      </AuthProvider>,
    );
    expect(screen.getByText('ready: true')).toBeInTheDocument();
    expect(screen.getByText('user: none')).toBeInTheDocument();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('does not trust a stored token: it asks /api/auth/me first', async () => {
    sessionStorage.setItem('gh.token', 'stored-token');
    const fetchMock = stubFetch(() => json(200, users.staff));
    render(
      <AuthProvider>
        <Probe />
      </AuthProvider>,
    );
    expect(screen.getByText('ready: false')).toBeInTheDocument();

    expect(await screen.findByText('user: staff')).toBeInTheDocument();
    expect(screen.getByText('ready: true')).toBeInTheDocument();
    const [url, init] = fetchMock.mock.calls[0];
    expect(String(url)).toContain('/api/auth/me');
    expect((init?.headers as Record<string, string>).Authorization).toBe('Bearer stored-token');
  });

  it('drops a stored token the backend rejects', async () => {
    sessionStorage.setItem('gh.token', 'expired');
    stubFetch(() => json(401, { status: 401, message: 'expired' }));
    render(
      <AuthProvider>
        <Probe />
      </AuthProvider>,
    );
    await waitFor(() => expect(screen.getByText('ready: true')).toBeInTheDocument());
    expect(screen.getByText('user: none')).toBeInTheDocument();
    expect(sessionStorage.getItem('gh.token')).toBeNull();
  });

  it('drops the stored token when /me fails for any other reason (fail closed)', async () => {
    sessionStorage.setItem('gh.token', 'stored-token');
    stubFetch(() => json(503, { status: 503, message: 'auth down' }));
    render(
      <AuthProvider>
        <Probe />
      </AuthProvider>,
    );
    await waitFor(() => expect(screen.getByText('ready: true')).toBeInTheDocument());
    expect(screen.getByText('user: none')).toBeInTheDocument();
    expect(sessionStorage.getItem('gh.token')).toBeNull();
  });

  it('login stores the token and sends it on later calls; logout forgets it', async () => {
    const fetchMock = stubFetch((url) =>
      url.includes('/api/auth/login')
        ? json(200, { token: 'fresh-token', expiresAt: '2030-01-01T00:00:00Z', user: users.guest })
        : json(200, {}),
    );
    render(
      <AuthProvider>
        <Probe />
      </AuthProvider>,
    );

    await userEvent.click(screen.getByRole('button', { name: 'login' }));
    expect(await screen.findByText('user: guest1')).toBeInTheDocument();
    expect(sessionStorage.getItem('gh.token')).toBe('fresh-token');

    await userEvent.click(screen.getByRole('button', { name: 'call' }));
    await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(2));
    expect((fetchMock.mock.calls[1][1]?.headers as Record<string, string>).Authorization).toBe('Bearer fresh-token');

    await userEvent.click(screen.getByRole('button', { name: 'logout' }));
    expect(screen.getByText('user: none')).toBeInTheDocument();
    expect(sessionStorage.getItem('gh.token')).toBeNull();
  });

  it('any 401 from the API logs the user out', async () => {
    let expired = false;
    stubFetch((url) => {
      if (url.includes('/api/auth/login')) return json(200, { token: 't', expiresAt: '', user: users.guest });
      return expired ? json(401, { status: 401, message: 'expired' }) : json(200, {});
    });
    render(
      <AuthProvider>
        <Probe />
      </AuthProvider>,
    );
    await userEvent.click(screen.getByRole('button', { name: 'login' }));
    await screen.findByText('user: guest1');

    expired = true;
    await act(async () => {
      await userEvent.click(screen.getByRole('button', { name: 'call' }));
    });
    expect(await screen.findByText('user: none')).toBeInTheDocument();
  });

  it('useAuth outside the provider fails loudly', () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    expect(() => render(<Probe />)).toThrow('useAuth must be used inside <AuthProvider>');
  });
});
