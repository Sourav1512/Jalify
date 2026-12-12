import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Card } from '../../components/ui/Card';
import { Input } from '../../components/ui/Input';
import { Button } from '../../components/ui/Button';
import { Alert } from '../../components/ui/Alert';
import { JalifyLogo } from '../../components/ui/JalifyLogo';
import { useAuth } from '../../context/AuthContext';
import { getApiErrorMessage } from '../../services/api';

const loginSchema = z.object({
  email: z.string().email('Enter a valid email address'),
  password: z.string().min(1, 'Password is required'),
});

export function LoginPage() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [serverError, setServerError] = useState('');

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm({ resolver: zodResolver(loginSchema) });

  const onSubmit = async (values) => {
    setServerError('');
    try {
      const loggedIn = await login(values);
      if (loggedIn.role === 'candidate' && !loggedIn.isEmailVerified) {
        navigate('/verify-email', { replace: true });
        return;
      }
      const from = location.state?.from?.pathname;
      if (from && from !== '/login') {
        navigate(from, { replace: true });
      } else {
        navigate(loggedIn.role === 'admin' ? '/admin' : '/dashboard', { replace: true });
      }
    } catch (err) {
      setServerError(getApiErrorMessage(err));
    }
  };

  return (
    <div className="min-h-[calc(100vh-8rem)] flex items-center justify-center px-4 py-12 bg-[#F7F8FA]">
      <div className="w-full max-w-md space-y-6">
        <div className="text-center space-y-2">
          <div className="flex justify-center">
            <JalifyLogo showTagline />
          </div>
          <h1 className="text-2xl font-bold text-[#171A21] pt-2">Sign in to your account</h1>
          <p className="text-sm text-[#687385]">
            Access your internship application, payment status, and aptitude assessment.
          </p>
        </div>

        <Card>
          <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
            {location.state?.verificationSuccess && (
              <Alert variant="success">{location.state.verificationSuccess}</Alert>
            )}
            {serverError && <Alert variant="error">{serverError}</Alert>}

            <Input
              label="Email Address"
              type="email"
              required
              autoComplete="email"
              placeholder="you@example.com"
              error={errors.email?.message}
              {...register('email')}
            />

            <div className="space-y-1">
              <Input
                label="Password"
                type="password"
                required
                autoComplete="current-password"
                placeholder="Enter your password"
                error={errors.password?.message}
                {...register('password')}
              />
              <div className="text-right">
                <Link
                  to="/forgot-password"
                  className="text-xs font-medium text-[#315EAA] hover:underline"
                >
                  Forgot password?
                </Link>
              </div>
            </div>

            <Button type="submit" className="w-full" loading={isSubmitting}>
              Sign In
            </Button>
          </form>
        </Card>

        <p className="text-center text-sm text-[#687385]">
          New to Jalify?{' '}
          <Link to="/register" className="font-medium text-[#315EAA] hover:underline">
            Create a candidate account
          </Link>
        </p>
      </div>
    </div>
  );
}

export default LoginPage;
