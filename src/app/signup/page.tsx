"use client";
import { useState } from 'react';
import Link from 'next/link';
import { UserPlus, CheckCircle2 } from 'lucide-react';
import AuthVisualStage from '../../components/ui/AuthVisualStage';

export default function SignUp() {
  const [form, setForm] = useState({
    name: '',
    registration: '',
    email: '',
    mobile: '',
    college_name: '',
    branch: '',
    academic_year: '1st Year',
    block: 'A',
    floor: '2',
    room: '',
    password: '',
    confirmPassword: '',
  });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [result, setResult] = useState<any>(null);

  const setField = (k: string, v: string) => setForm((prev) => ({ ...prev, [k]: v }));

  return (
    <main className="portal-login" style={{ alignItems: 'start' }}>
      <div style={{ display: 'grid', gap: 16 }}>
        <AuthVisualStage
          eyebrow="REAL HOSTEL RESIDENCY REGISTRATION"
          title="Verified student onboarding."
          subtitle="Complaints, outpasses, gatepasses, and confidential welfare threads bind automatically to your registered identity and room allocation."
          phaseLabel="HM-SIGNUP // ROSTER VERIFIED"
          footerNote="Strict Student Role Enforcement"
        />
        <div className="actions" style={{ margin: 0 }}>
          <Link className="secondary button" href="/login?mode=real" data-magnetic="true">
            Already registered? Sign in →
          </Link>
          <Link className="secondary button" href="/login?mode=demo">
            Experience Demo
          </Link>
        </div>
      </div>

      <section className="panel login-card corner-brackets" style={{ maxWidth: 720 }}>
        <h2>
          <UserPlus size={20} style={{ verticalAlign: 'middle', marginRight: 8 }} />
          Create Student Account
        </h2>
        <p>Public signup only creates student accounts. Residency is verified via the approved hostel roster or Warden review.</p>

        {error && (
          <div role="alert" className="error">
            {error}
          </div>
        )}

        {result ? (
          <div className="preview">
            <span className="pill">
              <CheckCircle2 size={14} style={{ verticalAlign: 'middle', marginRight: 5 }} />
              {result.approvalStatus === 'APPROVED' ? 'APPROVED VIA HOSTEL ROSTER' : 'PENDING WARDEN APPROVAL'}
            </span>
            <h3 style={{ marginTop: 14 }}>Registration recorded</h3>
            <p>
              {result.residencyVerified
                ? 'Your roll number matched the approved hostel roster.'
                : 'Your registration was saved and sent to the Warden for hostel residency approval.'}
            </p>
            <p>
              <small>
                Email verification:{' '}
                {result.emailProviderConfigured
                  ? result.emailSent
                    ? 'Verification email sent. Note: Email verification alone does not grant hostel access without roster or Warden approval.'
                    : 'Delivery failed.'
                  : 'No email provider is configured on this server; no verification email was sent.'}
              </small>
            </p>
            <div className="actions">
              <Link className="button" href={result.approvalStatus === 'APPROVED' ? '/login?mode=real' : '/pending-approval'}>
                {result.approvalStatus === 'APPROVED' ? 'Proceed to Sign In →' : 'View Pending Approval Status →'}
              </Link>
            </div>
          </div>
        ) : (
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              setError('');
              if (form.password !== form.confirmPassword) {
                setError('Passwords do not match');
                return;
              }
              setBusy(true);
              try {
                const r = await fetch('/api/signup', {
                  method: 'POST',
                  headers: { 'Content-Type': 'application/json' },
                  body: JSON.stringify({ ...form, floor: Number(form.floor) }),
                });
                const d = await r.json();
                if (!r.ok) throw Error(d.error);
                setResult(d);
              } catch (err: any) {
                setError(err.message);
              } finally {
                setBusy(false);
              }
            }}
          >
            <div className="form-grid">
              <label>
                Full name
                <input value={form.name} onChange={(e) => setField('name', e.target.value)} required minLength={2} />
              </label>
              <label>
                College roll number
                <input
                  value={form.registration}
                  onChange={(e) => setField('registration', e.target.value)}
                  placeholder="e.g. 24CS1001"
                  required
                  minLength={3}
                />
              </label>
              <label>
                College email address
                <input type="email" value={form.email} onChange={(e) => setField('email', e.target.value)} required />
              </label>
              <label>
                Mobile number
                <input type="tel" value={form.mobile} onChange={(e) => setField('mobile', e.target.value)} required />
              </label>
              <label>
                College name
                <input value={form.college_name} onChange={(e) => setField('college_name', e.target.value)} required />
              </label>
              <label>
                Branch
                <input value={form.branch} onChange={(e) => setField('branch', e.target.value)} placeholder="e.g. CSE" required />
              </label>
              <label>
                Academic year
                <select value={form.academic_year} onChange={(e) => setField('academic_year', e.target.value)}>
                  {['1st Year', '2nd Year', '3rd Year', '4th Year', 'PG / Research'].map((y) => (
                    <option key={y}>{y}</option>
                  ))}
                </select>
              </label>
              <label>
                Hostel block
                <select value={form.block} onChange={(e) => setField('block', e.target.value)}>
                  {['A', 'B', 'C', 'D'].map((b) => (
                    <option key={b}>{b}</option>
                  ))}
                </select>
              </label>
              <label>
                Floor
                <select value={form.floor} onChange={(e) => setField('floor', e.target.value)}>
                  {['1', '2', '3', '4', '5'].map((f) => (
                    <option key={f} value={f}>
                      Floor {f}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                Room number
                <input value={form.room} onChange={(e) => setField('room', e.target.value)} placeholder="e.g. 204" required />
              </label>
              <label>
                Password (min 8 characters)
                <input type="password" value={form.password} onChange={(e) => setField('password', e.target.value)} minLength={8} required />
              </label>
              <label>
                Confirm password
                <input
                  type="password"
                  value={form.confirmPassword}
                  onChange={(e) => setField('confirmPassword', e.target.value)}
                  minLength={8}
                  required
                />
              </label>
            </div>
            <button disabled={busy}>{busy ? 'Submitting registration…' : 'Create Student Account →'}</button>
          </form>
        )}
      </section>
    </main>
  );
}
