import { useEffect, useState } from 'react';
import type { FormEvent } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import {
  ArrowLeft, ArrowRight, Check, Eye, EyeOff, KeyRound, Plus, Trash2,
  LockKeyhole, Mail, UserRound,
} from 'lucide-react';
import { apiFetch, ApiClientError } from '../lib/api';
import { useAuth } from '../lib/auth';
import schaidLogo from '../assets/schaid.png';

const demoPassword = 'SchaidDemo2026!';
const demoAccounts = [
  { role: 'Platform administrator', email: 'super@schaid.org' },
  { role: 'Institution administrator', email: 'admin@unn.edu' },
  { role: 'Department administrator', email: 'department.admin@unn.edu' },
  { role: 'Lecturer', email: 'lecturer@unn.edu' },
  { role: 'Basic user', email: 'user@unn.edu' },
  { role: 'Student', email: 'student@unn.edu' },
  { role: 'Research supervisor', email: 'supervisor@unn.edu' },
  { role: 'Researcher', email: 'researcher@unn.edu' },
];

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
  const [email, setEmail] = useState('admin@unn.edu');
  const [password, setPassword] = useState(demoPassword);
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
        <label className="auth-demo-picker">
          <span>Try a demo role</span>
          <select
            value={email}
            onChange={(event) => {
              setEmail(event.target.value);
              setPassword(demoPassword);
            }}
          >
            {demoAccounts.map((account) => (
              <option key={account.email} value={account.email}>
                {account.role} — {account.email}
              </option>
            ))}
          </select>
        </label>
        <p className="auth-help">
          Shared demo password: <code>{demoPassword}</code>
          <br />
          Demo accounts only. Do not use these credentials with production data.
        </p>
      </form>
    </AuthLayout>
  );
}

