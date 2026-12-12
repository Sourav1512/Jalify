import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { AuthProvider, useAuth } from './AuthContext';
import { ProtectedRoute } from '../routes/ProtectedRoute';

const mocks = vi.hoisted(() => ({
  get: vi.fn(),
  post: vi.fn(),
}));

vi.mock('../services/api', () => ({
  default: {
    get: mocks.get,
    post: mocks.post,
  },
}));

afterEach(() => {
  mocks.get.mockReset();
  mocks.post.mockReset();
});

function AuthProbe() {
  const { user, loading, authError, login, refreshUser, logout } = useAuth();
  return (
    <div>
      <span data-testid="user">{user?.name || 'anonymous'}</span>
      <span data-testid="loading">{String(loading)}</span>
      {authError && <p role="alert">{authError}</p>}
      <button onClick={() => login({ email: 'candidate@example.test', password: 'secret' }).catch(() => {})}>
        Log in
      </button>
      <button onClick={() => refreshUser()}>Refresh session</button>
      <button onClick={() => logout().catch(() => {})}>Log out</button>
    </div>
  );
}

describe('authentication session handling', () => {
  it('restores the authenticated user from /auth/me after app initialization', async () => {
    const restoredUser = { id: 'candidate-1', name: 'Aarav', role: 'candidate' };
    mocks.get.mockResolvedValue({ data: { data: { user: restoredUser } } });

    render(
      <AuthProvider>
        <AuthProbe />
      </AuthProvider>
    );

    expect(await screen.findByText('Aarav')).toBeInTheDocument();
    expect(mocks.get).toHaveBeenCalledWith('/auth/me');
    expect(screen.getByTestId('loading')).toHaveTextContent('false');
  });

  it('sets the user only after a successful login response', async () => {
    const loggedInUser = { id: 'candidate-2', name: 'Neha', role: 'candidate' };
    mocks.get.mockRejectedValue({ response: { status: 401 } });
    mocks.post.mockResolvedValue({ data: { data: { user: loggedInUser } } });

    render(
      <AuthProvider>
        <AuthProbe />
      </AuthProvider>
    );

    await waitFor(() => expect(screen.getByTestId('loading')).toHaveTextContent('false'));
    expect(screen.getByTestId('user')).toHaveTextContent('anonymous');
    fireEvent.click(screen.getByText('Log in'));

    expect(await screen.findByText('Neha')).toBeInTheDocument();
  });

  it('does not set a user when the login request fails', async () => {
    mocks.get.mockRejectedValue({ response: { status: 401 } });
    mocks.post.mockRejectedValue(new Error('Network Error'));

    render(
      <AuthProvider>
        <AuthProbe />
      </AuthProvider>
    );

    await waitFor(() => expect(screen.getByTestId('loading')).toHaveTextContent('false'));
    fireEvent.click(screen.getByText('Log in'));

    await waitFor(() => expect(mocks.post).toHaveBeenCalledWith(
      '/auth/login',
      { email: 'candidate@example.test', password: 'secret' }
    ));
    expect(screen.getByTestId('user')).toHaveTextContent('anonymous');
  });

  it('keeps the existing user and reports a network failure instead of silently logging out', async () => {
    const existingUser = { id: 'candidate-1', name: 'Aarav', role: 'candidate' };
    mocks.get
      .mockResolvedValueOnce({ data: { data: { user: existingUser } } })
      .mockRejectedValueOnce(new Error('Network Error'));

    render(
      <AuthProvider>
        <AuthProbe />
      </AuthProvider>
    );

    expect(await screen.findByText('Aarav')).toBeInTheDocument();
    fireEvent.click(screen.getByText('Refresh session'));

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Unable to verify your session.'
    );
    expect(screen.getByTestId('user')).toHaveTextContent('Aarav');
  });

  it('does not clear the user when the logout request fails', async () => {
    const existingUser = { id: 'candidate-1', name: 'Aarav', role: 'candidate' };
    mocks.get.mockResolvedValue({ data: { data: { user: existingUser } } });
    mocks.post.mockRejectedValue(new Error('Network Error'));

    render(
      <AuthProvider>
        <AuthProbe />
      </AuthProvider>
    );

    expect(await screen.findByText('Aarav')).toBeInTheDocument();
    fireEvent.click(screen.getByText('Log out'));

    await waitFor(() => expect(mocks.post).toHaveBeenCalledWith('/auth/logout'));
    expect(screen.getByTestId('user')).toHaveTextContent('Aarav');
  });

  it('does not redirect a protected route while session restoration is pending', async () => {
    let rejectSession;
    mocks.get.mockReturnValue(
      new Promise((_resolve, reject) => {
        rejectSession = reject;
      })
    );

    render(
      <AuthProvider>
        <MemoryRouter initialEntries={['/private']}>
          <Routes>
            <Route path="/private" element={<ProtectedRoute />}>
              <Route index element={<p>Private page</p>} />
            </Route>
            <Route path="/login" element={<p>Login page</p>} />
          </Routes>
        </MemoryRouter>
      </AuthProvider>
    );

    expect(screen.getByText('Checking session...')).toBeInTheDocument();
    expect(screen.queryByText('Login page')).not.toBeInTheDocument();

    await act(async () => {
      rejectSession({ response: { status: 401 } });
    });

    expect(await screen.findByText('Login page')).toBeInTheDocument();
  });

  it('redirects unverified candidates to verification but lets admins access admin routes', async () => {
    const unverifiedCandidate = {
      id: 'candidate-3',
      name: 'Unverified',
      role: 'candidate',
      isEmailVerified: false,
    };
    mocks.get.mockResolvedValue({ data: { data: { user: unverifiedCandidate } } });

    const { unmount } = render(
      <AuthProvider>
        <MemoryRouter initialEntries={['/candidate']}>
          <Routes>
            <Route path="/candidate" element={<ProtectedRoute roles={['candidate']} />}>
              <Route index element={<p>Candidate dashboard</p>} />
            </Route>
            <Route path="/verify-email" element={<p>Verification page</p>} />
          </Routes>
        </MemoryRouter>
      </AuthProvider>
    );

    expect(await screen.findByText('Verification page')).toBeInTheDocument();
    expect(screen.queryByText('Candidate dashboard')).not.toBeInTheDocument();
    unmount();

    mocks.get.mockResolvedValue({
      data: {
        data: {
          user: {
            id: 'admin-1',
            name: 'Admin',
            role: 'admin',
            isEmailVerified: false,
          },
        },
      },
    });

    render(
      <AuthProvider>
        <MemoryRouter initialEntries={['/admin']}>
          <Routes>
            <Route path="/admin" element={<ProtectedRoute roles={['admin']} />}>
              <Route index element={<p>Admin dashboard</p>} />
            </Route>
            <Route path="/verify-email" element={<p>Verification page</p>} />
          </Routes>
        </MemoryRouter>
      </AuthProvider>
    );

    expect(await screen.findByText('Admin dashboard')).toBeInTheDocument();
  });
});
