'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import dynamic from 'next/dynamic';
import Link from 'next/link';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import {
  Activity,
  ArrowRight,
  Building2,
  CheckCircle2,
  Clock,
  Cpu,
  Lock,
  Network,
  Shield,
  Sparkles,
  UserPlus,
} from 'lucide-react';
import CircularHud from './ui/CircularHud';
import { usePrefersReducedMotion } from './three/webglSupport';
import type { TwinComplaint, TwinIncident } from './three/HostelTwin3D';

const LiquidCoreScene = dynamic(() => import('./three/LiquidCoreScene'), {
  ssr: false,
  loading: () => (
    <div className="webgl-fallback hero" aria-hidden="true">
      <div className="fallback-orb" />
    </div>
  ),
});

const HostelTwin3D = dynamic(() => import('./three/HostelTwin3D'), {
  ssr: false,
  loading: () => (
    <div className="webgl-stage" style={{ display: 'grid', placeItems: 'center' }}>
      <span className="pill">INITIALIZING 3D HOSTEL ARCHITECTURE…</span>
    </div>
  ),
});

const SAMPLE_TWIN_COMPLAINTS: TwinComplaint[] = [
  { id: 1, block: 'A', floor: 2, room: '201', priority: 'P1', status: 'CLASSIFIED', title: 'No water supply', department: 'Plumbing' },
  { id: 2, block: 'A', floor: 2, room: '203', priority: 'P1', status: 'ASSIGNED', title: 'Water ravatledu', department: 'Plumbing' },
  { id: 3, block: 'A', floor: 2, room: '205', priority: 'P1', status: 'IN_PROGRESS', title: 'Bathroom taps dry', department: 'Plumbing' },
  { id: 4, block: 'B', floor: 3, room: '304', priority: 'P2', status: 'ACKNOWLEDGED', title: 'Floor Wi-Fi drop', department: 'IT' },
  { id: 5, block: 'C', floor: 1, room: '108', priority: 'P2', status: 'IN_PROGRESS', title: 'Dryer fault', department: 'Laundry' },
];

const SAMPLE_TWIN_INCIDENTS: TwinIncident[] = [
  {
    id: 1,
    title: 'Suspected Block A Floor 2 Water Supply Incident',
    department: 'Plumbing',
    priority: 'P1',
    affectedRooms: ['201', '203', '205'],
    complaintCount: 3,
  },
];

const TRIAGE_SAMPLES = [
  { lang: 'ROMANIZED TELUGU', text: 'Anna maa floor lo water ravatledu', dept: 'Plumbing', priority: 'P1' },
  { lang: 'TELUGU SCRIPT', text: 'వాషింగ్ మెషిన్ లో బట్టలు ఇరుక్కుపోయాయి', dept: 'Laundry', priority: 'P2' },
  { lang: 'HINGLISH', text: 'Mess food quality aaj bilkul theek nahi hai', dept: 'Mess', priority: 'P2' },
  { lang: 'CONFIDENTIAL', text: 'Na roommate tho comfortable ga lenu', dept: 'Confidential Warden', priority: 'P1' },
];

const SLA_STAGES = [
  { time: 'T + 15s', title: 'Automated Reminder', desc: 'Checks technician acknowledgment and issues non-intrusive reminder.' },
  { time: 'T + 30s', title: 'Autonomous Reassignment', desc: 'Detects stall or rejection and routes to best available backup staff.' },
  { time: 'T + 45s', title: 'Supervisor Escalation', desc: 'Flags Department Admin with workload telemetry and SLA risk.' },
  { time: 'T + 60s', title: 'Chief Warden Escalation', desc: 'Elevates unresolved P1/stalled cases to human governance.' },
];

const LIFECYCLE_STEPS = ['Submitted', 'Understood', 'Assigned', 'In Progress', 'Verification', 'Resolved'];

