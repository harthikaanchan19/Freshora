import { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { Eye, EyeOff } from 'lucide-react';
import { useCustomerAuth } from '../../context/CustomerAuthContext';
import {
  normalizeIndianPhone,
  validateConfirmPassword,
  validateEmail,
  validateFullName,
  validateIndianPhone,
  validatePassword,
} from '../../lib/validation';

function FieldError({ message }) {
  if (!message) return null;
  return <p className="mt-1 text-[11px] font-medium text-red-700">{message}</p>;
}

export function CustomerLoginPage() {
  const { signIn } = useCustomerAuth();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPwd, setShowPwd] = useState(false);
  const [honeypot, setHoneypot] = useState('');
  const [fieldErrors, setFieldErrors] = useState({});
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');

    if (honeypot) return;

    const nextErrors = {
      email: validateEmail(email),
      password: password ? '' : 'Password is required.',
    };
    setFieldErrors(nextErrors);
    if (Object.values(nextErrors).some(Boolean)) return;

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
      <div className="rounded-3xl border border-[#E7E6DA] bg-white p-8 shadow-2xs">
        <h1 className="font-serif-store text-3xl text-[#193A22]">Welcome Back</h1>
        <p className="mt-1 text-sm text-[#6C7167]">Sign in to your FRESHORA account.</p>

        {error && <p className="mt-4 rounded-xl bg-red-50 p-3 text-xs text-red-800">{error}</p>}

        <form onSubmit={handleSubmit} noValidate className="mt-5 space-y-4">
          <div>
            <label className="block text-xs font-semibold text-[#6C7167]">Email *</label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => {
                const v = e.target.value;
                setEmail(v);
                setFieldErrors((p) => ({ ...p, email: validateEmail(v) }));
              }}
              className="mt-1 h-11 w-full rounded-xl border border-[#E7E6DA] px-3 text-sm focus:border-[#254C2B] focus:outline-none"
            />
            <FieldError message={fieldErrors.email} />
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#6C7167]">Password *</label>
            <div className="relative mt-1">
              <input
                type={showPwd ? 'text' : 'password'}
                required
                value={password}
                onChange={(e) => {
                  const v = e.target.value;
                  setPassword(v);
                  setFieldErrors((p) => ({ ...p, password: v ? '' : 'Password is required.' }));
                }}
                className="h-11 w-full rounded-xl border border-[#E7E6DA] pr-10 pl-3 text-sm focus:border-[#254C2B] focus:outline-none"
              />
              <button
                type="button"
                onClick={() => setShowPwd((v) => !v)}
                aria-label={showPwd ? 'Hide password' : 'Show password'}
                className="absolute inset-y-0 right-3 flex items-center text-[#6C7167]"
              >
                {showPwd ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
            <FieldError message={fieldErrors.password} />
          </div>

          <input
            type="text"
            tabIndex={-1}
            autoComplete="off"
            aria-hidden="true"
            value={honeypot}
            onChange={(e) => setHoneypot(e.target.value)}
            className="hidden"
          />

          <button
            type="submit"
            disabled={loading}
            className="h-11 w-full rounded-full bg-[#254C2B] text-sm font-semibold text-white transition-colors hover:bg-[#193A22] disabled:opacity-60"
          >
            {loading ? 'Signing in...' : 'Sign In'}
          </button>
        </form>

        <div className="mt-5 flex items-center justify-between text-xs text-[#6C7167]">
          <Link to="/forgot-password" className="hover:underline">
            Forgot password?
          </Link>
          <Link to="/register" className="font-semibold text-[#254C2B] hover:underline">
            Create account
          </Link>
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
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPwd, setShowPwd] = useState(false);
  const [honeypot, setHoneypot] = useState('');
  const [fieldErrors, setFieldErrors] = useState({});
  const [error, setError] = useState('');
  const [msg, setMsg] = useState('');
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    setMsg('');

    if (honeypot) return;

    const nextErrors = {
      fullName: validateFullName(fullName),
      email: validateEmail(email),
      phone: validateIndianPhone(phone, { required: true }),
      password: validatePassword(password),
      confirmPassword: validateConfirmPassword(password, confirmPassword),
    };
    setFieldErrors(nextErrors);
    if (Object.values(nextErrors).some(Boolean)) return;

    setLoading(true);
    try {
      const cleanEmail = email.trim();
      const res = await signUp({
        fullName: fullName.trim(),
        email: cleanEmail,
        phone: normalizeIndianPhone(phone),
        password,
      });
      if (res.session) {
        setMsg('Account created successfully! Welcome to FRESHORA.');
        setTimeout(() => {
          navigate(searchParams.get('redirect') || '/account', { replace: true });
        }, 700);
      } else {
        setError(
          'Account was created, but Supabase Auth still requires email confirmation. Disable "Confirm email" in Supabase Dashboard → Authentication → Providers → Email to enable instant sign-in.'
        );
      }
    } catch (err) {
      setError(err.message || 'Registration failed');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="mx-auto max-w-md px-4 py-14">
      <div className="rounded-3xl border border-[#E7E6DA] bg-white p-8 shadow-2xs">
        <h1 className="font-serif-store text-3xl text-[#193A22]">Create Account</h1>
        <p className="mt-1 text-sm text-[#6C7167]">Join FRESHORA for faster checkout and order tracking.</p>

        {error && <p className="mt-4 rounded-xl bg-red-50 p-3 text-xs text-red-800">{error}</p>}
        {msg && <p className="mt-4 rounded-xl bg-[#EEF2E5] p-3 text-xs text-[#193A22]">{msg}</p>}

        <form onSubmit={handleSubmit} noValidate className="mt-5 space-y-4">
          <div>
            <label className="block text-xs font-semibold text-[#6C7167]">Full Name *</label>
            <input
              type="text"
              required
              placeholder="e.g., Aarav Sharma"
              value={fullName}
              onChange={(e) => {
                const v = e.target.value;
                setFullName(v);
                setFieldErrors((p) => ({ ...p, fullName: validateFullName(v) }));
              }}
              className="mt-1 h-11 w-full rounded-xl border border-[#E7E6DA] px-3 text-sm focus:border-[#254C2B] focus:outline-none"
            />
            <FieldError message={fieldErrors.fullName} />
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#6C7167]">Email *</label>
            <input
              type="email"
              required
              placeholder="you@example.com"
              value={email}
              onChange={(e) => {
                const v = e.target.value;
                setEmail(v);
                setFieldErrors((p) => ({ ...p, email: validateEmail(v) }));
              }}
              className="mt-1 h-11 w-full rounded-xl border border-[#E7E6DA] px-3 text-sm focus:border-[#254C2B] focus:outline-none"
            />
            <FieldError message={fieldErrors.email} />
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#6C7167]">Mobile Number (10-digit Indian) *</label>
            <input
              type="tel"
              required
              placeholder="9876543210"
              value={phone}
              onChange={(e) => {
                const v = e.target.value;
                setPhone(v);
                setFieldErrors((p) => ({ ...p, phone: validateIndianPhone(v, { required: true }) }));
              }}
              className="mt-1 h-11 w-full rounded-xl border border-[#E7E6DA] px-3 text-sm focus:border-[#254C2B] focus:outline-none"
            />
            <FieldError message={fieldErrors.phone} />
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#6C7167]">
              Password (min 8 chars, upper, lower, number &amp; symbol) *
            </label>
            <div className="relative mt-1">
              <input
                type={showPwd ? 'text' : 'password'}
                required
                value={password}
                onChange={(e) => {
                  const v = e.target.value;
                  setPassword(v);
                  setFieldErrors((p) => ({
                    ...p,
                    password: validatePassword(v),
                    confirmPassword: confirmPassword ? validateConfirmPassword(v, confirmPassword) : p.confirmPassword,
                  }));
                }}
                className="h-11 w-full rounded-xl border border-[#E7E6DA] pr-10 pl-3 text-sm focus:border-[#254C2B] focus:outline-none"
              />
              <button
                type="button"
                onClick={() => setShowPwd((v) => !v)}
                aria-label={showPwd ? 'Hide password' : 'Show password'}
                className="absolute inset-y-0 right-3 flex items-center text-[#6C7167]"
              >
                {showPwd ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
            <FieldError message={fieldErrors.password} />
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#6C7167]">Confirm Password *</label>
            <input
              type="password"
              required
              value={confirmPassword}
              onChange={(e) => {
                const v = e.target.value;
                setConfirmPassword(v);
                setFieldErrors((p) => ({ ...p, confirmPassword: validateConfirmPassword(password, v) }));
              }}
              className="mt-1 h-11 w-full rounded-xl border border-[#E7E6DA] px-3 text-sm focus:border-[#254C2B] focus:outline-none"
            />
            <FieldError message={fieldErrors.confirmPassword} />
          </div>

          <input
            type="text"
            tabIndex={-1}
            autoComplete="off"
            aria-hidden="true"
            value={honeypot}
            onChange={(e) => setHoneypot(e.target.value)}
            className="hidden"
          />

          <button
            type="submit"
            disabled={loading}
            className="h-11 w-full rounded-full bg-[#254C2B] text-sm font-semibold text-white transition-colors hover:bg-[#193A22] disabled:opacity-60"
          >
            {loading ? 'Creating...' : 'Register'}
          </button>
        </form>

        <p className="mt-5 text-center text-xs text-[#6C7167]">
          Already have an account?{' '}
          <Link to="/login" className="font-semibold text-[#254C2B] hover:underline">
            Sign In
          </Link>
        </p>
      </div>
    </div>
  );
}

