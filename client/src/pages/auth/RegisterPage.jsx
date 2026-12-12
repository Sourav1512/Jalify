import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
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

const registerSchema = z
  .object({
    name: z.string().trim().min(2, 'Full name must be at least 2 characters'),
    email: z.string().trim().email('Enter a valid email address'),
    password: z
      .string()
      .min(8, 'Password must be at least 8 characters')
      .regex(/[A-Za-z]/, 'Must contain at least one letter')
      .regex(/[0-9]/, 'Must contain at least one number'),
    confirmPassword: z.string(),
  })
  .refine((v) => v.password === v.confirmPassword, {
    path: ['confirmPassword'],
    message: 'Passwords do not match',
  });

export function RegisterPage() {
  const { register: registerAccount } = useAuth();
  const navigate = useNavigate();
  const [serverError, setServerError] = useState('');

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm({ resolver: zodResolver(registerSchema) });

  const onSubmit = async (values) => {
    setServerError('');
    try {
      const registration = await registerAccount({
        name: values.name,
        email: values.email,
        password: values.password,
      });
      navigate('/verify-email', {
        replace: true,
        state: {
          registrationNotice: {
            message: registration.message,
            verificationEmailSent: registration.verificationEmailSent,
          },
        },
      });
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
          <h1 className="text-2xl font-bold text-[#171A21] pt-2">Create candidate account</h1>
          <p className="text-sm text-[#687385]">
            Register to submit your Jalify internship application and track your progress.
          </p>
        </div>

        <Card>
          <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
            {serverError && <Alert variant="error">{serverError}</Alert>}

            <Input
              label="Full Name"
              required
              placeholder="Aarav Sharma"
              error={errors.name?.message}
              {...register('name')}
            />

            <Input
              label="Email Address"
              type="email"
              required
              placeholder="you@example.com"
              error={errors.email?.message}
              {...register('email')}
            />

            <Input
              label="Password"
              type="password"
              required
              helper="At least 8 characters with letters and numbers"
              placeholder="Create a strong password"
              error={errors.password?.message}
              {...register('password')}
            />

            <Input
              label="Confirm Password"
              type="password"
              required
              placeholder="Re-enter your password"
              error={errors.confirmPassword?.message}
              {...register('confirmPassword')}
            />

            <Button type="submit" className="w-full" loading={isSubmitting}>
              Create Account &amp; Continue
            </Button>
          </form>
        </Card>

        <p className="text-center text-sm text-[#687385]">
          Already registered?{' '}
          <Link to="/login" className="font-medium text-[#315EAA] hover:underline">
            Sign in
          </Link>
        </p>
      </div>
    </div>
  );
}

export default RegisterPage;
