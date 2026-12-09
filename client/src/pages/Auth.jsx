import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { post } from '@/lib/api';
import { useAuth } from '@/store/auth';
import { sounds } from '@/lib/sounds';
import RealmBackdrop from '@/components/realm/RealmBackdrop';
import { PieceStatue } from '@/components/board/PieceIcon';

function Field({ id, label, error, ...props }) {
  const [show, setShow] = useState(false);
  const isPw = props.type === 'password';
  return (
    <div>
      <label htmlFor={id} className="mb-1.5 mt-5 block text-xs tracking-wider text-accent">{label}</label>
      <div className="flex gap-1.5">
        <input id={id} {...props} type={isPw && show ? 'text' : props.type} aria-invalid={Boolean(error)} aria-describedby={error ? `${id}-err` : undefined} className={`realm-input ${error ? '!border-danger' : ''}`} />
        {isPw && (
          <button type="button" onClick={() => setShow((s) => !s)} className="cursor-pointer border-b border-sage px-2 text-xs text-muted hover:text-white" aria-label={show ? 'Hide password' : 'Show password'}>
            {show ? 'Hide' : 'Show'}
          </button>
        )}
      </div>
      {error && <span id={`${id}-err`} className="mt-1 block text-xs text-danger">{error}</span>}
    </div>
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

/** "The Gateway": login / signup. */
export default function Auth({ mode }) {
  const [v, setV] = useState({ username: '', email: '', login: '', password: '', confirm: '' });
  const [errors, setErrors] = useState({});
  const [serverError, setServerError] = useState('');
  const [busy, setBusy] = useState(false);
  const [flash, setFlash] = useState(false);
  const setSession = useAuth((s) => s.setSession);
  const navigate = useNavigate();
  const loc = useLocation();
  const set = (k) => (e) => setV((s) => ({ ...s, [k]: e.target.value }));
  const signup = mode === 'signup';

  async function submit(e) {
    e.preventDefault();
    const errs = validate(mode, v);
    setErrors(errs);
    setServerError('');
    if (Object.keys(errs).length) return;
    setBusy(true);
    try {
      const body = signup ? { username: v.username, email: v.email, password: v.password } : { login: v.login, password: v.password };
      const data = await post(signup ? '/auth/register' : '/auth/login', body);
      setFlash(true);
      sounds.gate();
      setTimeout(() => {
        setSession(data.token, data.user);
        navigate(loc.state?.from ?? '/', { replace: true });
      }, 450);
    } catch (err) {
      if (err.details) setErrors(Object.fromEntries(err.details.map((d) => [d.path, d.message])));
      setServerError(err.message);
      setBusy(false);
    }
  }

  return (
    <div className="grid min-h-svh grid-cols-1 md:grid-cols-[1.2fr_1fr]" style={{ background: 'linear-gradient(90deg,rgba(8,27,29,.35),rgba(10,30,32,.78) 53%,#0a1b1e 76%)' }}>
      <RealmBackdrop scene="ai" />
      <div aria-hidden className="relative h-[30vh] min-h-[220px] overflow-hidden md:h-auto md:min-h-svh" style={{ perspective: 900, background: 'radial-gradient(ellipse at 48% 38%,#9ee9c52b,transparent 57%)' }}>
        <div className="absolute left-1/2 top-[37%] aspect-square w-[min(32vw,420px)] -translate-x-1/2 -translate-y-1/2 rounded-full" style={{ background: 'radial-gradient(circle,#d9fff244,#78c9a91a 58%,transparent 72%)', boxShadow: '0 0 90px #a2ffda22' }} />
        {[
          { w: 'min(37vw,500px)', d: '12s', o: 1, dir: 'normal', dash: 'solid' },
          { w: 'min(42vw,560px)', d: '19s', o: 0.55, dir: 'reverse', dash: 'dashed' },
          { w: 'min(29vw,390px)', d: '8s', o: 0.6, dir: 'normal', dash: 'solid' },
        ].map((o, i) => (
          <div
            key={i}
            className="absolute left-1/2 top-[38%] aspect-square rounded-full border border-[#b9ffdc88] before:absolute before:left-1/2 before:top-0 before:h-[9px] before:w-[9px] before:rounded-full before:bg-[#e0fff0] before:shadow-[0_0_22px_5px_#a5ffcf] before:content-['']"
            style={{ width: o.w, opacity: o.o, borderStyle: o.dash, animation: `orbit-gate ${o.d} linear infinite ${o.dir}`, boxShadow: '0 0 22px #8ef2c355, inset 0 0 22px #8ef2c333' }}
          />
        ))}
        {[
          { code: 'wN', cls: 'left-1/2 top-[38%] -translate-x-1/2 -translate-y-1/2 w-[clamp(140px,22vw,320px)]', delay: '0s', op: 1 },
          { code: 'wR', cls: 'left-[10%] top-[48%] hidden md:block w-[clamp(60px,8vw,120px)]', delay: '-2s', op: 0.8 },
          { code: 'wQ', cls: 'right-[7%] top-[15%] hidden md:block w-[clamp(70px,10vw,140px)]', delay: '-3s', op: 0.75 },
        ].map((p) => (
          <div key={p.code} className={`absolute ${p.cls}`} style={{ opacity: p.op }}>
            <div style={{ animation: `float-gate 5s ease-in-out ${p.delay} infinite`, filter: 'drop-shadow(0 0 22px #b9ffdc55) drop-shadow(0 18px 22px #000b)' }}>
              <PieceStatue type={p.code[1]} className="w-full" />
            </div>
          </div>
        ))}
        <div className="pointer-events-none absolute inset-0" style={{ background: 'radial-gradient(ellipse at 20% 75%,#b9ffdc22,transparent 50%)', animation: 'mist-gate 9s ease-in-out infinite alternate' }} />
        <div className="absolute bottom-[8%] left-[6%] right-[5%] md:bottom-[9%] md:left-[9%]" style={{ textShadow: '0 3px 20px #071b1a' }}>
          <small className="realm-caption hidden md:block">The world beyond the board</small>
          <div className="realm-title my-4 text-[35px] md:text-[clamp(45px,6vw,94px)]">
            Destiny
            <br />
            <i className="text-[#a8ddc6]">is your move.</i>
          </div>
          <p className="hidden font-display italic text-[#d0e1db] md:block">{signup ? '“Avengers… assemble.”' : '“Dread it. Run from it. Destiny arrives all the same.”'}</p>
        </div>
      </div>

      <Link to="/" aria-label="Back to the journey" className="realm-btn fixed right-[4vw] top-[3vh] z-20 !rounded-full !px-3.5 !py-2 text-base">×</Link>
      <div className="flex items-center justify-center px-5 pb-10 md:py-10">
        <form onSubmit={submit} noValidate className="w-full max-w-[440px]" style={{ animation: 'gate-in .7s both' }}>
          <small className="realm-caption">The Gateway / EndGame</small>
          <h1 className="realm-title my-3 text-[clamp(38px,4vw,58px)] tracking-[-2px]">{signup ? 'Begin your legend.' : 'Return to the realm.'}</h1>
          <p className="text-[#d0e1db]">{signup ? 'Everyone starts at 1200 in bullet, blitz and rapid.' : 'Your next move awaits.'}</p>
          {signup ? (
            <>
              <Field id="username" label="Username" value={v.username} onChange={set('username')} error={errors.username} autoComplete="username" />
              <Field id="email" label="Email" type="email" value={v.email} onChange={set('email')} error={errors.email} autoComplete="email" />
            </>
          ) : (
            <Field id="login" label="Email or username" value={v.login} onChange={set('login')} error={errors.login} autoComplete="username" />
          )}
          <Field id="password" label="Password" type="password" value={v.password} onChange={set('password')} error={errors.password} autoComplete={signup ? 'new-password' : 'current-password'} />
          {signup && <Field id="confirm" label="Confirm password" type="password" value={v.confirm} onChange={set('confirm')} error={errors.confirm} autoComplete="new-password" />}
          <p role="alert" className="mt-3 min-h-[18px] text-xs text-danger">{serverError}</p>
          <button type="submit" disabled={busy} className="realm-btn realm-btn-primary mt-3 w-full !py-4 disabled:opacity-70">
            {busy ? 'Opening the gate…' : signup ? 'Create your identity' : 'Enter the realm'}
          </button>
          <p className="mt-4 text-sm text-muted">
            {signup ? 'Already a player?' : 'New to the realm?'}{' '}
            <Link className="text-glow underline" to={signup ? '/login' : '/signup'} state={loc.state}>
              {signup ? 'Log in' : 'Create account'}
            </Link>
          </p>
          {!signup && <p className="mt-3 text-[11px] tracking-wide text-muted">DEMO · riya@demo.com / Riya@1234 · admin@demo.com / Admin@123</p>}
        </form>
      </div>
      <div aria-hidden className={`pointer-events-none fixed inset-0 z-50 bg-[#c8ffea] transition-opacity duration-500 ${flash ? 'opacity-100' : 'opacity-0'}`} />
    </div>
  );
}
