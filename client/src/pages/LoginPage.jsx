import { useState } from 'react';
import { Eye, EyeOff, Lock } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { Button, Card, InlineAlert, Input } from '../components/UI';

export default function LoginPage() {
  const { signIn, authError, isConfigured } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      await signIn(email.trim(), password);
    } catch (err) {
      setError(err.message || 'Sign in failed');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-warm-cream p-4">
      <div className="w-full max-w-md space-y-6">
        <div className="text-center">
          <div className="inline-flex items-center justify-center rounded-2xl border border-soft-border bg-soft-white px-5 py-3 shadow-xs">
            <img src="/logo.png" alt="FRESHORA" className="h-11 w-auto max-w-[190px] object-contain" />
          </div>
          <h1 className="mt-4 text-2xl font-semibold tracking-tight text-heading-ink">Admin Portal</h1>
          <p className="mt-1 text-sm text-muted-text">Fresh Juice. Real Goodness.</p>
        </div>

        <Card className="p-6">
          {!isConfigured && (
            <div className="mb-4">
              <InlineAlert
                type="error"
                message="Supabase client is not configured. Add real VITE_SUPABASE_URL and VITE_SUPABASE_PUBLISHABLE_KEY values to client/.env."
              />
            </div>
          )}

          {(error || authError) && (
            <div className="mb-4">
              <InlineAlert type="error" message={error || authError} />
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <Input
              id="email"
              label="Admin Email"
              type="email"
              required
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="owner@freshora.example"
            />

            <div className="space-y-1.5">
              <label htmlFor="password" className="block text-sm font-medium text-charcoal">
                Password
              </label>
              <div className="relative">
                <input
                  id="password"
                  type={showPassword ? 'text' : 'password'}
                  required
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="h-10 w-full rounded-lg border border-soft-border bg-soft-white pr-10 pl-3 text-sm text-charcoal focus:border-forest-green focus:outline-none focus:ring-2 focus:ring-forest-green/20"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  className="absolute inset-y-0 right-2 flex items-center text-muted-text hover:text-charcoal"
                >
                  {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>

            <Button type="submit" className="w-full" loading={submitting} disabled={!isConfigured}>
              <Lock className="h-4 w-4" />
              Sign In to Admin Panel
            </Button>
          </form>

          <p className="mt-4 text-center text-xs text-muted-text">
            Restricted to authorized FRESHORA administrators. Public registration is disabled.
          </p>
        </Card>
      </div>
    </div>
  );
}
