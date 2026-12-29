import { useState } from 'react';
import type { FormEvent } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import {
  ArrowLeft, ArrowRight, Check, Eye, EyeOff, KeyRound,
  LockKeyhole, Mail, UserRound,
} from 'lucide-react';
import { apiFetch, ApiClientError } from '../lib/api';
import { useAuth } from '../lib/auth';
import schaidLogo from '../assets/schaid.png';

function Brand() {
  return (
    <Link to="/" className="auth-brand" aria-label="Schaid home">
      <img src={schaidLogo} alt="" className="schaid-logo-img" />
      <span>SCHAID</span>
    </Link>
  );
}

function AuthLayout({ children, aside }: { children: React.ReactNode; aside?: React.ReactNode }) {
  return (
    <main className="auth-page">
      <section className="auth-panel">
        <Brand />
        {children}
      </section>
      <aside className="auth-aside">
        {aside ?? (
          <>
            <div className="auth-aside-grid" />
            <div className="auth-aside-copy">
              <span className="auth-aside-kicker">Institution workspace</span>
              <h2>One calm place for every part of academic life.</h2>
              <p>Tenant-isolated, server-authorized access for administrators, lecturers, students, and researchers.</p>
            </div>
          </>
        )}
      </aside>
    </main>
  );
}

export function Login() {
  const navigate = useNavigate();
  const { login } = useAuth();
  const [email, setEmail] = useState('admin@atu.edu');
  const [password, setPassword] = useState('SchaidDemo2026!');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      await login(email, password);
      navigate('/choose-institution');
    } catch (err) {
      setError(
        err instanceof ApiClientError
          ? err.message
          : 'Unable to reach the sign-in service. Check that the API is running, then try again.',
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AuthLayout>
      <form className="auth-form" onSubmit={submit}>
        <div className="auth-heading">
          <span>Welcome back</span>
          <h1>Sign in to Schaid</h1>
          <p>Enter your account details to continue.</p>
        </div>
        {error && <div className="auth-notice" role="alert">{error}</div>}
        <label className="auth-field">
          <span>Email address</span>
          <div className="auth-input">
            <Mail size={16} />
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="name@institution.edu"
              required
            />
          </div>
        </label>
        <label className="auth-field">
          <span>Password</span>
          <div className="auth-input">
            <LockKeyhole size={16} />
            <input
              type={showPassword ? 'text' : 'password'}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Enter your password"
              minLength={12}
              required
            />
            <button
              type="button"
              onClick={() => setShowPassword((visible) => !visible)}
              aria-label={showPassword ? 'Hide password' : 'Show password'}
            >
              {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
            </button>
          </div>
        </label>
        <div className="auth-form-row">
          <label className="auth-check"><input type="checkbox" /> <span>Remember me</span></label>
          <Link to="/reset-password">Forgot password?</Link>
        </div>
        <button className="auth-submit" type="submit" disabled={submitting}>
          {submitting ? 'Signing in…' : 'Sign in'} <ArrowRight size={16} />
        </button>
        <p className="auth-help">
          Demo accounts: admin@atu.edu, lecturer@atu.edu, student@atu.edu (password: SchaidDemo2026!)
        </p>
      </form>
    </AuthLayout>
  );
}

export function ChooseInstitution() {
  const navigate = useNavigate();
  const { memberships, activeInstitutionId, switchInstitution } = useAuth();
  const fallbackList = [
    { id: 'mem_1', institutionId: 'inst_atu', institution: { id: 'inst_atu', name: 'Accra Technical University', shortCode: 'ATU', country: 'Ghana', timeZone: 'Africa/Accra', status: 'ACTIVE' }, roleKeys: ['school_admin'] },
    { id: 'mem_2', institutionId: 'inst_sbs', institution: { id: 'inst_sbs', name: 'Schaid Business School', shortCode: 'SBS', country: 'Ghana', timeZone: 'Africa/Accra', status: 'ACTIVE' }, roleKeys: ['school_admin'] },
  ];
  const list = memberships.length > 0 ? memberships : fallbackList;
  const [selected, setSelected] = useState(activeInstitutionId ?? list[0]?.institutionId ?? 'inst_atu');
  const [error, setError] = useState('');

  const handleContinue = async () => {
    setError('');
    try {
      if (memberships.length > 0) {
        await switchInstitution(selected);
      }
      navigate('/app');
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : 'Unable to switch institution.');
    }
  };

  return (
    <AuthLayout>
      <div className="auth-form institution-choice">
        <div className="auth-heading">
          <span>Institution access</span>
          <h1>Choose a workspace</h1>
          <p>Select the institution you want to work in.</p>
        </div>
        {error && <div className="auth-notice" role="alert">{error}</div>}
        <div className="institution-list" role="radiogroup" aria-label="Institutions">
          {list.map((m) => (
            <button
              type="button"
              role="radio"
              aria-checked={selected === m.institutionId}
              className={`institution-choice-card${selected === m.institutionId ? ' active' : ''}`}
              key={m.institutionId}
              onClick={() => setSelected(m.institutionId)}
            >
              <span className="institution-choice-logo">{m.institution?.shortCode ?? 'INST'}</span>
              <span className="institution-choice-info">
                <strong>{m.institution?.name ?? m.institutionId}</strong>
                <small>{m.roleKeys.join(', ')}</small>
              </span>
              {selected === m.institutionId && <span className="institution-choice-check"><Check size={14} /></span>}
            </button>
          ))}
        </div>
        <button className="auth-submit" type="button" onClick={handleContinue}>
          Continue <ArrowRight size={16} />
        </button>
      </div>
    </AuthLayout>
  );
}