export function ChooseInstitution() {
  const navigate = useNavigate();
  const { memberships, activeInstitutionId, switchInstitution } = useAuth();
  const fallbackList = [
    { id: 'mem_1', institutionId: 'inst_unn', institution: { id: 'inst_unn', name: 'University of Nigeria Nsukka', shortCode: 'UNN', country: 'Nigeria', timeZone: 'Africa/Lagos', status: 'ACTIVE' }, roleKeys: ['school_admin'] },
    { id: 'mem_2', institutionId: 'inst_sbs', institution: { id: 'inst_sbs', name: 'Schaid Business School', shortCode: 'SBS', country: 'Nigeria', timeZone: 'Africa/Lagos', status: 'ACTIVE' }, roleKeys: ['school_admin'] },
  ];
  const list = memberships.length > 0 ? memberships : fallbackList;
  const [selected, setSelected] = useState(activeInstitutionId ?? list[0]?.institutionId ?? 'inst_unn');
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
  const { user, refreshMe, permissions } = useAuth();
  const [name, setName] = useState(user?.name ?? 'David Udeji');
  const [phone, setPhone] = useState(user?.phone ?? '');
  const [timeZone, setTimeZone] = useState(user?.timeZone ?? 'Africa/Lagos');
  const [saved, setSaved] = useState('');
  const [profileError, setProfileError] = useState('');
  const [academicPolicy, setAcademicPolicy] = useState<AcademicPolicy | null>(null);
  const [academicLoading, setAcademicLoading] = useState(false);
  const [academicError, setAcademicError] = useState('');
  const [academicSaved, setAcademicSaved] = useState('');
  const canManageAcademicSettings = permissions.includes('institution.settings');

  useEffect(() => {
    if (!canManageAcademicSettings) return;
    let cancelled = false;
    setAcademicLoading(true);
    apiFetch<{ policy: AcademicPolicy }>('/institution/academic-settings')
      .then(({ policy }) => {
        if (!cancelled) setAcademicPolicy(policy);
      })
      .catch((error) => {
        if (!cancelled) setAcademicError(error instanceof ApiClientError ? error.message : 'Unable to load academic settings.');
      })
      .finally(() => {
        if (!cancelled) setAcademicLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [canManageAcademicSettings]);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setSaved('');
    setProfileError('');
    try {
      await apiFetch('/profile', {
        method: 'PATCH',
        body: JSON.stringify({ name, phone, timeZone }),
      });
      await refreshMe();
      setSaved('Preferences saved.');
    } catch (error) {
      setProfileError(error instanceof ApiClientError ? error.message : 'Unable to save profile preferences.');
    }
  };

  const saveAcademicPolicy = async (event: FormEvent) => {
    event.preventDefault();
    if (!academicPolicy) return;
    setAcademicSaved('');
    setAcademicError('');
    try {
      const { policy } = await apiFetch<{ policy: AcademicPolicy }>('/institution/academic-settings', {
        method: 'PATCH',
        body: JSON.stringify(academicPolicy),
      });
      setAcademicPolicy(policy);
      setAcademicSaved('Academic policies saved.');
    } catch (error) {
      setAcademicError(error instanceof ApiClientError ? error.message : 'Unable to save academic policies.');
    }
  };

  const updateGradeBand = (index: number, field: 'grade' | 'minimumScore' | 'gradePoint', value: string) => {
    setAcademicPolicy((current) => current && ({
      ...current,
      gradeScale: current.gradeScale.map((band, bandIndex) => bandIndex === index
        ? { ...band, [field]: field === 'grade' ? value : Number(value) }
        : band),
    }));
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
          <h2>{user?.name ?? 'David Udeji'}</h2>
          <p>{user?.email ?? 'admin@unn.edu'}</p>
          <span className="status-badge status-active">Active</span>
        </section>
        <form className="foundation-panel profile-form" onSubmit={submit}>
          <h2>Personal details</h2>
          {profileError && <div className="auth-notice" role="alert">{profileError}</div>}
          {saved && <div className="auth-notice">{saved}</div>}
          <label><span>Full name</span><input value={name} onChange={(e) => setName(e.target.value)} /></label>
          <label><span>Phone</span><input value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="+233 24 000 0000" /></label>
          <h2>Preferences</h2>
          <div className="profile-fields">
            <label><span>Time zone</span><select value={timeZone} onChange={(e) => setTimeZone(e.target.value)}><option>Africa/Lagos</option><option>UTC</option></select></label>
            <label><span>Language</span><select defaultValue="en"><option value="en">English</option></select></label>
          </div>
          <button type="submit" className="foundation-primary">Save preferences</button>
        </form>
      </div>
      {canManageAcademicSettings && (
        <form className="foundation-panel profile-form" onSubmit={saveAcademicPolicy} style={{ marginTop: 16 }}>
          <div>
            <p className="overview-eyebrow">Institution administration</p>
            <h2>Academic policies</h2>
            <p style={{ color: 'var(--text-muted)', fontSize: 12, marginTop: 5 }}>
              These settings govern course registration, fee clearance, grading, and result release for this institution.
            </p>
          </div>
          {academicError && <div className="auth-notice" role="alert">{academicError}</div>}
          {academicSaved && <div className="auth-notice" role="status">{academicSaved}</div>}
          {academicLoading && <p role="status">Loading academic policies…</p>}
          {!academicLoading && academicPolicy && (
            <>
              <h3>Registration</h3>
              <div className="profile-fields">
                <label>
                  <span>Fee clearance rule</span>
                  <select value={academicPolicy.feeClearanceRule} onChange={(event) => setAcademicPolicy({ ...academicPolicy, feeClearanceRule: event.target.value as AcademicPolicy['feeClearanceRule'] })}>
                    <option value="DISABLED">No fee gate</option>
                    <option value="FULL">Full fee clearance</option>
                    <option value="MINIMUM_PERCENTAGE">Minimum paid percentage</option>
                    <option value="MINIMUM_AMOUNT">Minimum paid amount</option>
                  </select>
                </label>
                <label>
                  <span>Minimum amount paid (%)</span>
                  <input type="number" min="0" max="100" value={academicPolicy.feeMinimumPercent} onChange={(event) => setAcademicPolicy({ ...academicPolicy, feeMinimumPercent: Number(event.target.value) })} />
                </label>
                <label>
                  <span>Minimum amount paid (currency units)</span>
                  <input type="number" min="0" step="0.01" value={academicPolicy.feeMinimumAmount} onChange={(event) => setAcademicPolicy({ ...academicPolicy, feeMinimumAmount: Number(event.target.value) })} />
                </label>
                <label>
                  <span>Minimum semester credits</span>
                  <input type="number" min="0" max="60" value={academicPolicy.minCredits} onChange={(event) => setAcademicPolicy({ ...academicPolicy, minCredits: Number(event.target.value) })} />
                </label>
                <label>
                  <span>Maximum semester credits</span>
                  <input type="number" min="1" max="60" value={academicPolicy.maxCredits} onChange={(event) => setAcademicPolicy({ ...academicPolicy, maxCredits: Number(event.target.value) })} />
                </label>
                <label>
                  <span>Carryover course handling</span>
                  <select value={academicPolicy.carryoverPolicy} onChange={(event) => setAcademicPolicy({ ...academicPolicy, carryoverPolicy: event.target.value as AcademicPolicy['carryoverPolicy'] })}>
                    <option value="DISABLED">Do not prioritize automatically</option>
                    <option value="PRIORITIZE">Show before electives</option>
                    <option value="AUTO_REGISTER">Automatically register core carryovers</option>
                  </select>
                </label>
              </div>
              <label className="auth-check">
                <input type="checkbox" checked={academicPolicy.allowOverloadWaiver} onChange={(event) => setAcademicPolicy({ ...academicPolicy, allowOverloadWaiver: event.target.checked })} />
                <span>Allow authorized administrators to waive the maximum credit limit</span>
              </label>
              <div className="profile-fields">
                {([
                  ['registrationOpensAt', 'Registration opens'],
                  ['registrationClosesAt', 'Registration closes'],
                  ['addDropOpensAt', 'Add/drop opens'],
                  ['addDropClosesAt', 'Add/drop closes'],
                ] as const).map(([field, label]) => (
                  <label key={field}>
                    <span>{label}</span>
                    <input
                      type="date"
                      value={academicPolicy[field]?.slice(0, 10) ?? ''}
                      onChange={(event) => setAcademicPolicy({
                        ...academicPolicy,
                        [field]: event.target.value
                          ? `${event.target.value}${field.endsWith('ClosesAt') ? 'T23:59:59.999Z' : 'T00:00:00.000Z'}`
                          : null,
                      })}
                    />
                  </label>
                ))}
              </div>

              <h3>Assessment and results</h3>
              <div className="profile-fields">
                <label>
                  <span>Continuous assessment weight</span>
                  <select value={academicPolicy.continuousAssessmentPercent} onChange={(event) => setAcademicPolicy({ ...academicPolicy, continuousAssessmentPercent: Number(event.target.value) as 30 | 40 })}>
                    <option value={30}>30% CA / 70% exam</option>
                    <option value={40}>40% CA / 60% exam</option>
                  </select>
                </label>
                <label>
                  <span>Require HOD approval</span>
                  <select value={String(academicPolicy.requireHodApproval)} onChange={(event) => setAcademicPolicy({ ...academicPolicy, requireHodApproval: event.target.value === 'true' })}>
                    <option value="true">Yes</option>
                    <option value="false">No</option>
                  </select>
                </label>
                <label>
                  <span>Require Senate / Board approval</span>
                  <select value={String(academicPolicy.requireSenateApproval)} onChange={(event) => setAcademicPolicy({ ...academicPolicy, requireSenateApproval: event.target.value === 'true' })}>
                    <option value="true">Yes</option>
                    <option value="false">No</option>
                  </select>
                </label>
              </div>
              <div>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12 }}>
                  <h3>Grade scale and grade points</h3>
                  <button type="button" className="foundation-secondary" onClick={() => setAcademicPolicy({
                    ...academicPolicy,
                    gradeScale: [
                      ...academicPolicy.gradeScale.slice(0, -1),
                      { grade: '', minimumScore: 1, gradePoint: 0 },
                      ...academicPolicy.gradeScale.slice(-1),
                    ],
                  })}><Plus size={14} /> Add grade</button>
                </div>
                <div style={{ display: 'grid', gap: 8, marginTop: 10 }}>
                  {academicPolicy.gradeScale.map((band, index) => (
                    <div className="profile-fields" key={`grade-band-${index}`}>
                      <label><span>Grade</span><input value={band.grade} maxLength={3} onChange={(event) => updateGradeBand(index, 'grade', event.target.value)} required /></label>
                      <label><span>Minimum score (%)</span><input type="number" min="0" max="100" step="0.1" value={band.minimumScore} onChange={(event) => updateGradeBand(index, 'minimumScore', event.target.value)} required /></label>
                      <label><span>Grade points</span><input type="number" min="0" max="5" step="0.1" value={band.gradePoint} onChange={(event) => updateGradeBand(index, 'gradePoint', event.target.value)} required /></label>
                      <button type="button" className="foundation-secondary" aria-label={`Remove grade ${band.grade || index + 1}`} onClick={() => setAcademicPolicy({
                        ...academicPolicy,
                        gradeScale: academicPolicy.gradeScale.filter((_, bandIndex) => bandIndex !== index),
                      })}><Trash2 size={14} /></button>
                    </div>
                  ))}
                </div>
              </div>
              <button type="submit" className="foundation-primary" disabled={academicLoading}>Save academic policies</button>
            </>
          )}
        </form>
      )}
    </main>
  );
}

interface AcademicPolicy {
  feeClearanceRule: 'DISABLED' | 'FULL' | 'MINIMUM_PERCENTAGE' | 'MINIMUM_AMOUNT';
  feeMinimumPercent: number;
  feeMinimumAmount: number;
  minCredits: number;
  maxCredits: number;
  allowOverloadWaiver: boolean;
  carryoverPolicy: 'DISABLED' | 'PRIORITIZE' | 'AUTO_REGISTER';
  continuousAssessmentPercent: 30 | 40;
  gradeScale: Array<{ grade: string; minimumScore: number; gradePoint: number }>;
  requireHodApproval: boolean;
  requireSenateApproval: boolean;
  registrationOpensAt: string | null;
  registrationClosesAt: string | null;
  addDropOpensAt: string | null;
  addDropClosesAt: string | null;
}