export default function LandingExperience() {
  const reducedMotion = usePrefersReducedMotion();
  const rootRef = useRef<HTMLDivElement>(null);
  const [scrollProgress, setScrollProgress] = useState(0);
  const [twinBlock, setTwinBlock] = useState('A');
  const [twinFloor, setTwinFloor] = useState<number | null>(2);
  const [selectedRoomMsg, setSelectedRoomMsg] = useState('Click any 3D room unit to preview illustrative spatial state.');

  const heroScroll = useMemo(() => Math.min(1, Math.max(0, scrollProgress * 1.4)), [scrollProgress]);

  useEffect(() => {
    if (reducedMotion || typeof window === 'undefined') return;
    gsap.registerPlugin(ScrollTrigger);

    const ctx = gsap.context(() => {
      ScrollTrigger.create({
        start: 0,
        end: 'max',
        onUpdate: (self) => {
          setScrollProgress(self.progress);
        },
      });

      gsap.utils.toArray<HTMLElement>('.journey-reveal').forEach((el) => {
        gsap.fromTo(
          el,
          { opacity: 0, y: 20 },
          {
            opacity: 1,
            y: 0,
            duration: 0.75,
            ease: 'power2.out',
            scrollTrigger: {
              trigger: el,
              start: 'top 84%',
              once: true,
            },
          },
        );
      });
    }, rootRef);

    return () => {
      ctx.revert();
    };
  }, [reducedMotion]);

  return (
    <div ref={rootRef} className="cinematic-landing">
      {/* Subtle Top Minimal Navigation */}
      <nav className="cinematic-nav">
        <Link href="/" className="brand" data-magnetic="true">
          <Shield size={16} strokeWidth={1.6} />
          HOSTELMIND
          <span>AI OS</span>
        </Link>
        <div>
          <Link href="/command-center" data-cursor="VIEW INTELLIGENCE">
            Command Center
          </Link>
          <Link href="/demo" data-cursor="EXPLORE">
            Jury Demo
          </Link>
          <Link href="/signup" data-cursor="ENTER SYSTEM">
            Sign Up
          </Link>
          <Link href="/login?mode=real" className="button" style={{ padding: '8px 14px' }} data-magnetic="true" data-cursor="ENTER SYSTEM">
            Portal
          </Link>
        </div>
      </nav>

      {/* SECTION 1 — LIVING INTELLIGENCE CORE */}
      <section className="hero-stage" data-cursor="SCROLL DOWN">
        <div className="hero-canvas-layer">
          <LiquidCoreScene variant="hero" scrollProgress={heroScroll} />
        </div>

        <div className="hero-hud-layer">
          <CircularHud
            variant="hero"
            phaseLabel="HM-CORE // LIQUID INTELLIGENCE"
            telemetryRight="MULTI-AGENT AUTONOMOUS OS"
          />
        </div>

        <div className="hero-centerpiece corner-brackets">
          <span className="eyebrow">AUTONOMOUS HOSTEL INTELLIGENCE</span>
          <h1 className="display-title">H O S T E L M I N D</h1>
          <p className="hero-tagline">From Complaint to Confirmed Resolution.</p>

          <div className="hero-cta-row">
            <Link
              href="/login?mode=real"
              className="button hud-cta"
              data-magnetic="true"
              data-cursor="ENTER SYSTEM"
            >
              ENTER HOSTELMIND <ArrowRight size={14} />
            </Link>
            <Link
              href="/login?mode=demo"
              className="button hud-cta hud-cta-ghost"
              data-magnetic="true"
              data-cursor="EXPLORE"
            >
              EXPERIENCE LIVE DEMO
            </Link>
          </div>

          <div style={{ marginTop: 22 }}>
            <Link href="/signup" style={{ fontSize: 11, letterSpacing: '0.16em', color: 'var(--silver)', textTransform: 'uppercase' }}>
              New Resident? Register Real Account →
            </Link>
          </div>
        </div>
      </section>

      {/* SECTION 2 — UNDERSTAND */}
      <section className="journey-section journey-reveal" data-cursor="VIEW INTELLIGENCE">
        <div className="journey-grid">
          <div>
            <span className="eyebrow">02 // MULTILINGUAL COMPLAINT UNDERSTANDING</span>
            <h2>Every complaint deserves a resolution.</h2>
            <p>
              An autonomous AI system that understands, investigates, coordinates and verifies hostel complaint resolution across English, Telugu, Romanized Telugu, Hindi, and Hinglish without exposing private resident welfare threads.
            </p>
            <div className="inline" style={{ marginTop: 18 }}>
              <span className="pill">Gemini Flash Structured Triage</span>
              <span className="pill">Zod Schema Guarded</span>
              <span className="pill">Confidentiality Firewall</span>
            </div>
          </div>

          <div className="monolith-card corner-brackets">
            <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 14 }}>
              <span className="eyebrow" style={{ margin: 0 }}>SEMANTIC TRIAGE MATRIX</span>
              <Sparkles size={15} color="#ffffff" />
            </div>
            <div style={{ display: 'grid', gap: 10 }}>
              {TRIAGE_SAMPLES.map((s) => (
                <div
                  key={s.lang}
                  style={{
                    padding: '12px 14px',
                    border: '1px solid var(--line)',
                    borderRadius: 4,
                    background: '#050505',
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    gap: 10,
                  }}
                >
                  <div>
                    <small style={{ display: 'block', letterSpacing: '0.14em' }}>{s.lang}</small>
                    <span style={{ fontSize: 12, color: 'var(--pure-white)' }}>“{s.text}”</span>
                  </div>
                  <div style={{ textAlign: 'right', flexShrink: 0 }}>
                    <span className={`priority ${s.priority}`}>{s.priority}</span>
                    <small style={{ display: 'block', marginTop: 4 }}>{s.dept}</small>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* SECTION 3 — INVESTIGATE */}
      <section className="journey-section journey-reveal" data-cursor="VIEW INTELLIGENCE">
        <div className="journey-grid">
          <div className="monolith-card corner-brackets">
            <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 14 }}>
              <span className="eyebrow" style={{ margin: 0 }}>SHARED INCIDENT INTELLIGENCE</span>
              <Network size={15} color="#ffffff" />
            </div>
            <svg viewBox="0 0 420 190" style={{ width: '100%', height: 'auto' }} aria-hidden="true">
              <line x1="72" y1="44" x2="220" y2="95" stroke="rgba(255,255,255,0.45)" strokeDasharray="5 5" className="event-connection" />
              <line x1="72" y1="95" x2="220" y2="95" stroke="rgba(255,255,255,0.45)" strokeDasharray="5 5" className="event-connection" />
              <line x1="72" y1="146" x2="220" y2="95" stroke="rgba(255,255,255,0.45)" strokeDasharray="5 5" className="event-connection" />
              <line x1="220" y1="95" x2="352" y2="95" stroke="#f43f5e" strokeWidth="1.5" />

              {[
                { y: 44, label: 'RM 201 · No water' },
                { y: 95, label: 'RM 203 · Water ravatledu' },
                { y: 146, label: 'RM 205 · Taps dry' },
              ].map((n) => (
                <g key={n.label}>
                  <rect x="10" y={n.y - 16} width="132" height="32" rx="4" fill="#0d0d10" stroke="rgba(255,255,255,0.2)" />
                  <text x="20" y={n.y + 4} fill="#e8e8e8" fontSize="9.5" fontFamily="monospace">{n.label}</text>
                </g>
              ))}

              <circle cx="220" cy="95" r="24" fill="#141414" stroke="#ffffff" strokeWidth="1.4" />
              <text x="220" y="98" textAnchor="middle" fill="#ffffff" fontSize="8.5" fontFamily="monospace">CLUSTER</text>

              <rect x="304" y="68" width="108" height="54" rx="4" fill="rgba(244,63,94,0.12)" stroke="#f43f5e" />
              <text x="358" y="90" textAnchor="middle" fill="#fda4af" fontSize="8.5" fontFamily="monospace">PARENT INCIDENT</text>
              <text x="358" y="106" textAnchor="middle" fill="#ffffff" fontSize="8" fontFamily="monospace">3 LINKED · 1 DISPATCH</text>
            </svg>
          </div>

          <div>
            <span className="eyebrow">03 // CORRELATION & ROOT-CAUSE CLUSTERING</span>
            <h2>Related reports converge into one coordinated incident.</h2>
            <p>
              When multiple rooms on the same floor report matching symptoms across languages, HostelMind links individual complaints under one parent maintenance incident while preserving individual verification and privacy boundaries.
            </p>
          </div>
        </div>
      </section>

      {/* SECTION 4 — COORDINATE */}
      <section className="journey-section journey-reveal" data-cursor="EXPLORE">
        <div className="journey-grid">
          <div>
            <span className="eyebrow">04 // AUTONOMOUS ROUTING & STAFF ALLOCATION</span>
            <h2>Deterministic assignment across eight hostel departments.</h2>
            <p>
              Technicians are matched dynamically by specialization, real-time shift availability, workload balance, and hostel block. If a specialist rejects or stalls, HostelMind re-allocates automatically without human bottleneck.
            </p>
          </div>
          <div className="monolith-card corner-brackets">
            <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 14 }}>
              <span className="eyebrow" style={{ margin: 0 }}>ROUTING TARGETS</span>
              <Cpu size={15} color="#ffffff" />
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: 10 }}>
              {[
                ['Laundry', 'Washers & Dryers'],
                ['Plumbing', 'Leaks & Supply'],
                ['Electrical', 'Power, Fans, Lighting'],
                ['IT Infrastructure', 'Campus Wi-Fi Nodes'],
                ['Mess & Hygiene', 'Dining Quality'],
                ['Housekeeping', 'Floor Sanitation'],
                ['Infrastructure', 'Furniture & Civil'],
                ['Confidential Warden', 'Encrypted Welfare'],
              ].map(([dept, scope]) => (
                <div key={dept} style={{ padding: 12, border: '1px solid var(--line)', borderRadius: 4, background: '#050505' }}>
                  <strong style={{ fontSize: 12, display: 'block', color: 'var(--pure-white)' }}>{dept}</strong>
                  <small>{scope}</small>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* SECTION 5 — MONITOR */}
      <section className="journey-section journey-reveal" data-cursor="VIEW INTELLIGENCE">
        <div className="journey-grid">
          <div className="monolith-card corner-brackets" style={{ display: 'grid', placeItems: 'center', minHeight: 280 }}>
            <CircularHud
              variant="compact"
              phaseLabel="SLA WATCH"
              telemetryRight="WORKER ACTIVE"
            />
            <p style={{ marginTop: 14, textAlign: 'center', fontSize: 12 }}>
              Persistent SQLite-backed worker executes transaction-safe deadline sweeps even with all browser tabs closed.
            </p>
          </div>
          <div>
            <span className="eyebrow">05 // AUTONOMOUS SLA MONITORING</span>
            <h2>Every ticket carries an active autonomous heartbeat.</h2>
            <div style={{ display: 'grid', gap: 10, marginTop: 18 }}>
              {SLA_STAGES.map((st) => (
                <div key={st.time} style={{ padding: 12, border: '1px solid var(--line)', borderRadius: 4, display: 'flex', gap: 14, alignItems: 'center' }}>
                  <span className="pill" style={{ minWidth: 74, justifyContent: 'center' }}>
                    <Clock size={11} /> {st.time}
                  </span>
                  <div>
                    <strong style={{ display: 'block', fontSize: 12 }}>{st.title}</strong>
                    <small>{st.desc}</small>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* SECTION 6 — VERIFY */}
      <section className="journey-section journey-reveal" data-cursor="EXPLORE">
        <div style={{ maxWidth: 920 }}>
          <span className="eyebrow">06 // CLOSED-LOOP VERIFICATION & PRIVACY</span>
          <h2>No complaint closes until the student confirms the fix.</h2>
          <p>
            Work marked complete enters verification rather than closing silently. Unresolved or partial fixes automatically reopen, log resident feedback, reconsider staff allocation, and escalate recurring failures.
          </p>
          <div className="lifecycle-stepper" style={{ marginTop: 24 }}>
            {LIFECYCLE_STEPS.map((step, idx) => (
              <span key={step} className={`lifecycle-step ${idx < 5 ? 'done' : 'current'}`}>
                <CheckCircle2 size={11} style={{ marginRight: 5, verticalAlign: 'middle' }} />
                {step}
              </span>
            ))}
          </div>
          <div className="inline" style={{ marginTop: 14 }}>
            <span className="pill"><Lock size={11} /> Confidential Safety Threads Isolated from Public AI & Heatmaps</span>
            <span className="pill"><Activity size={11} /> Cryptographic Outpass & Gatepass QR Validation</span>
          </div>
        </div>
      </section>

      {/* SECTION 7 — DIGITAL HOSTEL */}
      <section className="journey-section journey-reveal" data-cursor="EXPLORE">
        <div className="section-heading">
          <div>
            <span className="eyebrow">07 // INTERACTIVE ARCHITECTURAL TWIN</span>
            <h2>Three hostel blocks rendered in live 3D spatial state.</h2>
          </div>
          <span className="pill">
            <Building2 size={12} /> ILLUSTRATIVE TOPOLOGY PREVIEW (LIVE DB INSIDE PORTAL)
          </span>
        </div>

        <HostelTwin3D
          complaints={SAMPLE_TWIN_COMPLAINTS}
          incidents={SAMPLE_TWIN_INCIDENTS}
          activeBlock={twinBlock}
          activeFloor={twinFloor}
          onSelectBlock={setTwinBlock}
          onSelectFloor={setTwinFloor}
          onSelectRoom={(blk, room, list) =>
            setSelectedRoomMsg(
              list.length
                ? `Block ${blk} · Room ${room}: ${list.map((c) => `${c.title} (${c.department})`).join('; ')}`
                : `Block ${blk} · Room ${room}: All illustrative sensors nominal.`,
            )
          }
          height={420}
          illustrativeBadge="ILLUSTRATIVE PREVIEW"
        />
        <small className="hud-mono">{selectedRoomMsg}</small>
      </section>

      {/* SECTION 8 — ENTER THE SYSTEM */}
      <section className="journey-section journey-reveal" data-cursor="ENTER SYSTEM">
        <div className="section-heading">
          <div>
            <span className="eyebrow">08 // DEPLOYMENT ENTRY</span>
            <h2>Choose your operational workspace.</h2>
          </div>
        </div>

        <div className="demo-grid">
          <div className="monolith-card corner-brackets">
            <span className="eyebrow">PRODUCTION PORTAL</span>
            <h3>Real Hostel Workspace</h3>
            <p>
              Sign in with registered resident credentials, roster-verified accounts, Chief Warden, Department Admin, Technician, or Gate Officer accounts.
            </p>
            <div className="actions" style={{ marginBottom: 0 }}>
              <Link href="/login?mode=real" className="button" data-magnetic="true">
                ENTER HOSTELMIND <ArrowRight size={14} />
              </Link>
              <Link href="/signup" className="button secondary">
                <UserPlus size={14} /> Student Sign Up
              </Link>
            </div>
          </div>

          <div className="monolith-card corner-brackets">
            <span className="eyebrow">DEMONSTRATION SANDBOX</span>
            <h3>Experience Live Demo</h3>
            <p>
              Explore seeded accounts, test multilingual Gemini triage, or run Scenarios A–H inside the isolated demonstration environment without touching production data.
            </p>
            <div className="actions" style={{ marginBottom: 0 }}>
              <Link href="/login?mode=demo" className="button" data-magnetic="true">
                EXPERIENCE LIVE DEMO
              </Link>
              <Link href="/demo" className="button secondary">
                Scenarios A–H
              </Link>
            </div>
          </div>

          <div className="monolith-card corner-brackets">
            <span className="eyebrow">3D AI NETWORK</span>
            <h3>AI Command Center</h3>
            <p>
              Inspect the 10-agent orchestrator, real-time tool execution logs, active monitoring countdown timers, and shared maintenance incidents.
            </p>
            <div className="actions" style={{ marginBottom: 0 }}>
              <Link href="/command-center" className="button secondary" data-magnetic="true">
                Open AI Command Center
              </Link>
            </div>
          </div>
        </div>

        <footer style={{ marginTop: 64 }}>
          <span>HOSTELMIND AI // AUTONOMOUS HOSTEL OPERATIONS SYSTEM</span>
          <span>FROM COMPLAINT TO CONFIRMED RESOLUTION</span>
        </footer>
      </section>
    </div>
  );
}
