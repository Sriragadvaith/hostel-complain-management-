"use client";
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { Building2 } from 'lucide-react';
import AuthVisualStage from '../../components/ui/AuthVisualStage';

export default function ActivateStaff() {
  const [token, setToken] = useState('');
  const [invite, setInvite] = useState<any>(null);
  const [name, setName] = useState('');
  const [mobile, setMobile] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [error, setError] = useState('');
  const [done, setDone] = useState(false);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const t = new URLSearchParams(location.search).get('token') || '';
    setToken(t);
    if (t) {
      fetch('/api/invite?token=' + encodeURIComponent(t))
        .then(async (r) => {
          const d = await r.json();
          if (!r.ok) throw Error(d.error);
          setInvite(d);
          setName(d.name || '');
        })
        .catch((e) => setError(e.message));
    }
  }, []);

  return (
    <main className="portal-login">
      <AuthVisualStage
        eyebrow="STAFF INVITATION"
        title="Authorized role activation."
        subtitle="Activated department administrators, technicians, wardens, and gate staff receive role-scoped operational authority."
        phaseLabel="HM-STAFF // INVITE ACTIVATION"
      />
      <section className="panel login-card corner-brackets">
        <form
        onSubmit={async (e) => {
          e.preventDefault();
          setBusy(true);
          setError('');
          try {
            const r = await fetch('/api/invite-accept', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ token, name, mobile, password, confirmPassword }),
            });
            const d = await r.json();
            if (!r.ok) throw Error(d.error);
            setDone(true);
          } catch (err: any) {
            setError(err.message);
          } finally {
            setBusy(false);
          }
        }}
      >
        <Link href="/" className="brand">
          <Building2 />
          HostelMind <span>AI</span>
        </Link>
        <h2>Staff Account Activation</h2>
        {error && (
          <div role="alert" className="error">
            {error}
          </div>
        )}
        {done ? (
          <div className="preview">
            <p>Your authorized {invite?.title_role || invite?.role} account is active.</p>
            <Link className="button" href="/login?mode=real">
              Sign in to Real Hostel Portal →
            </Link>
          </div>
        ) : invite ? (
          <>
            <p>
              Assigned Role: <strong>{invite.title_role || invite.role}</strong>
              {invite.department ? ` (${invite.department})` : ''} · {invite.email}
            </p>
            <label>
              Full name
              <input value={name} onChange={(e) => setName(e.target.value)} required />
            </label>
            <label>
              Mobile number
              <input type="tel" value={mobile} onChange={(e) => setMobile(e.target.value)} required />
            </label>
            <label>
              Password (min 8 characters)
              <input type="password" minLength={8} value={password} onChange={(e) => setPassword(e.target.value)} required />
            </label>
            <label>
              Confirm password
              <input type="password" minLength={8} value={confirmPassword} onChange={(e) => setConfirmPassword(e.target.value)} required />
            </label>
            <button disabled={busy}>{busy ? 'Activating…' : 'Activate Staff Account'}</button>
          </>
        ) : (
          <p>{token ? 'Checking invitation…' : 'No invitation token provided.'}</p>
        )}
        <Link href="/login?mode=real">← Go to Sign In</Link>
        </form>
      </section>
    </main>
  );
}