export function AcceptInvitation() {
  const [params] = useSearchParams();
  const [token, setToken] = useState(params.get('token') ?? '');
  const [name, setName] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [accepted, setAccepted] = useState(false);
  const [error, setError] = useState('');

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setError('');
    try {
      await apiFetch('/invitations/accept', {
        method: 'POST',
        body: JSON.stringify({ token, name, password }),
      });
      setAccepted(true);
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : 'Unable to accept invitation.');
    }
  };

  if (accepted) {
    return (
      <AuthLayout>
        <div className="auth-form auth-success">
          <span className="auth-success-icon"><Check size={22} /></span>
          <h1>Account ready</h1>
          <p>Your membership is active. Sign in to enter Schaid.</p>
          <Link className="auth-submit" to="/login">Sign in <ArrowRight size={16} /></Link>
        </div>
      </AuthLayout>
    );
  }

  return (
    <AuthLayout>
      <form className="auth-form" onSubmit={submit}>
        <div className="auth-heading">
          <span>Institution invitation</span>
          <h1>Accept your invitation</h1>
          <p>Complete your profile and set a strong password.</p>
        </div>
        {error && <div className="auth-notice" role="alert">{error}</div>}
        <label className="auth-field">
          <span>Invitation token</span>
          <div className="auth-input"><KeyRound size={16} /><input type="text" value={token} onChange={(e) => setToken(e.target.value)} placeholder="Paste invitation token" required /></div>
        </label>
        <label className="auth-field">
          <span>Full name</span>
          <div className="auth-input"><UserRound size={16} /><input type="text" value={name} onChange={(e) => setName(e.target.value)} placeholder="Your full name" minLength={1} maxLength={100} required /></div>
        </label>
        <label className="auth-field">
          <span>Password</span>
          <div className="auth-input">
            <LockKeyhole size={16} />
            <input type={showPassword ? 'text' : 'password'} value={password} onChange={(e) => setPassword(e.target.value)} placeholder="At least 12 characters" minLength={12} required />
            <button type="button" onClick={() => setShowPassword((visible) => !visible)} aria-label="Toggle password visibility">
              {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
            </button>
          </div>
        </label>
        <div className="auth-password-rule"><KeyRound size={14} /> Use 12 or more characters.</div>
        <button className="auth-submit" type="submit">Create account <ArrowRight size={16} /></button>
      </form>
    </AuthLayout>
  );
}

