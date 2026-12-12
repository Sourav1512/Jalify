import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { VerifyEmailPage } from './VerifyEmailPage';

const mocks = vi.hoisted(() => ({
  post: vi.fn(),
  refreshUser: vi.fn(),
  logout: vi.fn(),
  user: { email: 'candidate@example.test', isEmailVerified: false },
}));

vi.mock('../../context/AuthContext', () => ({
  useAuth: () => ({
    user: mocks.user,
    loading: false,
    refreshUser: mocks.refreshUser,
    logout: mocks.logout,
  }),
}));

vi.mock('../../services/api', () => ({
  default: { post: mocks.post },
  getApiErrorMessage: (error, fallback) => error?.response?.data?.message || error?.message || fallback,
}));

function VerificationSuccessRoute() {
  const location = useLocation();
  return <p>{location.state?.verificationSuccess}</p>;
}

function renderVerification(path = '/verify-email', state = undefined) {
  return render(
    <MemoryRouter initialEntries={[state ? { pathname: path, state } : path]}>
      <Routes>
        <Route path="/verify-email" element={<VerifyEmailPage />} />
        <Route path="/dashboard" element={<VerificationSuccessRoute />} />
        <Route path="/login" element={<VerificationSuccessRoute />} />
      </Routes>
    </MemoryRouter>
  );
}

beforeEach(() => {
  mocks.post.mockReset();
  mocks.refreshUser.mockReset().mockResolvedValue(mocks.user);
  mocks.logout.mockReset();
  mocks.user.isEmailVerified = false;
});

describe('email verification page', () => {
  it('shows the registered email, inbox instructions, and resend control', () => {
    renderVerification();

    expect(screen.getByText('candidate@example.test')).toBeInTheDocument();
    expect(screen.getByText(/inbox and spam folder/i)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Resend Verification Email' })).toBeEnabled();
    expect(screen.getByRole('button', { name: 'Log out' })).toBeInTheDocument();
  });

  it('explains that registration succeeded when the initial verification email was not delivered', () => {
    renderVerification('/verify-email', {
      registrationNotice: {
        message:
          'Your account was created, but the verification email could not be delivered. Please log in and use Resend Verification Email to try again.',
        verificationEmailSent: false,
      },
    });

    expect(screen.getByRole('alert')).toHaveTextContent(/account was created/i);
    expect(screen.getByText(/first verification email was not delivered/i)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Resend Verification Email' })).toBeEnabled();
  });

  it('shows pending state, then a confirmed success and cooldown after resend', async () => {
    let resolveResend;
    mocks.post.mockReturnValue(
      new Promise((resolve) => {
        resolveResend = resolve;
      })
    );
    renderVerification();

    fireEvent.click(screen.getByRole('button', { name: 'Resend Verification Email' }));
    expect(screen.getByRole('button', { name: 'Resend Verification Email' })).toBeDisabled();

    resolveResend({ data: { message: 'Verification email has been resent.' } });

    expect(await screen.findByText('Verification email has been resent.')).toBeInTheDocument();
    expect(
      await screen.findByRole('button', { name: /Resend available in \d+s/ })
    ).toBeDisabled();
  });

  it('routes a successfully verified account to the dashboard with a success message', async () => {
    mocks.post.mockResolvedValue({ data: { message: 'Email verified successfully.' } });
    const verifiedUser = { ...mocks.user, isEmailVerified: true };
    mocks.refreshUser.mockResolvedValue(verifiedUser);

    renderVerification('/verify-email?token=valid-test-token');

    expect(await screen.findByText('Email verified successfully.')).toBeInTheDocument();
    await waitFor(() => expect(mocks.post).toHaveBeenCalledWith(
      '/auth/verify-email',
      { token: 'valid-test-token' }
    ));
  });

  it('shows a sanitized error when verification resend fails', async () => {
    mocks.post.mockRejectedValue({
      response: { status: 503, data: { message: 'Verification email could not be sent. Please try again later.' } },
    });
    renderVerification();

    fireEvent.click(screen.getByRole('button', { name: 'Resend Verification Email' }));

    expect(
      await screen.findByText('Verification email could not be sent. Please try again later.')
    ).toBeInTheDocument();
  });
});