export function ForgotPasswordPage() {
  const { sendPasswordReset } = useCustomerAuth();
  const [email, setEmail] = useState('');
  const [fieldError, setFieldError] = useState('');
  const [msg, setMsg] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e) {
    e.preventDefault();
    setMsg('');
    setError('');
    const errMsg = validateEmail(email);
    setFieldError(errMsg);
    if (errMsg) return;

    setLoading(true);
    try {
      await sendPasswordReset(email.trim());
      setMsg('Password reset link sent if an account exists for that email.');
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="mx-auto max-w-md px-4 py-14">
      <div className="rounded-3xl border border-[#E7E6DA] bg-white p-8 shadow-2xs">
        <h1 className="font-serif-store text-2xl text-[#193A22]">Reset Password</h1>
        <p className="mt-1 text-sm text-[#6C7167]">Enter your email to receive a recovery link.</p>
        {msg && <p className="mt-4 rounded-xl bg-[#EEF2E5] p-3 text-xs text-[#193A22]">{msg}</p>}
        {error && <p className="mt-4 rounded-xl bg-red-50 p-3 text-xs text-red-800">{error}</p>}
        <form onSubmit={handleSubmit} noValidate className="mt-5 space-y-4">
          <div>
            <input
              type="email"
              required
              placeholder="Email address"
              value={email}
              onChange={(e) => {
                setEmail(e.target.value);
                setFieldError(validateEmail(e.target.value));
              }}
              className="h-11 w-full rounded-xl border border-[#E7E6DA] px-3 text-sm focus:border-[#254C2B] focus:outline-none"
            />
            <FieldError message={fieldError} />
          </div>
          <button
            type="submit"
            disabled={loading}
            className="h-11 w-full rounded-full bg-[#254C2B] text-sm font-semibold text-white hover:bg-[#193A22] disabled:opacity-60"
          >
            {loading ? 'Sending...' : 'Send Reset Link'}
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
  const [confirmPassword, setConfirmPassword] = useState('');
  const [fieldErrors, setFieldErrors] = useState({});
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    const nextErrors = {
      password: validatePassword(password),
      confirmPassword: validateConfirmPassword(password, confirmPassword),
    };
    setFieldErrors(nextErrors);
    if (Object.values(nextErrors).some(Boolean)) return;

    setLoading(true);
    try {
      await updatePassword(password);
      navigate('/account', { replace: true });
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="mx-auto max-w-md px-4 py-14">
      <div className="rounded-3xl border border-[#E7E6DA] bg-white p-8 shadow-2xs">
        <h1 className="font-serif-store text-2xl text-[#193A22]">Set New Password</h1>
        {error && <p className="mt-4 rounded-xl bg-red-50 p-3 text-xs text-red-800">{error}</p>}
        <form onSubmit={handleSubmit} noValidate className="mt-5 space-y-4">
          <div>
            <input
              type="password"
              required
              placeholder="New password (min 8 chars, upper, lower, number & symbol)"
              value={password}
              onChange={(e) => {
                const v = e.target.value;
                setPassword(v);
                setFieldErrors((p) => ({
                  ...p,
                  password: validatePassword(v),
                  confirmPassword: confirmPassword ? validateConfirmPassword(v, confirmPassword) : p.confirmPassword,
                }));
              }}
              className="h-11 w-full rounded-xl border border-[#E7E6DA] px-3 text-sm focus:border-[#254C2B] focus:outline-none"
            />
            <FieldError message={fieldErrors.password} />
          </div>
          <div>
            <input
              type="password"
              required
              placeholder="Confirm new password"
              value={confirmPassword}
              onChange={(e) => {
                const v = e.target.value;
                setConfirmPassword(v);
                setFieldErrors((p) => ({ ...p, confirmPassword: validateConfirmPassword(password, v) }));
              }}
              className="h-11 w-full rounded-xl border border-[#E7E6DA] px-3 text-sm focus:border-[#254C2B] focus:outline-none"
            />
            <FieldError message={fieldErrors.confirmPassword} />
          </div>
          <button
            type="submit"
            disabled={loading}
            className="h-11 w-full rounded-full bg-[#254C2B] text-sm font-semibold text-white hover:bg-[#193A22] disabled:opacity-60"
          >
            {loading ? 'Updating...' : 'Update Password'}
          </button>
        </form>
      </div>
    </div>
  );
}
