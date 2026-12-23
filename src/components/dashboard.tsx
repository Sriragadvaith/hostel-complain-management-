"use client";
import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import dynamic from 'next/dynamic';
import {
  Activity,
  Building2,
  LayoutDashboard,
  Network,
  Play,
  LogOut,
  CheckCircle2,
  Clock,
  AlertTriangle,
  ArrowUpRight,
  RotateCcw,
  ShieldAlert,
  QrCode,
} from 'lucide-react';
import { ResponsiveContainer, BarChart, Bar, XAxis, Tooltip } from 'recharts';

const CommandNetwork3D = dynamic(() => import('./three/CommandNetwork3D'), { ssr: false });
const HostelTwin3D = dynamic(() => import('./three/HostelTwin3D'), { ssr: false });

const AGENT_NAMES = [
  'Triage',
  'Routing',
  'Priority',
  'Investigation',
  'Dispatch',
  'Monitoring',
  'Escalation',
  'Verification',
  'Permission Assistance',
  'Intelligence',
];

const JURY_SCENARIOS = [
  {
    id: 'A',
    title: 'A. Telugu washing machine complaint',
    desc: 'Submits a Telugu laundry report; Gemini classifies, routes to Laundry, and assigns Laundry Specialist.',
    button: 'Run Scenario A',
  },
  {
    id: 'B',
    title: 'B. Multiple water complaints → shared incident',
    desc: 'Submits 3 multilingual water complaints on the same floor to form 1 suspected incident & 1 coordinated assignment.',
    button: 'Run Scenario B',
  },
  {
    id: 'C',
    title: 'C. Technician rejection & auto-reassignment',
    desc: 'Creates an Electrical fault, records primary technician rejection, and reassigns to an alternate technician.',
    button: 'Run Scenario C',
  },
  {
    id: 'D',
    title: 'D. Unattended complaint & escalation',
    desc: 'Creates an unacknowledged complaint with live 15s/30s/45s/60s monitoring countdowns for autonomous escalation.',
    button: 'Run Scenario D',
  },
  {
    id: 'E',
    title: 'E. Confidential roommate complaint',
    desc: 'Routes directly to Warden HUMAN_REVIEW, bypassing AI inference, technician dispatch, and public heatmap.',
    button: 'Run Scenario E',
  },
  {
    id: 'F',
    title: 'F. Outpass approval & QR verification',
    desc: 'Submits a student Outpass, approves as Warden, generates a server-signed QR, and exposes Gate verification.',
    button: 'Run Scenario F',
  },
  {
    id: 'G',
    title: 'G. Student dissatisfaction & reopening',
    desc: 'Completes a Plumbing repair, records student unresolved feedback (1/5), reopens, and dispatches alternate staff.',
    button: 'Run Scenario G',
  },
  {
    id: 'H',
    title: 'H. Administrative intelligence & recurring trends',
    desc: 'Analyzes non-confidential DB aggregates via Gemini to identify recurring departments, rooms, and recommendations.',
    button: 'Run Scenario H',
  },
];