export function RequestPasswordReset() {
  const [email, setEmail] = useState('');
  const [notice, setNotice] = useState('');

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    const res = await apiFetch<{ message: string }>('/auth/password-reset/request', {
      method: 'POST',
      body: JSON.stringify({ email }),
    });
    setNotice(res.message);
  };

  return (
    <AuthLayout>
      <form className="auth-form" onSubmit={submit}>
        <Link to="/login" className="auth-back"><ArrowLeft size={14} /> Back to sign in</Link>
        <div className="auth-heading">
          <span>Password recovery</span>
          <h1>Reset your password</h1>
          <p>Enter your email and we’ll send a secure reset link if an account exists.</p>
        </div>
        {notice && <div className="auth-notice"><Check size={15} /> {notice}</div>}
        <label className="auth-field">
          <span>Email address</span>
          <div className="auth-input"><Mail size={16} /><input type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="name@institution.edu" required /></div>
        </label>
        <button className="auth-submit" type="submit">Send reset link <ArrowRight size={16} /></button>
      </form>
    </AuthLayout>
  );
}

export function ConfirmPasswordReset() {
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const [token, setToken] = useState(params.get('token') ?? '');
  const [newPassword, setNewPassword] = useState('');
  const [error, setError] = useState('');

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setError('');
    try {
      await apiFetch('/auth/password-reset/confirm', {
        method: 'POST',
        body: JSON.stringify({ token, newPassword }),
      });
      navigate('/login');
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : 'Unable to reset password.');
    }
  };

  return (
    <AuthLayout>
      <form className="auth-form" onSubmit={submit}>
        <div className="auth-heading">
          <span>Secure reset</span>
          <h1>Choose a new password</h1>
          <p>This will end any other active sessions.</p>
        </div>
        {error && <div className="auth-notice" role="alert">{error}</div>}
        <label className="auth-field"><span>Reset token</span><div className="auth-input"><KeyRound size={16} /><input type="text" value={token} onChange={(e) => setToken(e.target.value)} required /></div></label>
        <label className="auth-field"><span>New password</span><div className="auth-input"><LockKeyhole size={16} /><input type="password" value={newPassword} onChange={(e) => setNewPassword(e.target.value)} minLength={12} required /></div></label>
        <button className="auth-submit" type="submit">Update password <ArrowRight size={16} /></button>
      </form>
    </AuthLayout>
  );
}

export function Profile() {
  const { user, refreshMe } = useAuth();
  const [name, setName] = useState(user?.name ?? 'Dr. Amara Osei');
  const [phone, setPhone] = useState(user?.phone ?? '');
  const [timeZone, setTimeZone] = useState(user?.timeZone ?? 'Africa/Accra');
  const [saved, setSaved] = useState('');

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setSaved('');
    await apiFetch('/profile', {
      method: 'PATCH',
      body: JSON.stringify({ name, phone, timeZone }),
    });
    await refreshMe();
    setSaved('Preferences saved.');
  };

  const initials = (user?.name ?? 'AO')
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase())
    .join('');

  return (
    <main className="foundation-page">
      <header className="foundation-header">
        <div><p>Account</p><h1>Profile &amp; preferences</h1></div>
      </header>
      <div className="profile-grid">
        <section className="foundation-panel profile-card">
          <div className="profile-avatar">{initials}</div>
          <h2>{user?.name ?? 'Dr. Amara Osei'}</h2>
          <p>{user?.email ?? 'admin@atu.edu'}</p>
          <span className="status-badge status-active">Active</span>
        </section>
        <form className="foundation-panel profile-form" onSubmit={submit}>
          <h2>Personal details</h2>
          {saved && <div className="auth-notice">{saved}</div>}
          <label><span>Full name</span><input value={name} onChange={(e) => setName(e.target.value)} /></label>
          <label><span>Phone</span><input value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="+233 24 000 0000" /></label>
          <h2>Preferences</h2>
          <div className="profile-fields">
            <label><span>Time zone</span><select value={timeZone} onChange={(e) => setTimeZone(e.target.value)}><option>Africa/Accra</option><option>UTC</option></select></label>
            <label><span>Language</span><select defaultValue="en"><option value="en">English</option></select></label>
          </div>
          <button type="submit" className="foundation-primary">Save preferences</button>
        </form>
      </div>
    </main>
  );
}
