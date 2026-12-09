import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { Eye, EyeOff } from 'lucide-react';
import { post } from '@/lib/api';
import { useAuth } from '@/store/auth';
import Button from '@/components/ui/Button';

function Field({ label, error, ...props }) {
  const [show, setShow] = useState(false);
  const isPw = props.type === 'password';
  return (
    <label className="block text-sm">
      <span className="mb-1 block text-muted">{label}</span>
      <span className="relative block">
        <input
          {...props}
          type={isPw && show ? 'text' : props.type}
          aria-invalid={Boolean(error)}
          className={`w-full rounded-md border bg-surface-2 px-3 py-2 outline-none focus:border-accent ${error ? 'border-danger' : 'border-line'}`}
        />
        {isPw && (
          <button type="button" onClick={() => setShow((s) => !s)} className="absolute right-2 top-1/2 -translate-y-1/2 text-muted" aria-label={show ? 'Hide password' : 'Show password'}>
            {show ? <EyeOff size={16} /> : <Eye size={16} />}
          </button>
        )}
      </span>
      {error && <span className="mt-1 block text-xs text-danger">{error}</span>}
    </label>
  );
}

function validate(mode, v) {
  const e = {};
  if (mode === 'signup') {
    if (!/^[a-zA-Z0-9_]{3,20}$/.test(v.username)) e.username = '3–20 letters, numbers or _';
    if (!/^\S+@\S+\.\S+$/.test(v.email)) e.email = 'Enter a valid email';
    if (v.password.length < 8 || !/\d/.test(v.password) || !/[A-Za-z]/.test(v.password)) e.password = 'At least 8 characters with a letter and a number';
    if (v.password !== v.confirm) e.confirm = 'Passwords do not match';
  } else {
    if (!v.login.trim()) e.login = 'Required';
    if (!v.password) e.password = 'Required';
  }
  return e;
}

export default function Auth({ mode }) {
  const [v, setV] = useState({ username: '', email: '', login: '', password: '', confirm: '' });
  const [errors, setErrors] = useState({});
  const [serverError, setServerError] = useState('');
  const [busy, setBusy] = useState(false);
  const setSession = useAuth((s) => s.setSession);
  const navigate = useNavigate();
  const loc = useLocation();
  const set = (k) => (e) => setV((s) => ({ ...s, [k]: e.target.value }));

  async function submit(e) {
    e.preventDefault();
    const errs = validate(mode, v);
    setErrors(errs);
    setServerError('');
    if (Object.keys(errs).length) return;
    setBusy(true);
    try {
      const body = mode === 'signup' ? { username: v.username, email: v.email, password: v.password } : { login: v.login, password: v.password };
      const data = await post(mode === 'signup' ? '/auth/register' : '/auth/login', body);
      setSession(data.token, data.user);
      navigate(loc.state?.from ?? '/', { replace: true });
    } catch (err) {
      if (err.details) setErrors(Object.fromEntries(err.details.map((d) => [d.path, d.message])));
      setServerError(err.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="mx-auto mt-8 max-w-sm rounded-xl border border-line bg-surface p-6">
      <h1 className="mb-1 text-2xl font-bold">{mode === 'signup' ? 'Create your account' : 'Welcome back'}</h1>
      <p className="mb-5 text-sm text-muted">Everyone starts at 1200 in bullet, blitz and rapid.</p>
      <form onSubmit={submit} className="space-y-3" noValidate>
        {mode === 'signup' ? (
          <>
            <Field label="Username" value={v.username} onChange={set('username')} error={errors.username} autoComplete="username" />
            <Field label="Email" type="email" value={v.email} onChange={set('email')} error={errors.email} autoComplete="email" />
          </>
        ) : (
          <Field label="Email or username" value={v.login} onChange={set('login')} error={errors.login} autoComplete="username" />
        )}
        <Field label="Password" type="password" value={v.password} onChange={set('password')} error={errors.password} autoComplete={mode === 'signup' ? 'new-password' : 'current-password'} />
        {mode === 'signup' && <Field label="Confirm password" type="password" value={v.confirm} onChange={set('confirm')} error={errors.confirm} autoComplete="new-password" />}
        {serverError && <p className="rounded-md bg-danger/15 p-2 text-sm text-danger" role="alert">{serverError}</p>}
        <Button type="submit" disabled={busy} className="w-full">{busy ? 'Please wait…' : mode === 'signup' ? 'Sign up' : 'Log in'}</Button>
      </form>
      <p className="mt-4 text-center text-sm text-muted">
        {mode === 'signup' ? <>Have an account? <Link className="text-accent" to="/login">Log in</Link></> : <>New here? <Link className="text-accent" to="/signup">Create an account</Link></>}
      </p>
      {mode === 'login' && <p className="mt-3 text-center text-xs text-muted">Demo: riya@demo.com / Riya@1234 · admin@demo.com / Admin@123</p>}
    </div>
  );
}
