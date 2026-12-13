import { useState } from 'react';
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { Ticket } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { Alert } from '../components/ui/Alert';
import { Button } from '../components/ui/Button';
import { Input, PasswordInput } from '../components/ui/Input';
import { extractErrorMessage } from '../utils/format';

const loginSchema = z.object({
  email: z.string().trim().email('Please enter a valid email address'),
  password: z.string().min(1, 'Password is required'),
});

type LoginFormValues = z.infer<typeof loginSchema>;

export function LoginPage() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [searchParams] = useSearchParams();
  const [apiError, setApiError] = useState<string | null>(null);

  const registeredSuccess = searchParams.get('registered') === '1';
  const fromPath = (location.state as { from?: string } | null)?.from;

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<LoginFormValues>({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: '', password: '' },
  });

  const onSubmit = async (values: LoginFormValues) => {
    setApiError(null);
    try {
      const user = await login(values);
      if (fromPath) {
        navigate(fromPath, { replace: true });
      } else if (user.role === 'ADMIN') {
        navigate('/admin', { replace: true });
      } else {
        navigate('/', { replace: true });
      }
    } catch (err) {
      setApiError(extractErrorMessage(err, 'Invalid email or password'));
    }
  };

  return (
    <div className="flex min-h-[calc(100vh-9rem)] items-center justify-center px-4 py-12">
      <div className="w-full max-w-md overflow-hidden rounded-2xl border border-slate-200/80 bg-white/90 backdrop-blur-md shadow-[0_20px_50px_rgba(79,70,229,0.12)] dark:border-white/10 dark:bg-slate-900/85 dark:shadow-[0_20px_50px_rgba(0,0,0,0.5)]">
        <div
          className="h-1.5 w-full bg-gradient-to-r from-indigo-600 via-violet-600 to-fuchsia-600"
          aria-hidden="true"
        />
        <div className="border-b border-slate-100 px-6 py-6 text-center text-slate-900 dark:border-white/10 dark:text-white">
          <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br from-indigo-600 via-violet-600 to-fuchsia-600 text-white shadow-lg shadow-indigo-500/30">
            <Ticket className="h-6 w-6" aria-hidden="true" />
          </div>
          <h1 className="font-display text-2xl font-bold">Welcome back</h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Sign in to pick your seats and manage your passes.
          </p>
        </div>

        <div className="space-y-4 p-6 sm:p-8">
          {registeredSuccess && (
            <Alert tone="success">Account created successfully. Please log in to continue.</Alert>
          )}
          {apiError && <Alert tone="error">{apiError}</Alert>}

          <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
            <Input
              label="Email"
              type="email"
              autoComplete="email"
              placeholder="you@example.com"
              error={errors.email?.message}
              {...register('email')}
            />
            <PasswordInput
              label="Password"
              autoComplete="current-password"
              placeholder="Enter your password"
              error={errors.password?.message}
              {...register('password')}
            />
            <Button type="submit" className="w-full" size="lg" isLoading={isSubmitting}>
              Log in
            </Button>
          </form>

          <p className="pt-2 text-center text-sm text-slate-600 dark:text-slate-400">
            Don&apos;t have an account?{' '}
            <Link
              to="/register"
              className="font-semibold text-indigo-600 hover:text-indigo-700 dark:text-indigo-400"
            >
              Create an account
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}
