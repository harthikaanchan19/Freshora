import { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { useCustomerAuth } from '../../context/CustomerAuthContext';

export function CustomerLoginPage() {
  const { signIn } = useCustomerAuth();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      await signIn(email.trim(), password);
      navigate(searchParams.get('redirect') || '/account', { replace: true });
    } catch (err) {
      setError(err.message || 'Sign in failed');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="mx-auto max-w-md px-4 py-14">
      <div className="rounded-3xl border border-[#E7E6DA] bg-white p-8">
        <h1 className="font-serif-store text-3xl text-[#193A22]">Welcome Back</h1>
        <p className="mt-1 text-sm text-[#6C7167]">Sign in to your FRESHORA account.</p>

        {error && <p className="mt-4 rounded-xl bg-red-50 p-3 text-xs text-red-800">{error}</p>}

        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          <div>
            <label className="block text-xs font-semibold text-[#6C7167]">Email</label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="mt-1 h-11 w-full rounded-xl border border-[#E7E6DA] px-3 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-[#6C7167]">Password</label>
            <input
              type="password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="mt-1 h-11 w-full rounded-xl border border-[#E7E6DA] px-3 text-sm"
            />
          </div>
          <button
            type="submit"
            disabled={loading}
            className="h-11 w-full rounded-full bg-[#254C2B] text-sm font-semibold text-white hover:bg-[#193A22]"
          >
            {loading ? 'Signing in...' : 'Sign In'}
          </button>
        </form>

        <div className="mt-5 flex items-center justify-between text-xs text-[#6C7167]">
          <Link to="/forgot-password" className="hover:underline">Forgot password?</Link>
          <Link to="/register" className="font-semibold text-[#254C2B] hover:underline">Create account</Link>
        </div>
      </div>
    </div>
  );
}

export function CustomerRegisterPage() {
  const { signUp } = useCustomerAuth();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [msg, setMsg] = useState('');
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    setMsg('');
    setLoading(true);
    try {
      const res = await signUp({ fullName: fullName.trim(), email: email.trim(), password });
      if (res.session) {
        navigate(searchParams.get('redirect') || '/account', { replace: true });
      } else {
        setMsg('Account created! Please check your email to verify your account before signing in.');
      }
    } catch (err) {
      setError(err.message || 'Registration failed');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="mx-auto max-w-md px-4 py-14">
      <div className="rounded-3xl border border-[#E7E6DA] bg-white p-8">
        <h1 className="font-serif-store text-3xl text-[#193A22]">Create Account</h1>
        <p className="mt-1 text-sm text-[#6C7167]">Join FRESHORA for faster checkout and order tracking.</p>

        {error && <p className="mt-4 rounded-xl bg-red-50 p-3 text-xs text-red-800">{error}</p>}
        {msg && <p className="mt-4 rounded-xl bg-[#EEF2E5] p-3 text-xs text-[#193A22]">{msg}</p>}

        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          <div>
            <label className="block text-xs font-semibold text-[#6C7167]">Full Name</label>
            <input
              type="text"
              required
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              className="mt-1 h-11 w-full rounded-xl border border-[#E7E6DA] px-3 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-[#6C7167]">Email</label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="mt-1 h-11 w-full rounded-xl border border-[#E7E6DA] px-3 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-[#6C7167]">Password (min 6 chars)</label>
            <input
              type="password"
              required
              minLength={6}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="mt-1 h-11 w-full rounded-xl border border-[#E7E6DA] px-3 text-sm"
            />
          </div>
          <button
            type="submit"
            disabled={loading}
            className="h-11 w-full rounded-full bg-[#254C2B] text-sm font-semibold text-white hover:bg-[#193A22]"
          >
            {loading ? 'Creating...' : 'Register'}
          </button>
        </form>

        <p className="mt-5 text-center text-xs text-[#6C7167]">
          Already have an account?{' '}
          <Link to="/login" className="font-semibold text-[#254C2B] hover:underline">Sign In</Link>
        </p>
      </div>
    </div>
  );
}

export function ForgotPasswordPage() {
  const { sendPasswordReset } = useCustomerAuth();
  const [email, setEmail] = useState('');
  const [msg, setMsg] = useState('');
  const [error, setError] = useState('');

  async function handleSubmit(e) {
    e.preventDefault();
    setMsg('');
    setError('');
    try {
      await sendPasswordReset(email.trim());
      setMsg('Password reset link sent if an account exists for that email.');
    } catch (err) {
      setError(err.message);
    }
  }

  return (
    <div className="mx-auto max-w-md px-4 py-14">
      <div className="rounded-3xl border border-[#E7E6DA] bg-white p-8">
        <h1 className="font-serif-store text-2xl text-[#193A22]">Reset Password</h1>
        <p className="mt-1 text-sm text-[#6C7167]">Enter your email to receive a recovery link.</p>
        {msg && <p className="mt-4 rounded-xl bg-[#EEF2E5] p-3 text-xs text-[#193A22]">{msg}</p>}
        {error && <p className="mt-4 rounded-xl bg-red-50 p-3 text-xs text-red-800">{error}</p>}
        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          <input
            type="email"
            required
            placeholder="Email address"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="h-11 w-full rounded-xl border border-[#E7E6DA] px-3 text-sm"
          />
          <button type="submit" className="h-11 w-full rounded-full bg-[#254C2B] text-sm font-semibold text-white">
            Send Reset Link
          </button>
        </form>
      </div>
    </div>
  );
}

export function ResetPasswordPage() {
  const { updatePassword } = useCustomerAuth();
  const navigate = useNavigate();
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    try {
      await updatePassword(password);
      navigate('/account', { replace: true });
    } catch (err) {
      setError(err.message);
    }
  }

  return (
    <div className="mx-auto max-w-md px-4 py-14">
      <div className="rounded-3xl border border-[#E7E6DA] bg-white p-8">
        <h1 className="font-serif-store text-2xl text-[#193A22]">Set New Password</h1>
        {error && <p className="mt-4 rounded-xl bg-red-50 p-3 text-xs text-red-800">{error}</p>}
        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          <input
            type="password"
            required
            minLength={6}
            placeholder="New password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className="h-11 w-full rounded-xl border border-[#E7E6DA] px-3 text-sm"
          />
          <button type="submit" className="h-11 w-full rounded-full bg-[#254C2B] text-sm font-semibold text-white">
            Update Password
          </button>
        </form>
      </div>
    </div>
  );
}
