import { useEffect, useRef, useState } from 'react';
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { Card } from '../../components/ui/Card';
import { Alert } from '../../components/ui/Alert';
import { Button } from '../../components/ui/Button';
import api, { getApiErrorMessage } from '../../services/api';
import { useAuth } from '../../context/AuthContext';

export function VerifyEmailPage() {
  const [searchParams] = useSearchParams();
  const token = searchParams.get('token');
  const location = useLocation();
  const navigate = useNavigate();
  const { user, loading: authLoading, refreshUser, logout } = useAuth();
  const [verificationStatus, setVerificationStatus] = useState({
    loading: Boolean(token),
    error: '',
  });
  const [resendStatus, setResendStatus] = useState(null);
  const [resending, setResending] = useState(false);
  const [cooldown, setCooldown] = useState(0);
  const [logoutError, setLogoutError] = useState('');
  const verificationStarted = useRef(false);
  const verificationSuccess = useRef('');
  const registrationNotice = location.state?.registrationNotice;

  useEffect(() => {
    if (cooldown <= 0) return undefined;
    const timer = setTimeout(() => setCooldown((value) => Math.max(0, value - 1)), 1000);
    return () => clearTimeout(timer);
  }, [cooldown]);

  useEffect(() => {
    if (authLoading) return;

    if (user?.role === 'admin') {
      navigate('/admin', { replace: true });
      return;
    }

    if (user?.isEmailVerified) {
      navigate('/dashboard', {
        replace: true,
        state: verificationSuccess.current
          ? { verificationSuccess: verificationSuccess.current }
          : undefined,
      });
      return;
    }

    if (verificationSuccess.current) {
      navigate('/login', {
        replace: true,
        state: { verificationSuccess: verificationSuccess.current },
      });
      return;
    }

    if (!token) {
      if (!user) navigate('/login', { replace: true });
      return;
    }

    if (verificationStarted.current) return;
    verificationStarted.current = true;
    let active = true;

    (async () => {
      try {
        setVerificationStatus({ loading: true, error: '' });
        const res = await api.post('/auth/verify-email', { token });
        verificationSuccess.current =
          res.data?.message || 'Your email address has been verified.';
        const verifiedUser = await refreshUser();
        if (active) {
          navigate(verifiedUser?.isEmailVerified ? '/dashboard' : '/login', {
            replace: true,
            state: { verificationSuccess: verificationSuccess.current },
          });
        }
      } catch (err) {
        if (active) {
          setVerificationStatus({
            loading: false,
            error: getApiErrorMessage(err, 'This verification link is invalid or has expired.'),
          });
        }
      }
    })();

    return () => {
      active = false;
    };
  }, [authLoading, navigate, refreshUser, token, user?.isEmailVerified]);

  const handleResend = async () => {
    if (resending || cooldown > 0) return;
    setResendStatus(null);
    setLogoutError('');
    setResending(true);
    setCooldown(60);

    try {
      const res = await api.post('/auth/resend-verification');
      const message = res.data?.message || 'Verification email sent. Check your inbox and spam folder.';
      if (res.data?.data?.isEmailVerified) {
        const refreshedUser = await refreshUser();
        if (refreshedUser?.isEmailVerified) {
          navigate('/dashboard', {
            replace: true,
            state: { verificationSuccess: message },
          });
          return;
        }
      }
      setResendStatus({ type: 'success', message });
    } catch (err) {
      setResendStatus({
        type: 'error',
        message: getApiErrorMessage(err, 'Unable to send a verification email. Please try again later.'),
      });
    } finally {
      setResending(false);
    }
  };

  const handleLogout = async () => {
    setLogoutError('');
    try {
      await logout();
      navigate('/login', { replace: true });
    } catch {
      setLogoutError('Could not log out. Check your connection and try again.');
    }
  };

  if (!token && authLoading && !user) {
    return (
      <div className="min-h-[calc(100vh-8rem)] flex items-center justify-center px-4 py-12 bg-[#F7F8FA]">
        <p className="text-sm text-[#687385]">Checking your account...</p>
      </div>
    );
  }

  if (!token && (!user || user.role === 'admin' || user.isEmailVerified)) return null;

  return (
    <div className="min-h-[calc(100vh-8rem)] flex items-center justify-center px-4 py-12 bg-[#F7F8FA]">
      <div className="w-full max-w-md">
        <Card className="space-y-4">
          <h1 className="text-xl font-bold text-[#171A21]">Verify your email address</h1>

          {token ? (
            <>
              {verificationStatus.loading && (
                <p className="text-sm text-[#687385]">Verifying your email...</p>
              )}
              {verificationStatus.error && (
                <Alert variant="error">{verificationStatus.error}</Alert>
              )}
              {verificationStatus.error && (
                <Link to="/login" className="text-sm font-medium text-[#315EAA] hover:underline">
                  Return to sign in
                </Link>
              )}
            </>
          ) : (
            <>
              <p className="text-sm text-[#687385]">
                Registered email: <strong className="text-[#171A21]">{user.email}</strong>
              </p>
              {registrationNotice?.message && (
                <Alert
                  variant={registrationNotice.verificationEmailSent === false ? 'error' : 'success'}
                >
                  {registrationNotice.message}
                </Alert>
              )}
              <p className="text-sm text-[#687385]">
                {registrationNotice?.verificationEmailSent === false
                  ? 'The first verification email was not delivered. Use the button below to retry, then check your inbox and spam folder.'
                  : 'Check your inbox and spam folder for the Jalify verification email. You must verify this address before accessing candidate features.'}
              </p>
              {resendStatus && (
                <Alert variant={resendStatus.type === 'success' ? 'success' : 'error'}>
                  {resendStatus.message}
                </Alert>
              )}
              {logoutError && <Alert variant="error">{logoutError}</Alert>}
              <div className="space-y-3 pt-2">
                <Button
                  type="button"
                  className="w-full"
                  loading={resending}
                  disabled={resending || cooldown > 0}
                  onClick={handleResend}
                >
                  {cooldown > 0 && !resending
                    ? `Resend available in ${cooldown}s`
                    : 'Resend Verification Email'}
                </Button>
                <Button
                  type="button"
                  variant="secondary"
                  className="w-full"
                  onClick={handleLogout}
                >
                  Log out
                </Button>
              </div>
            </>
          )}
        </Card>
      </div>
    </div>
  );
}

export default VerifyEmailPage;