export default function Dashboard({ view }: { view: string }) {
  const [data, setData] = useState<any>(null);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [text, setText] = useState('');
  const [privateCase, setPrivate] = useState(false);
  const [preview, setPreview] = useState<any>(null);
  const [busy, setBusy] = useState(false);
  const [selected, setSelected] = useState<any>(null);
  const [block, setBlock] = useState('A');
  const [floor, setFloor] = useState(2);
  const [aiSummary, setAiSummary] = useState<any>(null);
  const [demoResult, setDemoResult] = useState<any>(null);
  const [passActionResult, setPassActionResult] = useState<any>(null);
  const [agentFilter, setAgentFilter] = useState('All');
  const [now, setNow] = useState(() => Date.now());
  const signingOut = useRef(false);

  async function refresh() {
    if (signingOut.current) return;
    try {
      const r = await fetch('/api/state');
      if (signingOut.current) return;
      if (r.status === 401) {
        location.href = '/login?next=' + encodeURIComponent(location.pathname + location.search);
        return;
      }
      const d = await r.json();
      if ((view === 'command-center' || view === 'demo' || view === 'warden') && d.user.role !== 'warden') {
        location.href = '/' + d.user.role;
        return;
      }
      setData(d);
    } catch {
      setError('Connection interrupted. Retrying…');
    }
  }

  useEffect(() => {
    refresh();
    const poll = setInterval(refresh, 2500);
    const clock = setInterval(() => setNow(Date.now()), 1000);
    return () => {
      clearInterval(poll);
      clearInterval(clock);
    };
  }, []);

  async function action(path: string, body: any) {
    setBusy(true);
    setError('');
    setNotice('');
    try {
      const r = await fetch('/api/' + path, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });
      const d = await r.json();
      if (!r.ok) throw Error(d.error);
      if (path !== 'logout') await refresh();
      return d;
    } catch (e: any) {
      setError(e.message);
      return null;
    } finally {
      setBusy(false);
    }
  }

  if (!data) return <div className="loading">Connecting to your workspace…{error}</div>;

  const { user, history } = data;
  const operations = [...history, ...(data.agentEvents || [])].sort((a: any, b: any) => b.created - a.created);
  const filteredOperations =
    agentFilter === 'All' ? operations : operations.filter((op: any) => op.agent === agentFilter);
  const complaints = data.complaints.filter((c: any) => !c.confidential);
  const active = complaints.filter((c: any) => c.status !== 'RESOLVED');
  const departments = Array.from(new Set<string>(complaints.map((c: any) => String(c.department || c.category))));
  const counts = departments.map((name) => ({
    name,
    total: complaints.filter((c: any) => !c.confidential && (c.department || c.category) === name).length,
  }));
  const topDept = [...counts].sort((a, b) => b.total - a.total)[0];
  const chosen = selected && complaints.find((c: any) => c.id === selected.id);
  const workerActive = Boolean(data.workerLock?.expires && data.workerLock.expires > now);
  const pendingJobs = (data.jobs || []).slice().sort((a: any, b: any) => a.due - b.due);

  return (
    <div className="app">
      <aside>
        <Link href="/" className="brand">
          <Building2 />
          HostelMind <span>AI</span>
        </Link>
        <small>WORKSPACE</small>
        <Link className={view === user.role ? 'active' : ''} href={'/' + user.role}>
          <LayoutDashboard size={18} />
          Overview
        </Link>
        {user.role === 'warden' && (
          <>
            <Link className={view === 'command-center' ? 'active' : ''} href="/command-center">
              <Network size={18} />
              AI command center
            </Link>
            <Link className={view === 'demo' ? 'active' : ''} href="/demo">
              <Play size={18} />
              Jury demonstration
            </Link>
            <Link href="/gate">
              <QrCode size={18} />
              Gate verification
            </Link>
          </>
        )}
        <div className="sidebar-bottom">
          <span className={workerActive ? 'status status-live' : 'status status-warn'}>
            ● {workerActive ? `Worker active (PID ${data.workerLock.owner})` : 'Worker lease idle'}
          </span>
          <small>{data.demo ? 'DEMO MODE · accelerated timers' : 'Normal operating deadlines'}</small>
          <button
            className="ghost"
            onClick={async () => {
              signingOut.current = true;
              await action('logout', {});
              location.href = '/login';
            }}
          >
            <LogOut size={16} />
            Sign out
          </button>
        </div>
      </aside>

      <main className="workspace">
        <header>
          <span>
            Workspace <b>/ {view.replace('-', ' ')}</b>
          </span>
          <span className="avatar">{user.name[0]}</span>
        </header>

        <div className="page-title">
          <div>
            <span className="eyebrow">
              {user.role === 'student' ? `BLOCK ${user.block} · ROOM ${user.room}` : 'HOSTEL OPERATIONS / LIVE DATABASE'}
            </span>
            <h1>
              {view === 'command-center'
                ? 'Intelligence in motion.'
                : view === 'demo'
                  ? 'See the system follow through.'
                  : `Good day, ${user.name.split(' ')[0]}.`}
            </h1>
            <p>
              {view === 'command-center'
                ? 'Every operation, visible. Every outcome, accountable.'
                : 'A clearer picture of your hostel. A better day for everyone.'}
            </p>
          </div>
          <span className="pill">{data.provider}</span>
        </div>

        {error && (
          <div className="error" role="alert">
            {error}
          </div>
        )}
        {notice && (
          <div className="preview" role="status">
            <p>{notice}</p>
          </div>
        )}

        <div className="metrics">
          {[
            [Activity, 'Active complaints', active.length],
            [AlertTriangle, 'Critical priority', active.filter((c: any) => c.priority === 'P1' && !c.confidential).length],
            [Clock, 'Awaiting verification', complaints.filter((c: any) => c.status === 'PENDING_VERIFICATION').length],
            [CheckCircle2, 'Resolved', complaints.length - active.length],
          ].map(([Icon, label, value]: any) => (
            <article key={label}>
              <div>
                <span>{label}</span>
                <Icon size={18} />
              </div>
              <strong>{value}</strong>
              <small>From authorized records</small>
            </article>
          ))}
        </div>

        {user.role === 'student' && (
          <section className="panel assistant">
            <div>
              <span className="eyebrow">YOUR AI MAINTENANCE ASSISTANT</span>
              <h2>What’s wrong in your hostel today?</h2>
              <p>Describe it in your own words. English, Telugu or Hindi.</p>
            </div>
            <textarea
              aria-label="Complaint description"
              value={text}
              onChange={(e) => {
                setText(e.target.value);
                setPreview(null);
              }}
              placeholder="Anna maa room lo fan work avvatledu…"
            />
            <label className="inline">
              <input type="checkbox" checked={privateCase} onChange={(e) => setPrivate(e.target.checked)} />
              Confidential report — restricted human review
            </label>
            <button
              disabled={busy || text.length < 5}
              onClick={async () =>
                setPreview(
                  privateCase
                    ? { title: 'Confidential report', category: 'Human review', priority: 'P1', provider: 'LOCAL FALLBACK' }
                    : await action('preview', { description: text })
                )
              }
            >
              Review extracted details <ArrowUpRight size={16} />
            </button>
            {preview && (
              <div className="preview">
                <input aria-label="Complaint text" value={text} onChange={(e) => setText(e.target.value)} />
                <p>
                  {preview.category} · {preview.priority} · {preview.provider}
                </p>
                <button
                  disabled={busy}
                  onClick={async () => {
                    const d = await action('create', { description: text, confidential: privateCase });
                    if (d) {
                      setText('');
                      setPreview(null);
                    }
                  }}
                >
                  Confirm and submit
                </button>
              </div>
            )}
          </section>
        )}

        {user.role === 'technician' && (
          <section className="panel">
            <h2>Your shift</h2>
            <button onClick={() => action('availability', { available: true })}>Set available</button>{' '}
            <button className="secondary" onClick={() => action('availability', { available: false })}>
              Set offline
            </button>
          </section>
        )}

        {view === 'demo' && !data.demo && (
          <section className="panel">
            <h2>Demo Mode Only</h2>
            <p>
              Real Hostel accounts are strictly isolated from fictional demonstration workflows. Sign in at{' '}
              <Link href="/login?mode=demo">Experience Demo</Link> to run Scenarios A–H.
            </p>
          </section>
        )}

        {view === 'demo' && data.demo && (
          <section className="panel">
            <div className="section-heading">
              <div>
                <span className="eyebrow">REAL OPERATIONS · FICTIONAL ACCOUNTS</span>
                <h2>Launch a demonstration</h2>
              </div>
              {data.demo && (
                <button
                  className="secondary"
                  disabled={busy}
                  onClick={async () => {
                    const res = await action('demo-reset', {});
                    if (res) {
                      setDemoResult(null);
                      setPassActionResult(null);
                      setNotice(`Safe demo reset complete: cleared fictional demo runs and restored ${res.restoredBaseline} baseline historical records.`);
                    }
                  }}
                >
                  <RotateCcw size={15} />
                  Reset fictional demo data
                </button>
              )}
            </div>
            <p>
              Every button executes genuine backend workflows, Gemini inference, SQLite persistence, and worker scheduling on
              fictional campus-1 demo records only.
            </p>

            <div className="demo-grid">
              {JURY_SCENARIOS.map((sc) => (
                <article className="demo-card" key={sc.id}>
                  <div>
                    <h3>{sc.title}</h3>
                    <p>{sc.desc}</p>
                  </div>
                  <button
                    disabled={busy || !data.demo}
                    onClick={async () => {
                      setPassActionResult(null);
                      const res = await action('demo', { scenario: sc.id });
                      if (res) setDemoResult({ scenario: sc.title, ...res });
                    }}
                  >
                    {sc.button}
                  </button>
                </article>
              ))}
            </div>

            <div className="actions">
              <button
                className="secondary"
                disabled={busy}
                onClick={async () => {
                  const res = await action('tick', { advanceMs: 65000 });
                  if (res) setNotice('Simulated +65s monitoring clock: pending reminder/reassignment/escalation actions executed.');
                }}
              >
                <Clock size={15} />
                Advance SLA clock (+65s)
              </button>
              <Link className="secondary button" href="/command-center">
                Open AI command center →
              </Link>
              <Link className="secondary button" href="/warden">
                Open Warden workspace →
              </Link>
            </div>

            {demoResult && (
              <div className="preview">
                <h3>Result: {demoResult.scenario}</h3>
                {demoResult.steps?.map((step: string, idx: number) => (
                  <p key={idx}>• {step}</p>
                ))}
                {demoResult.items?.map((item: any) => (
                  <p key={item.id}>
                    <button
                      type="button"
                      className="secondary"
                      onClick={() => {
                        if (!item.confidential) setSelected(item);
                      }}
                    >
                      HM-{item.id} · {item.title} · {item.department} · {item.priority} · {item.status} · {item.provider}
                      {item.incident_id ? ` · Incident #${item.incident_id}` : ''}
                      {item.reopens ? ` · Reopens: ${item.reopens}` : ''}
                    </button>
                  </p>
                ))}
                {demoResult.pass && (
                  <div className="preview">
                    <span className="eyebrow">
                      {demoResult.pass.kind} #{demoResult.pass.id} · {demoResult.pass.status}
                    </span>
                    <div className="watermark">DEMO ONLY — NOT VALID FOR REAL HOSTEL EXIT</div>
                    <img className="qr" src={demoResult.pass.qr} alt="Server-validated demo outpass QR" />
                    <p>
                      <small>
                        Verification URL: <code>{demoResult.pass.verifyUrl}</code>
                      </small>
                    </p>
                    <div className="actions">
                      {['validate', 'checkout', 'return'].map((op) => (
                        <button
                          key={op}
                          disabled={busy}
                          onClick={async () => {
                            const r = await action('pass-action', { token: demoResult.pass.token, operation: op });
                            if (r) setPassActionResult(r);
                          }}
                        >
                          Gate {op}
                        </button>
                      ))}
                      <Link className="secondary button" href={'/gate?token=' + encodeURIComponent(demoResult.pass.token)}>
                        Open in Gate Portal →
                      </Link>
                    </div>
                    {passActionResult && (
                      <p role="status">
                        <strong>
                          Pass #{passActionResult.id}: {passActionResult.status}
                        </strong>{' '}
                        ({passActionResult.valid ? 'Valid' : 'Inactive'})
                      </p>
                    )}
                  </div>
                )}
                {demoResult.intelligence && (
                  <div className="preview">
                    <span className="pill">{demoResult.intelligence.provider}</span>
                    <p>{demoResult.intelligence.summary}</p>
                    {demoResult.intelligence.recurringRooms?.length > 0 && (
                      <p>
                        <small>
                          Recurring locations:{' '}
                          {demoResult.intelligence.recurringRooms.map((r: any) => `${r.room} (${r.count})`).join(', ')}
                        </small>
                      </p>
                    )}
                    {demoResult.intelligence.recommendations?.map((rec: string, i: number) => (
                      <p key={i}>• {rec}</p>
                    ))}
                  </div>
                )}
              </div>
            )}
          </section>
        )}

        {view === 'command-center' && (
          <section className="panel">
            <div className="section-heading">
              <h2>Ten roles. One shared state.</h2>
              <span className="pill">
                DATABASE-BACKED MEMORY · {data.providerHealth?.model || 'gemini'} · {pendingJobs.length} ACTIVE TIMERS
              </span>
            </div>

            <div className="actions">
              <button disabled={busy} onClick={() => action('ai-health', {})}>
                Verify Gemini connection
              </button>
              <button
                disabled={busy}
                onClick={async () => {
                  const s = await action('ai-summary', {});
                  if (s) setAiSummary(s);
                }}
              >
                Generate live AI brief
              </button>
              <button
                className="secondary"
                disabled={busy}
                onClick={async () => {
                  const res = await action('tick', {});
                  if (res) setNotice('Executed immediate monitoring & pass expiry cycle.');
                }}
              >
                Run monitoring cycle
              </button>
              <button
                className="secondary"
                disabled={busy}
                onClick={async () => {
                  const res = await action('tick', { advanceMs: 65000 });
                  if (res) setNotice('Advanced monitoring clock by +65s and executed pending escalation checks.');
                }}
              >
                Advance SLA clock (+65s)
              </button>
            </div>

            {aiSummary && (
              <div className="preview">
                <span className="pill">{aiSummary.provider}</span>
                <p>{aiSummary.summary}</p>
                {aiSummary.recommendations?.map((r: string) => (
                  <p key={r}>• {r}</p>
                ))}
              </div>
            )}

            <CommandNetwork3D
              operations={operations}
              pendingJobs={pendingJobs}
              selectedAgent={agentFilter === 'All' ? null : agentFilter}
              onSelectAgent={(agent) => setAgentFilter((prev) => (prev === agent ? 'All' : agent))}
              providerStatus={data.provider}
              height={440}
            />

            <div className="agents">
              {AGENT_NAMES.map((agent) => {
                const events = operations.filter((h: any) => h.agent === agent);
                const isRecent = events.some((h: any) => now - h.created < 20000);
                const isSelected = agentFilter === agent;
                return (
                  <article
                    key={agent}
                    className={isRecent || isSelected ? 'agent-active' : ''}
                    onClick={() => setAgentFilter((prev) => (prev === agent ? 'All' : agent))}
                    style={{ cursor: 'pointer' }}
                  >
                    <Network />
                    <h3>{agent}</h3>
                    <span className="pill">{isRecent ? 'ACTIVE' : events.length ? 'COMPLETED' : 'IDLE'}</span>
                    <p>{events[0]?.summary || 'Waiting for relevant operations'}</p>
                    <small>
                      {events[0]?.tool ? `${events[0].tool} · ` : ''}
                      {events.length} recorded operations
                    </small>
                  </article>
                );
              })}
            </div>

            <div className="preview">
              <div className="section-heading">
                <h3>Live Autonomous Monitoring Timers</h3>
                <span className="pill">{pendingJobs.length} PENDING</span>
              </div>
              {pendingJobs.length ? (
                <div className="timers-grid">
                  {pendingJobs.slice(0, 12).map((j: any) => {
                    const remaining = Math.max(0, Math.ceil((j.due - now) / 1000));
                    return (
                      <div className="timer-card" key={j.id}>
                        <div>
                          <b>
                            HM-{j.complaint_id} · {j.kind}
                          </b>
                          <small style={{ display: 'block' }}>
                            Due {new Date(j.due).toLocaleTimeString()}
                          </small>
                        </div>
                        <span className={remaining <= 5 ? 'priority P1' : 'pill'}>T-{remaining}s</span>
                      </div>
                    );
                  })}
                </div>
              ) : (
                <p>No pending scheduled checks right now. Create a complaint or run Scenario D to observe live countdown timers.</p>
              )}
            </div>
          </section>
        )}

        <div className="columns">
          <section className="panel">
            <div className="section-heading">
              <h2>{user.role === 'technician' ? 'Your task queue' : 'Complaint workspace'}</h2>
              <span>{complaints.length} records</span>
            </div>
            <div className="table-scroll">
              <table>
                <thead>
                  <tr>
                    <th>COMPLAINT</th>
                    <th>LOCATION</th>
                    <th>PRIORITY</th>
                    <th>STATUS</th>
                  </tr>
                </thead>
                <tbody>
                  {complaints.slice(0, 70).map((c: any) => (
                    <tr key={c.id} onClick={() => setSelected(c)} tabIndex={0} onKeyDown={(e) => e.key === 'Enter' && setSelected(c)}>
                      <td>
                        <small>HM-{String(c.id).padStart(4, '0')}</small>
                        <b>{c.title}</b>
                      </td>
                      <td>
                        {c.block} · {c.room}
                      </td>
                      <td>
                        <span className={'priority ' + c.priority}>{c.priority}</span>
                      </td>
                      <td>
                        <span className="state">{c.status.replaceAll('_', ' ')}</span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {!complaints.length && <p>No complaints yet. Your next report will appear here.</p>}
          </section>

          <section className="panel">
            <div className="section-heading">
              <h2>Activity stream</h2>
              <select aria-label="Filter agent logs" value={agentFilter} onChange={(e) => setAgentFilter(e.target.value)}>
                <option value="All">All agents</option>
                {AGENT_NAMES.map((name) => (
                  <option key={name} value={name}>
                    {name}
                  </option>
                ))}
              </select>
            </div>
            <div className="stream">
              {filteredOperations.slice(0, 20).map((h: any, idx: number) => (
                <article key={`${h.agent}-${h.id}-${idx}`}>
                  <span className="dot" />
                  <div>
                    <small>
                      {h.agent} {h.tool ? `· ${h.tool}` : ''} / {h.complaint_id ? `HM-${h.complaint_id}` : h.ref_id ? `PASS-${h.ref_id}` : 'SYSTEM'}
                    </small>
                    <p>{h.summary}</p>
                    <time>{new Date(h.created).toLocaleTimeString()}</time>
                  </div>
                </article>
              ))}
              {!filteredOperations.length && <p>No operations recorded yet.</p>}
            </div>
          </section>
        </div>

        {user.role === 'warden' && (
          <div className="columns">
            <section className="panel">
              <div className="section-heading">
                <h2>Hostel digital twin</h2>
                <div>
                  <select aria-label="Block" value={block} onChange={(e) => setBlock(e.target.value)}>
                    {['A', 'B', 'C'].map((b) => (
                      <option key={b}>{b}</option>
                    ))}
                  </select>
                  <select aria-label="Floor" value={floor} onChange={(e) => setFloor(Number(e.target.value))}>
                    {[1, 2, 3, 4].map((f) => (
                      <option key={f} value={f}>
                        Floor {f}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
              <p>Room-level maintenance · confidential reports excluded</p>
              <HostelTwin3D
                complaints={active}
                incidents={data.incidents || []}
                activeBlock={block}
                activeFloor={floor}
                onSelectBlock={(b) => b !== 'ALL' && setBlock(b)}
                onSelectFloor={(f) => f && setFloor(f)}
                onSelectRoom={(blk, room, matches) =>
                  matches.length
                    ? setSelected(matches[0])
                    : setError(`Block ${blk}, room ${room}: no active maintenance reports.`)
                }
                height={380}
              />
              <div className="rooms">
                {Array.from({ length: 10 }, (_, i) => {
                  const room = String(floor * 100 + i + 1);
                  const matches = active.filter((c: any) => !c.confidential && c.block === block && c.room === room);
                  return (
                    <button
                      className={matches.length ? 'occupied' : 'clear'}
                      key={room}
                      onClick={() =>
                        matches.length ? setSelected(matches[0]) : setError(`Block ${block}, room ${room}: no active maintenance reports.`)
                      }
                    >
                      {room}
                      <small>{matches.length ? matches.length + ' active' : 'Clear'}</small>
                    </button>
                  );
                })}
              </div>
              <h3>Shared incidents</h3>
              {data.incidents.map((i: any) => (
                <div className="preview" key={i.id} style={{ marginTop: 10, paddingTop: 10 }}>
                  <p>
                    <strong>{i.title}</strong> <span className="pill">Suspected · {i.complaintCount || 1} linked</span>
                  </p>
                  {i.affectedRooms?.length > 0 && (
                    <small>
                      Rooms: {i.affectedRooms.join(', ')} · {i.department} ({i.priority}) — {i.similarityEvidence}
                    </small>
                  )}
                </div>
              ))}
            </section>
            <section className="panel">
              <h2>Maintenance distribution</h2>
              <p>Authorized non-confidential records, including seeded history.</p>
              <ResponsiveContainer width="100%" height={200}>
                <BarChart data={counts}>
                  <XAxis dataKey="name" tick={{ fill: '#b8b8b8', fontSize: 11 }} />
                  <Tooltip contentStyle={{ background: '#080808', border: '1px solid rgba(255,255,255,0.2)', color: '#ffffff' }} />
                  <Bar dataKey="total" fill="#e8e8e8" radius={[3, 3, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
              <h3>Preventive insight</h3>
              {topDept && (
                <p>
                  {topDept.total} {String(topDept.name).toLowerCase()} reports in stored history. Recommendation: review this
                  department’s recurring maintenance needs.
                </p>
              )}
            </section>
          </div>
        )}

        {data.notifications.length > 0 && (
          <section className="panel">
            <h2>Your notifications</h2>
            {data.notifications.slice(0, 5).map((n: any) => (
              <p key={n.id}>
                {n.message} <small>{new Date(n.created).toLocaleString()}</small>
              </p>
            ))}
          </section>
        )}

        <footer>
          HOSTELMIND AI <span>Demonstration data · Human-confirmed outcomes</span>
        </footer>
      </main>

      {chosen && (
        <div className="modal-backdrop">
          <section className="modal panel">
            <button className="close secondary" onClick={() => setSelected(null)}>
              Close ×
            </button>
            <span className="eyebrow">
              HM-{chosen.id} / {chosen.status}
            </span>
            <h2>{chosen.title}</h2>
            <p>{chosen.description}</p>
            <p>
              Block {chosen.block} · Room {chosen.room} · {chosen.category} ({chosen.department})
            </p>
            {chosen.notes && <p>Latest notes: {chosen.notes}</p>}
            {user.role === 'technician' && (
              <div className="actions">
                {({ ASSIGNED: ['accept', 'reject'], ACKNOWLEDGED: ['start', 'reject'], IN_PROGRESS: ['complete'] } as any)[
                  chosen.status
                ]?.map((op: string) => (
                  <button
                    disabled={busy}
                    key={op}
                    onClick={() => {
                      const notes = ['reject', 'complete'].includes(op) ? prompt('Enter work notes / reason') : '';
                      if (notes !== null) action('update', { id: chosen.id, operation: op, notes });
                    }}
                  >
                    {op}
                  </button>
                ))}
              </div>
            )}
            {user.role === 'student' && chosen.status === 'PENDING_VERIFICATION' && (
              <div className="actions">
                {[
                  ['resolved', 'Yes, resolved'],
                  ['partial', 'Partially resolved'],
                  ['unresolved', 'Still facing the issue'],
                ].map(([result, label]) => (
                  <button
                    key={result}
                    onClick={() => {
                      const reason = prompt('Feedback / reason');
                      if (reason !== null)
                        action('update', {
                          id: chosen.id,
                          operation: 'verify',
                          result,
                          rating: result === 'resolved' ? 5 : 2,
                          notes: reason,
                        });
                    }}
                  >
                    {label}
                  </button>
                ))}
              </div>
            )}
            {user.role === 'warden' && (
              <button
                onClick={() => {
                  const priority = prompt('Priority: P1, P2, P3 or P4');
                  const notes = prompt('Reason for priority change');
                  if (priority && notes) action('update', { id: chosen.id, operation: 'priority', priority, notes });
                }}
              >
                Override priority
              </button>
            )}
            <h3>Recorded timeline</h3>
            {history
              .filter((h: any) => h.complaint_id === chosen.id)
              .map((h: any) => (
                <p key={h.id}>
                  <small>{new Date(h.created).toLocaleTimeString()}</small> [{h.agent}] {h.summary}
                </p>
              ))}
          </section>
        </div>
      )}
    </div>
  );
}
