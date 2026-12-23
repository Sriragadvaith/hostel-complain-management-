"use client";
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { GraduationCap, Wrench, ShieldCheck, KeyRound } from 'lucide-react';
import AuthVisualStage from '../../components/ui/AuthVisualStage';

export default function Login() {
  const [envMode, setEnvMode] = useState<'auto' | 'real' | 'demo'>('auto');
  const [portal, setPortal] = useState('student');
  const [config, setConfig] = useState<any>(null);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [errorCode, setErrorCode] = useState('');
  const [busy, setBusy] = useState(false);

  const [showSetup, setShowSetup] = useState(false);
  const [setupToken, setSetupToken] = useState('');
  const [setupName, setSetupName] = useState('');
  const [setupEmail, setSetupEmail] = useState('');
  const [setupMobile, setSetupMobile] = useState('');
  const [setupPassword, setSetupPassword] = useState('');
  const [setupConfirm, setSetupConfirm] = useState('');
  const [setupNotice, setSetupNotice] = useState('');

  useEffect(() => {
    const params = new URLSearchParams(location.search);
    const m = params.get('mode');
    if (m === 'real' || m === 'demo') setEnvMode(m);
    fetch('/api/config')
      .then((r) => r.json())
      .then((c) => {
        setConfig(c);
        if (!c.demo && m !== 'demo') setEnvMode('real');
      });
  }, []);

  const isRealOnly = envMode === 'real';
  const showDemoControls = Boolean(config?.demo && envMode !== 'real');

  return (
    <main className="portal-login">
      <div style={{ display: 'grid', gap: 16 }}>
        <AuthVisualStage
          eyebrow="ONE HOSTEL · REAL ACCOUNTS & ISOLATED DEMO"
          title="Autonomous residency access."
          subtitle="From the first complaint to confirmed resolution, every student, specialist, warden, and gate officer operates on one synchronized intelligence layer."
          phaseLabel="HM-ACCESS // SPLIT PORTAL"
          footerNote={isRealOnly ? 'Production Residency Scope' : 'Demo & Real Mode Ready'}
        />
        <div className="actions" style={{ margin: 0 }}>
          <Link className="secondary button" href="/signup" data-magnetic="true">
            Student Sign Up →
          </Link>
          <Link className="secondary button" href="/forgot-password">
            Forgot Password
          </Link>
          <Link className="secondary button" href="/verify-account">
            Verify Account
          </Link>
        </div>
      </div>

      <section className="panel login-card corner-brackets">
        <div className="portal-tabs" style={{ marginBottom: 14 }}>
          <button
            type="button"
            className={envMode === 'real' ? '' : 'secondary'}
            onClick={() => {
              setEnvMode('real');
              setEmail('');
              setPassword('');
              setError('');
              setErrorCode('');
            }}
          >
            Real Hostel Portal
          </button>
          {config?.demo && (
            <button
              type="button"
              className={envMode !== 'real' ? '' : 'secondary'}
              onClick={() => {
                setEnvMode('demo');
                setError('');
                setErrorCode('');
              }}
            >
              Experience Demo
            </button>
          )}
        </div>

        <div className="portal-tabs">
          {[
            [GraduationCap, 'student', 'Student'],
            [Wrench, 'department', 'Department admin'],
            [ShieldCheck, 'warden', 'Warden'],
          ].map(([Icon, role, label]: any) => (
            <button
              key={role}
              type="button"
              className={portal === role ? '' : 'secondary'}
              onClick={() => {
                setPortal(role);
                setError('');
                setErrorCode('');
              }}
            >
              <Icon size={20} />
              {label}
            </button>
          ))}
        </div>

        <h2>
          {isRealOnly
            ? portal === 'student'
              ? 'Sign in with college email or roll number.'
              : portal === 'department'
                ? 'Authorized staff & gate sign in.'
                : 'Authorized Warden sign in.'
            : portal === 'student'
              ? 'Your hostel, simplified.'
              : portal === 'department'
                ? 'Your team’s operational workspace.'
                : 'Your hostel command desk.'}
        </h2>

        <form
          onSubmit={async (e) => {
            e.preventDefault();
            setBusy(true);
            setError('');
            setErrorCode('');
            try {
              const r = await fetch('/api/login', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                  email,
                  identifier: email,
                  password,
                  environment: envMode,
                }),
              });
              const d = await r.json();
              if (!r.ok) {
                setErrorCode(d.code || '');
                throw Error(d.error);
              }
              const next = new URLSearchParams(location.search).get('next');
              location.href = next && next.startsWith('/') && !next.startsWith('//') ? next : '/' + d.role;
            } catch (err: any) {
              setError(err.message);
              setBusy(false);
            }
          }}
        >
          {showDemoControls && (
            <label>
              Fictional demo account
              <select
                value={email}
                onChange={(e) => {
                  setEmail(e.target.value);
                  if (e.target.value && !password) setPassword('HostelDemo!2026');
                }}
              >
                <option value="">Choose a demo account</option>
                {config.accounts
                  .filter((a: any) => a.role === portal || (portal === 'department' && ['technician', 'gate'].includes(a.role)))
                  .map((a: any) => (
                    <option key={a.email} value={a.email}>
                      {a.name} · {a.role}
                      {a.department || a.skill ? ` (${a.department || a.skill})` : ''}
                    </option>
                  ))}
              </select>
            </label>
          )}

          <label>
            Email
            <input
              type={isRealOnly && portal === 'student' ? 'text' : 'email'}
              placeholder={isRealOnly && portal === 'student' ? 'College email or roll number (e.g. 24CS1001)' : 'you@college.edu'}
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
            />
          </label>
          {isRealOnly && portal === 'student' && (
            <small style={{ marginTop: -8, marginBottom: 10 }}>Registered students can enter either their college email or roll number.</small>
          )}

          <label>
            Password
            <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} required />
          </label>

          {showDemoControls && (
            <div className="actions">
              <small>
                Demo password: <code>HostelDemo!2026</code>
              </small>
              <button type="button" className="secondary" onClick={() => setPassword('HostelDemo!2026')}>
                Use demo password
              </button>
            </div>
          )}

          <button disabled={busy}>{busy ? 'Signing in…' : 'Enter workspace →'}</button>

          {error && (
            <div role="alert" className="error">
              {error}
              {errorCode === 'PENDING_APPROVAL' && (
                <div style={{ marginTop: 8 }}>
                  <Link href="/pending-approval" style={{ textDecoration: 'underline' }}>
                    View residency approval status →
                  </Link>
                </div>
              )}
              {errorCode === 'EMAIL_VERIFICATION_REQUIRED' && (
                <div style={{ marginTop: 8 }}>
                  <Link href="/verify-account" style={{ textDecoration: 'underline' }}>
                    Verify account →
                  </Link>
                </div>
              )}
            </div>
          )}

          <div className="actions" style={{ marginTop: 10 }}>
            <Link href="/signup">New student? Sign up</Link>
            <Link href="/forgot-password">Forgot password</Link>
            <Link href="/verify-account">Account verification</Link>
          </div>
          <small>
            {isRealOnly
              ? 'Real Hostel accounts are strictly isolated from fictional demonstration accounts.'
              : 'Staff and gate accounts use the departmental portal. Your authenticated role determines access.'}
          </small>
        </form>

        {setupNotice && (
          <div className="preview" role="status">
            <p>{setupNotice}</p>
          </div>
        )}

        {isRealOnly && config && !config.realWardenInitialized && (
          <div className="preview">
            <button type="button" className="secondary" onClick={() => setShowSetup((s) => !s)}>
              <KeyRound size={15} />
              {showSetup ? 'Hide initial Chief Warden setup' : 'First-time setup: initialize Chief Warden'}
            </button>
            {showSetup && (
              <form
                style={{ marginTop: 14 }}
                onSubmit={async (e) => {
                  e.preventDefault();
                  setError('');
                  setSetupNotice('');
                  const r = await fetch('/api/bootstrap-warden', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({
                      setupToken,
                      name: setupName,
                      email: setupEmail,
                      mobile: setupMobile,
                      password: setupPassword,
                      confirmPassword: setupConfirm,
                    }),
                  });
                  const d = await r.json();
                  if (!r.ok) setError(d.error);
                  else {
                    setSetupNotice(`Chief Warden ${d.email} initialized. You can sign in above.`);
                    setShowSetup(false);
                    fetch('/api/config').then((res) => res.json()).then(setConfig);
                  }
                }}
              >
                <small>Enter the one-time local setup token from data/warden-setup.token (or WARDEN_BOOTSTRAP_TOKEN).</small>
                <label>
                  Setup token
                  <input value={setupToken} onChange={(e) => setSetupToken(e.target.value)} required />
                </label>
                <label>
                  Chief Warden full name
                  <input value={setupName} onChange={(e) => setSetupName(e.target.value)} required />
                </label>
                <label>
                  Official email
                  <input type="email" value={setupEmail} onChange={(e) => setSetupEmail(e.target.value)} required />
                </label>
                <label>
                  Mobile number
                  <input type="tel" value={setupMobile} onChange={(e) => setSetupMobile(e.target.value)} required />
                </label>
                <label>
                  Password (min 8 characters)
                  <input type="password" minLength={8} value={setupPassword} onChange={(e) => setSetupPassword(e.target.value)} required />
                </label>
                <label>
                  Confirm password
                  <input type="password" minLength={8} value={setupConfirm} onChange={(e) => setSetupConfirm(e.target.value)} required />
                </label>
                <button type="submit">Initialize Chief Warden</button>
              </form>
            )}
          </div>
        )}
      </section>
    </main>
  );
}
