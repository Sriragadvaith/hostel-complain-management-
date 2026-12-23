"use client";
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { Building2 } from 'lucide-react';
import AuthVisualStage from '../../components/ui/AuthVisualStage';

export default function VerifyAccount() {
  const [token, setToken] = useState('');
  const [status, setStatus] = useState<any>(null);
  const [error, setError] = useState('');
  const [emailConfigured, setEmailConfigured] = useState<boolean | null>(null);
  const [busy, setBusy] = useState(false);

  async function runVerify(raw: string) {
    setBusy(true);
    setError('');
    try {
      const r = await fetch('/api/verify-email', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ token: raw }),
      });
      const d = await r.json();
      if (!r.ok) throw Error(d.error);
      setStatus(d);
    } catch (e: any) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }

  useEffect(() => {
    fetch('/api/config')
      .then((r) => r.json())
      .then((d) => setEmailConfigured(Boolean(d.emailConfigured)));
    const t = new URLSearchParams(location.search).get('token');
    if (t) {
      setToken(t);
      runVerify(t);
    }
  }, []);

  return (
    <main className="portal-login">
      <AuthVisualStage
        eyebrow="ACCOUNT VERIFICATION"
        title="Residency & token verification."
        subtitle="Email verification confirms ownership, while hostel residency remains strictly enforced via roster or Warden approval."
        phaseLabel="HM-VERIFY // DUAL GATE"
      />
      <section className="panel login-card corner-brackets">
        <form
        onSubmit={(e) => {
          e.preventDefault();
          runVerify(token);
        }}
      >
        <Link href="/login?mode=real" className="brand">
          <Building2 />
          HostelMind <span>AI</span>
        </Link>
        <h2>Account Verification</h2>
        <p>
          {emailConfigured === false
            ? 'No external email provider is configured. Hostel access is gated by Warden approval or the approved student roster.'
            : 'Verify your college email address using the token sent by the configured email provider.'}
        </p>
        <small>Important: Email verification alone never grants hostel residency access.</small>

        {error && (
          <div role="alert" className="error" style={{ marginTop: 12 }}>
            {error}
          </div>
        )}

        {status && (
          <div className="preview">
            <p>Email verified: {status.emailVerified ? 'Yes' : 'No'}</p>
            <p>Residency verified: {status.residencyVerified ? 'Yes' : 'Pending Warden review'}</p>
            <p>Account status: {status.approvalStatus}</p>
          </div>
        )}

        <label>
          Verification token
          <input value={token} onChange={(e) => setToken(e.target.value)} placeholder="Paste email verification token" required />
        </label>
        <button disabled={busy}>{busy ? 'Verifying…' : 'Verify Token'}</button>
        <Link href="/login?mode=real">← Back to Sign In</Link>
        </form>
      </section>
    </main>
  );
}
