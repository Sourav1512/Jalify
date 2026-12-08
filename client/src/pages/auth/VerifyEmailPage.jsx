import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Card } from '../../components/ui/Card';
import { Alert } from '../../components/ui/Alert';
import { Button } from '../../components/ui/Button';
import api, { getApiErrorMessage } from '../../services/api';
import { useAuth } from '../../context/AuthContext';

export function VerifyEmailPage() {
  const [searchParams] = useSearchParams();
  const token = searchParams.get('token');
  const { refreshUser } = useAuth();
  const [status, setStatus] = useState({ loading: Boolean(token), success: '', error: '' });

  useEffect(() => {
    if (!token) {
      setStatus({ loading: false, success: '', error: 'Missing email verification token.' });
      return;
    }
    let mounted = true;
    (async () => {
      try {
        const res = await api.post('/auth/verify-email', { token });
        await refreshUser();
        if (mounted) {
          setStatus({
            loading: false,
            success: res.data?.message || 'Your email address has been verified.',
            error: '',
          });
        }
      } catch (err) {
        if (mounted) {
          setStatus({ loading: false, success: '', error: getApiErrorMessage(err) });
        }
      }
    })();
    return () => {
      mounted = false;
    };
  }, [token, refreshUser]);

  return (
    <div className="min-h-[calc(100vh-8rem)] flex items-center justify-center px-4 py-12 bg-[#F7F8FA]">
      <div className="w-full max-w-md">
        <Card className="space-y-4 text-center">
          <h1 className="text-xl font-bold text-[#171A21]">Email Verification</h1>
          {status.loading && <p className="text-sm text-[#687385]">Verifying your email...</p>}
          {status.success && <Alert variant="success">{status.success}</Alert>}
          {status.error && <Alert variant="error">{status.error}</Alert>}
          <div className="pt-2">
            <Link to="/dashboard">
              <Button className="w-full">Go to Candidate Dashboard</Button>
            </Link>
          </div>
        </Card>
      </div>
    </div>
  );
}

export default VerifyEmailPage;
