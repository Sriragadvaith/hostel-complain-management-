import Link from 'next/link';
import { Building2, Clock } from 'lucide-react';

export default function PendingApproval() {
  return (
    <main className="login">
      <section className="panel" style={{ width: 'min(480px, 92vw)', padding: 36 }}>
        <Link href="/" className="brand" style={{ marginBottom: 24 }}>
          <Building2 />
          HostelMind <span>AI</span>
        </Link>
        <span className="eyebrow">HOSTEL RESIDENCY CHECK</span>
        <h1 style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <Clock size={26} color="#f59e0b" /> Pending Approval
        </h1>
        <p>
          Your student account has been registered, but hostel residency could not be automatically confirmed against the
          pre-approved hostel roster.
        </p>
        <p>
          An authorized Warden has been notified to review your roll number, college details, and room assignment. Once
          approved, sign in at the Real Hostel Portal using your email or college roll number.
        </p>
        <div className="actions">
          <Link className="button" href="/login?mode=real">
            Return to Sign In →
          </Link>
          <Link className="secondary button" href="/">
            Home
          </Link>
        </div>
      </section>
    </main>
  );
}
