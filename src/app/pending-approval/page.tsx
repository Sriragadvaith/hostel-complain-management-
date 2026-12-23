import Link from 'next/link';
import { Clock } from 'lucide-react';
import AuthVisualStage from '../../components/ui/AuthVisualStage';

export default function PendingApproval() {
  return (
    <main className="portal-login">
      <AuthVisualStage
        eyebrow="HOSTEL RESIDENCY CHECK"
        title="Pending Warden verification."
        subtitle="Students outside the pre-approved roster await manual residency validation by an authorized Warden before portal access unlocks."
        phaseLabel="HM-GATE // PENDING REVIEW"
      />
      <section className="panel login-card corner-brackets">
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
