"use client";
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { Building2 } from 'lucide-react';
import AuthVisualStage from '../../components/ui/AuthVisualStage';

export default function ForgotPassword() {
  const [token, setToken] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [emailConfigured, setEmailConfigured] = useState<boolean | null>(null);

  useEffect(() => {
    const t = new URLSearchParams(location.search).get('token');
    if (t) setToken(t);
    fetch('/api/config')
      .then((r) => r.json())
      .then((d) => setEmailConfigured(Boolean(d.emailConfigured)));
  }, []);

  return (
    <main className="portal-login">
      <AuthVisualStage
        eyebrow="CREDENTIAL RECOVERY"
        title="Secure password reset."
        subtitle="Recovery tokens invalidate every active session immediately upon reset completion."
        phaseLabel="HM-RECOVERY // TOKEN GUARD"
      />
      <section className="panel login-card corner-brackets">
        <form
        onSubmit={async (e) => {
          e.preventDefault();
          setBusy(true);
          setError('');
          setMessage('');
          try {
            if (token) {
              const r = await fetch('/api/reset-password', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ token, password, confirmPassword }),
              });
              const d = await r.json();
              if (!r.ok) throw Error(d.error);
              setMessage('Password updated cleanly. All prior sessions were invalidated.');
              setToken('');
            } else {
              const r = await fetch('/api/forgot-password', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ email }),
              });
              const d = await r.json();
              if (!r.ok) throw Error(d.error);
              setMessage(d.message);
            }
          } catch (err: any) {
            setError(err.message);
          } finally {
            setBusy(false);
          }
        }}
      >
        <Link href="/login?mode=real" className="brand">
          <Building2 />
          HostelMind <span>AI</span>
        </Link>
        <h2>{token ? 'Set a new password' : 'Password recovery'}</h2>
        <p>
          {token
            ? 'Enter a new password for your verified recovery token.'
            : emailConfigured === false
              ? 'Email delivery is not configured on this server. Request a single-use recovery link directly from an authorized Warden.'
              : 'Enter your registered real account email to request a time-limited recovery link.'}
        </p>

        {error && (
          <div role="alert" className="error">
            {error}
          </div>
        )}
        {message && (
          <div className="preview" role="status">
            <p>{message}</p>
          </div>
        )}

        {!token ? (
          <label>
            Registered email
            <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} required />
          </label>
        ) : (
          <>
            <label>
              New password (min 8 characters)
              <input type="password" minLength={8} value={password} onChange={(e) => setPassword(e.target.value)} required />
            </label>
            <label>
              Confirm password
              <input type="password" minLength={8} value={confirmPassword} onChange={(e) => setConfirmPassword(e.target.value)} required />
            </label>
          </>
        )}

        <button disabled={busy}>{busy ? 'Submitting…' : token ? 'Update Password' : 'Check Recovery Status'}</button>
        <Link href="/login?mode=real">← Back to Sign In</Link>
        </form>
      </section>
    </main>
  );
}
