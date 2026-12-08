import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Card } from '../../components/ui/Card';
import { Input } from '../../components/ui/Input';
import { Button } from '../../components/ui/Button';
import { Alert } from '../../components/ui/Alert';
import api, { getApiErrorMessage } from '../../services/api';

export function ForgotPasswordPage() {
  const [email, setEmail] = useState('');
  const [state, setState] = useState({ loading: false, success: '', error: '' });

  const onSubmit = async (e) => {
    e.preventDefault();
    setState({ loading: true, success: '', error: '' });
    try {
      const res = await api.post('/auth/forgot-password', { email });
      setState({
        loading: false,
        success: res.data?.message || 'Password reset instructions sent if the email exists.',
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
          <h1 className="text-2xl font-bold text-[#171A21]">Reset your password</h1>
          <p className="text-sm text-[#687385]">
            Enter the email address associated with your Jalify account.
          </p>
        </div>
        <Card>
          <form onSubmit={onSubmit} className="space-y-4">
            {state.success && <Alert variant="success">{state.success}</Alert>}
            {state.error && <Alert variant="error">{state.error}</Alert>}

            <Input
              label="Email Address"
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
            />
            <Button type="submit" className="w-full" loading={state.loading}>
              Send Reset Link
            </Button>
          </form>
        </Card>
        <p className="text-center text-sm">
          <Link to="/login" className="text-[#315EAA] hover:underline">
            Back to login
          </Link>
        </p>
      </div>
    </div>
  );
}

export default ForgotPasswordPage;
