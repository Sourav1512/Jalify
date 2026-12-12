import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { LoginPage } from './LoginPage';

const mocks = vi.hoisted(() => ({
  login: vi.fn(),
}));

vi.mock('../../context/AuthContext', () => ({
  useAuth: () => ({ login: mocks.login }),
}));

vi.mock('../../services/api', () => ({
  getApiErrorMessage: (error) => error?.message || 'Sign in failed',
}));

function renderLogin() {
  return render(
    <MemoryRouter initialEntries={['/login']}>
      <Routes>
        <Route path="/login" element={<LoginPage />} />
        <Route path="/verify-email" element={<p>Verification page</p>} />
        <Route path="/dashboard" element={<p>Candidate dashboard</p>} />
        <Route path="/admin" element={<p>Admin dashboard</p>} />
      </Routes>
    </MemoryRouter>
  );
}

async function submitLogin() {
  fireEvent.change(screen.getByPlaceholderText('you@example.com'), {
    target: { value: 'candidate@example.test' },
  });
  fireEvent.change(screen.getByPlaceholderText('Enter your password'), {
    target: { value: 'Password123' },
  });
  fireEvent.click(screen.getByText('Sign In'));
}

beforeEach(() => mocks.login.mockReset());

describe('login verification routing', () => {
  it('sends an unverified candidate to the verification page immediately after login', async () => {
    mocks.login.mockResolvedValue({
      role: 'candidate',
      isEmailVerified: false,
    });
    renderLogin();

    await submitLogin();

    expect(await screen.findByText('Verification page')).toBeInTheDocument();
  });

  it('sends a verified candidate directly to the dashboard on future login', async () => {
    mocks.login.mockResolvedValue({
      role: 'candidate',
      isEmailVerified: true,
    });
    renderLogin();

    await submitLogin();

    expect(await screen.findByText('Candidate dashboard')).toBeInTheDocument();
  });

  it('keeps admin login independent of candidate email verification', async () => {
    mocks.login.mockResolvedValue({
      role: 'admin',
      isEmailVerified: false,
    });
    renderLogin();

    await submitLogin();

    expect(await screen.findByText('Admin dashboard')).toBeInTheDocument();
  });
});
