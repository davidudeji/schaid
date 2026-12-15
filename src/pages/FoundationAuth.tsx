import { useState } from 'react';
import type { FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ArrowLeft, ArrowRight, Check, Eye, EyeOff, KeyRound,
  LockKeyhole, Mail, UserRound,
} from 'lucide-react';

function Brand() {
  return (
    <Link to="/" className="auth-brand" aria-label="Schaid home">
      <span className="auth-brand-mark">S</span>
      <span>Schaid</span>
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
              <h2>One calm place for every part of school life.</h2>
              <p>Secure access for staff, students, and families across your institution.</p>
            </div>
          </>
        )}
      </aside>
    </main>
  );
}

export function Login() {
  const navigate = useNavigate();
  const [showPassword, setShowPassword] = useState(false);

  const submit = (event: FormEvent) => {
    event.preventDefault();
    navigate('/choose-institution');
  };

  return (
    <AuthLayout>
      <form className="auth-form" onSubmit={submit}>
        <div className="auth-heading">
          <span>Welcome back</span>
          <h1>Sign in to Schaid</h1>
          <p>Enter your account details to continue.</p>
        </div>
        <label className="auth-field">
          <span>Email address</span>
          <div className="auth-input"><Mail size={16} /><input type="email" placeholder="name@institution.edu" required /></div>
        </label>
        <label className="auth-field">
          <span>Password</span>
          <div className="auth-input">
            <LockKeyhole size={16} />
            <input type={showPassword ? 'text' : 'password'} placeholder="Enter your password" minLength={12} required />
            <button type="button" onClick={() => setShowPassword((visible) => !visible)} aria-label={showPassword ? 'Hide password' : 'Show password'}>
              {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
            </button>
          </div>
        </label>
        <div className="auth-form-row">
          <label className="auth-check"><input type="checkbox" /> <span>Remember me</span></label>
          <Link to="/reset-password">Forgot password?</Link>
        </div>
        <button className="auth-submit" type="submit">Sign in <ArrowRight size={16} /></button>
        <p className="auth-help">Need access? Contact your institution administrator.</p>
      </form>
    </AuthLayout>
  );
}

export function ChooseInstitution() {
  const navigate = useNavigate();
  const [active, setActive] = useState('atu');
  const institutions = [
    { id: 'atu', name: 'Accra Technical University', role: 'School Administrator', code: 'ATU', status: 'Active' },
    { id: 'sbs', name: 'Schaid Business School', role: 'Lecturer', code: 'SBS', status: 'Active' },
  ];

  return (
    <AuthLayout>
      <div className="auth-form institution-choice">
        <div className="auth-heading">
          <span>Institution access</span>
          <h1>Choose a workspace</h1>
          <p>Select the institution you want to work in.</p>
        </div>
        <div className="institution-list" role="radiogroup" aria-label="Institutions">
          {institutions.map((institution) => (
            <button
              type="button"
              role="radio"
              aria-checked={active === institution.id}
              className={`institution-choice-card${active === institution.id ? ' active' : ''}`}
              key={institution.id}
              onClick={() => setActive(institution.id)}
            >
              <span className="institution-choice-logo">{institution.code}</span>
              <span className="institution-choice-info"><strong>{institution.name}</strong><small>{institution.role}</small></span>
              {active === institution.id && <span className="institution-choice-check"><Check size={14} /></span>}
            </button>
          ))}
        </div>
        <button className="auth-submit" type="button" onClick={() => navigate('/app')}>Continue <ArrowRight size={16} /></button>
      </div>
    </AuthLayout>
  );
}

export function AcceptInvitation() {
  const [showPassword, setShowPassword] = useState(false);
  const [accepted, setAccepted] = useState(false);

  if (accepted) {
    return (
      <AuthLayout>
        <div className="auth-form auth-success">
          <span className="auth-success-icon"><Check size={22} /></span>
          <h1>Account ready</h1>
          <p>Your membership is active. Choose an institution to enter Schaid.</p>
          <Link className="auth-submit" to="/choose-institution">Continue <ArrowRight size={16} /></Link>
        </div>
      </AuthLayout>
    );
  }

  return (
    <AuthLayout>
      <form className="auth-form" onSubmit={(event) => { event.preventDefault(); setAccepted(true); }}>
        <div className="auth-heading">
          <span>Institution invitation</span>
          <h1>Accept your invitation</h1>
          <p>Accra Technical University invited you as a School Administrator.</p>
        </div>
        <label className="auth-field"><span>Full name</span><div className="auth-input"><UserRound size={16} /><input type="text" placeholder="Your full name" minLength={1} maxLength={100} required /></div></label>
        <label className="auth-field"><span>Password</span><div className="auth-input"><LockKeyhole size={16} /><input type={showPassword ? 'text' : 'password'} placeholder="At least 12 characters" minLength={12} required /><button type="button" onClick={() => setShowPassword((visible) => !visible)} aria-label="Toggle password visibility">{showPassword ? <EyeOff size={16} /> : <Eye size={16} />}</button></div></label>
        <div className="auth-password-rule"><KeyRound size={14} /> Use 12 or more characters.</div>
        <button className="auth-submit" type="submit">Create account <ArrowRight size={16} /></button>
      </form>
    </AuthLayout>
  );
}

export function RequestPasswordReset() {
  const [sent, setSent] = useState(false);

  return (
    <AuthLayout>
      <form className="auth-form" onSubmit={(event) => { event.preventDefault(); setSent(true); }}>
        <Link to="/login" className="auth-back"><ArrowLeft size={14} /> Back to sign in</Link>
        <div className="auth-heading">
          <span>Password recovery</span>
          <h1>Reset your password</h1>
          <p>Enter your email and we’ll send a secure reset link if an account exists.</p>
        </div>
        {sent && <div className="auth-notice"><Check size={15} /> If an account exists for that email, reset instructions have been sent.</div>}
        <label className="auth-field"><span>Email address</span><div className="auth-input"><Mail size={16} /><input type="email" placeholder="name@institution.edu" required /></div></label>
        <button className="auth-submit" type="submit">Send reset link <ArrowRight size={16} /></button>
      </form>
    </AuthLayout>
  );
}

export function ConfirmPasswordReset() {
  const navigate = useNavigate();
  return (
    <AuthLayout>
      <form className="auth-form" onSubmit={(event) => { event.preventDefault(); navigate('/login'); }}>
        <div className="auth-heading">
          <span>Secure reset</span>
          <h1>Choose a new password</h1>
          <p>This will end any other active sessions.</p>
        </div>
        <label className="auth-field"><span>New password</span><div className="auth-input"><LockKeyhole size={16} /><input type="password" minLength={12} required /></div></label>
        <label className="auth-field"><span>Confirm password</span><div className="auth-input"><LockKeyhole size={16} /><input type="password" minLength={12} required /></div></label>
        <button className="auth-submit" type="submit">Update password <ArrowRight size={16} /></button>
      </form>
    </AuthLayout>
  );
}

export function Profile() {
  return (
    <main className="foundation-page">
      <header className="foundation-header">
        <div><p>Account</p><h1>Profile &amp; preferences</h1></div>
      </header>
      <div className="profile-grid">
        <section className="foundation-panel profile-card">
          <div className="profile-avatar">AO</div>
          <h2>Dr. Amara Osei</h2>
          <p>amarah.osei@atu.edu.gh</p>
          <span className="status-badge status-active">Active</span>
        </section>
        <form className="foundation-panel profile-form" onSubmit={(event) => event.preventDefault()}>
          <h2>Personal details</h2>
          <label><span>Full name</span><input defaultValue="Dr. Amara Osei" /></label>
          <label><span>Phone</span><input defaultValue="+233 24 000 0000" /></label>
          <h2>Preferences</h2>
          <div className="profile-fields">
            <label><span>Time zone</span><select defaultValue="Africa/Accra"><option>Africa/Accra</option><option>UTC</option></select></label>
            <label><span>Date format</span><select defaultValue="DD/MM/YYYY"><option>DD/MM/YYYY</option><option>MM/DD/YYYY</option></select></label>
            <label><span>Default institution</span><select defaultValue="atu"><option value="atu">Accra Technical University</option><option value="sbs">Schaid Business School</option></select></label>
            <label><span>Language</span><select defaultValue="en"><option value="en">English</option></select></label>
          </div>
          <button type="button" className="foundation-primary" onClick={() => undefined}>Save preferences</button>
        </form>
      </div>
    </main>
  );
}
