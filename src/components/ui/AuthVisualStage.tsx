'use client';

import dynamic from 'next/dynamic';
import Link from 'next/link';
import { Shield } from 'lucide-react';
import CircularHud from './CircularHud';

const LiquidCoreScene = dynamic(() => import('../three/LiquidCoreScene'), {
  ssr: false,
  loading: () => (
    <div className="webgl-fallback auth" aria-hidden="true">
      <div className="fallback-orb" />
    </div>
  ),
});

interface AuthVisualStageProps {
  eyebrow: string;
  title: string;
  subtitle: string;
  phaseLabel?: string;
  footerNote?: string;
}

export default function AuthVisualStage({
  eyebrow,
  title,
  subtitle,
  phaseLabel = 'HM-AUTH // VERIFIED IDENTITY',
  footerNote = 'Monitored by HostelMind Autonomous Operations',
}: AuthVisualStageProps) {
  return (
    <section className="auth-visual-stage corner-brackets" data-cursor="VIEW INTELLIGENCE">
      <div className="auth-visual-canvas">
        <LiquidCoreScene variant="auth" />
      </div>

      <div className="hero-hud-layer" style={{ opacity: 0.72 }}>
        <CircularHud variant="auth" phaseLabel={phaseLabel} telemetryRight="HOSTELMIND OS" />
      </div>

      <div className="auth-visual-copy">
        <Link href="/" className="brand" data-magnetic="true" style={{ marginBottom: 22 }}>
          <Shield size={16} strokeWidth={1.6} />
          HOSTELMIND
          <span>AI OS</span>
        </Link>
      </div>

      <div className="auth-visual-copy login-intro">
        <span className="eyebrow">{eyebrow}</span>
        <h1>{title}</h1>
        <p style={{ maxWidth: 440, marginTop: 12 }}>{subtitle}</p>
        <div className="inline" style={{ marginTop: 18, marginBottom: 0 }}>
          <span className="pill">{footerNote}</span>
        </div>
      </div>
    </section>
  );
}
