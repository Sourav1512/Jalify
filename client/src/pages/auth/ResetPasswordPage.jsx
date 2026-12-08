import { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Card } from '../../components/ui/Card';
import { Input } from '../../components/ui/Input';
import { Button } from '../../components/ui/Button';
import { Alert } from '../../components/ui/Alert';
import api, { getApiErrorMessage } from '../../services/api';

export function ResetPasswordPage() {
  const [searchParams] = useSearchParams();
  const token = searchParams.get('token') || '';
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [state, setState] = useState({ loading: false, success: '', error: '' });

  const onSubmit = async (e) => {
    e.preventDefault();
    if (password !== confirm) {
      setState({ loading: false, success: '', error: 'Passwords do not match.' });
      return;
    }
    setState({ loading: true, success: '', error: '' });
    try {
      const res = await api.post('/auth/reset-password', { token, password });
      setState({
        loading: false,
        success: res.data?.message || 'Password updated successfully.',
        error: '',
      });
    } catch (err) {
      setState({ loading: false, success: '', error: getApiErrorMessage(err) });
    }
  };

  return (
    <div className="min-h-[calc(100vh-8rem)] flex items-center justify-center px-4 py-12 bg-[#F7F8FA]">
      <div className="w-full max-w-md space-y-6">
        <div className="text-center space-y-1">
          <h1 className="text-2xl font-bold text-[#171A21]">Set a new password</h1>
          <p className="text-sm text-[#687385]">Choose a strong password for your Jalify account.</p>
        </div>
        <Card>
          {!token ? (
            <Alert variant="error">Missing password reset token. Please request a new reset link.</Alert>
          ) : (
            <form onSubmit={onSubmit} className="space-y-4">
              {state.success && <Alert variant="success">{state.success}</Alert>}
              {state.error && <Alert variant="error">{state.error}</Alert>}

              <Input
                label="New Password"
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                helper="Minimum 8 characters with letters and numbers"
              />
              <Input
                label="Confirm New Password"
                type="password"
                required
                value={confirm}
                onChange={(e) => setConfirm(e.target.value)}
              />
              <Button type="submit" className="w-full" loading={state.loading}>
                Update Password
              </Button>
            </form>
          )}
        </Card>
        <p className="text-center text-sm">
          <Link to="/login" className="text-[#315EAA] hover:underline">
            Return to sign in
          </Link>
        </p>
      </div>
    </div>
  );
}

export default ResetPasswordPage;
