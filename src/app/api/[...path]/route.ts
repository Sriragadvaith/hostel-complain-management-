import { providerStatus, administrativeSummary, verifyProvider } from '../../../services/gemini';
import { NextRequest, NextResponse } from 'next/server';
import { createHash } from 'node:crypto';
import { db, all, one } from '../../../database/connection';
import { classify, create, dispatch, log, notify, notifyReviewers, recordAgentEvent, sensitive, local } from '../../../agents/orchestrator';
import { scope, complaint, passAccess, passTick, submitPass, passAction, updateComplaint } from '../../../services/portal';
import { advanceMonitoringClock, runDemoScenario, safeDemoReset } from '../../../services/demo';
import {
  acceptStaffInvite,
  approveOrUpdateUser,
  authenticateUser,
  bootstrapInitialWarden,
  createStaffInvite,
  emailProviderConfigured,
  ensureBootstrapTokenFile,
  hasRealWarden,
  inspectStaffInvite,
  issueWardenRecoveryLink,
  registerStudent,
  requestPasswordRecovery,
  resetPasswordWithToken,
  upsertRosterEntry,
  verifyAccountEmail,
} from '../../../services/auth';
import { catalog, departmentFor } from '../../../lib/catalog';
import QRCode from 'qrcode';
import { z } from 'zod';

export const runtime = 'nodejs';
const digest = (s: string) => createHash('sha256').update(s).digest('hex');

function user(req: NextRequest) {
  const token = req.cookies.get('session')?.value;
  return token
    ? one(
        "SELECT u.* FROM sessions s JOIN users u ON u.id=s.user_id WHERE s.token=? AND s.expires>? AND u.approval_status='APPROVED'",
        digest(token),
        Date.now()
      )
    : null;
}

function error(e: any) {
  const msg = e instanceof z.ZodError ? e.issues?.[0]?.message || 'Invalid request fields' : e?.message || 'Request failed';
  const status = e?.status || (msg === 'Forbidden' ? 403 : 400);
  return NextResponse.json({ error: msg, code: e?.code }, { status });
}

export async function GET(req: NextRequest) {
  try {
    const action = req.nextUrl.pathname.split('/').pop();
    if (action === 'config') {
      const realWardenInitialized = hasRealWarden();
      if (!realWardenInitialized) ensureBootstrapTokenFile();
      return NextResponse.json({
        demo: process.env.DEMO_MODE === 'true',
        emailConfigured: emailProviderConfigured(),
        realWardenInitialized,
        accounts:
          process.env.DEMO_MODE === 'true'
            ? all(
                "SELECT email,name,role,department,skill FROM users WHERE demo=1 AND (role IN ('warden','department','gate') OR email IN ('student@hostelmind.demo','technician@hostelmind.demo','technician1@hostelmind.demo','laundry.staff@hostelmind.demo')) ORDER BY role,id"
              )
            : [],
      });
    }
    if (action === 'invite') {
      return NextResponse.json(inspectStaffInvite(req.nextUrl.searchParams.get('token') || ''));
    }

    const u = user(req);
    if (!u) return NextResponse.json({ error: 'Sign in required' }, { status: 401 });
    passTick();
    await verifyProvider();

    if (action === 'evidence') {
      const e = one('SELECT * FROM evidence WHERE id=?', Number(req.nextUrl.searchParams.get('id')));
      if (!e) throw Error('Forbidden');
      if (e.complaint_id) complaint(u, e.complaint_id);
      else passAccess(u, e.pass_id);
      return new NextResponse(e.content, {
        headers: {
          'Content-Type': e.mime,
          'Content-Disposition': 'attachment; filename="evidence"',
          'X-Content-Type-Options': 'nosniff',
          'Cache-Control': 'no-store',
        },
      });
    }

    if (action === 'pass') {
      const p = passAccess(u, Number(req.nextUrl.searchParams.get('id')));
      const student = one('SELECT name,registration,room,block FROM users WHERE id=?', p.student_id);
      const valid = ['APPROVED', 'CHECKED_OUT'].includes(p.status) && p.return_at > Date.now();
      return NextResponse.json({
        ...p,
        student,
        approver: p.approved_by ? one('SELECT name FROM users WHERE id=?', p.approved_by)?.name : null,
        qr: valid ? await QRCode.toDataURL(`${req.nextUrl.origin}/gate?token=${p.token}`) : null,
        verifyUrl: valid ? `${req.nextUrl.origin}/gate?token=${p.token}` : null,
        evidence: all('SELECT id,name FROM evidence WHERE pass_id=?', p.id),
        history: all('SELECT * FROM pass_history WHERE pass_id=? ORDER BY id', p.id),
      });
    }

    const records = all('SELECT * FROM complaints WHERE hostel_id=? AND demo=? ORDER BY created DESC', u.hostel_id, u.demo).filter((c) =>
      scope(u, c)
    );
    const id = req.nextUrl.searchParams.get('id');
    if (id) {
      const c = complaint(u, Number(id));
      if (c.confidential) db.prepare('INSERT INTO audit_logs(user_id,action,created) VALUES(?,?,?)').run(u.id, 'Private record read ' + c.id, Date.now());
      return NextResponse.json({
        complaint: c,
        messages: all('SELECT m.*,u.name FROM private_messages m JOIN users u ON u.id=m.sender_id WHERE complaint_id=? ORDER BY m.id', c.id),
        history: c.confidential ? [] : all('SELECT * FROM history WHERE complaint_id=? ORDER BY id', c.id),
        evidence: all('SELECT id,name,mime FROM evidence WHERE complaint_id=?', c.id),
      });
    }

    const ids = records.filter((c) => !c.confidential).map((c) => c.id);
    const history = ids.length ? all(`SELECT * FROM history WHERE complaint_id IN (${ids.map(() => '?').join(',')}) ORDER BY id DESC LIMIT 100`, ...ids) : [];
    const agentEvents = u.role === 'warden' ? all('SELECT * FROM agent_events WHERE hostel_id=? AND demo=? ORDER BY id DESC LIMIT 50', u.hostel_id, u.demo) : [];
    const feedback =
      u.role === 'student' && records.length
        ? all(`SELECT f.*,c.title,c.department FROM feedback f JOIN complaints c ON c.id=f.complaint_id WHERE c.student_id=? ORDER BY f.id DESC LIMIT 25`, u.id)
        : [];
    const staff = ['warden', 'department'].includes(u.role)
      ? all("SELECT id,name,department,skill,available FROM users WHERE role='technician' AND hostel_id=? AND demo=? AND approval_status='APPROVED'", u.hostel_id, u.demo).filter(
          (t) => u.role === 'warden' || t.department === u.department
        )
      : [];
    const passes = ['warden', 'student'].includes(u.role)
      ? all('SELECT p.*,u.name,u.registration FROM passes p JOIN users u ON u.id=p.student_id WHERE p.hostel_id=? AND p.demo=? ORDER BY p.id DESC', u.hostel_id, u.demo).filter(
          (p) => u.role === 'warden' || p.student_id === u.id
        )
      : [];
    const incidentRows = all('SELECT * FROM incidents')
      .filter((i) => records.some((c) => c.incident_id === i.id))
      .map((i) => {
        const linked = records.filter((c) => c.incident_id === i.id);
        return {
          ...i,
          complaintCount: linked.length,
          affectedRooms: linked.map((c) => `${c.block}/${c.room}`),
          department: linked[0]?.department || '',
          priority: linked[0]?.priority || 'P3',
          similarityEvidence: 'Same category, hostel block, and floor within 24 hours (suspected, not confirmed root cause)',
        };
      });

    const accounts =
      u.role === 'warden'
        ? all(
            `SELECT id,email,role,name,skill,available,room,block,floor,department,registration,mobile,college_name,branch,academic_year,title_role,approval_status,residency_verified,email_verified,status_reason,created
             FROM users WHERE hostel_id=? AND demo=? ORDER BY CASE WHEN approval_status='PENDING' THEN 0 ELSE 1 END, id DESC`,
            u.hostel_id,
            u.demo
          )
        : [];
    const roster = u.role === 'warden' ? all('SELECT * FROM approved_roster WHERE hostel_id=? ORDER BY id DESC', u.hostel_id) : [];
    const invites =
      u.role === 'warden'
        ? all(
            "SELECT id,target_email,payload,expires,created FROM auth_tokens WHERE kind='staff_invite' AND used_at IS NULL AND expires>? ORDER BY id DESC",
            Date.now()
          )
            .map((r) => ({ id: r.id, target_email: r.target_email, ...JSON.parse(r.payload), expires: r.expires, created: r.created }))
            .filter((r) => r.hostel_id === u.hostel_id && Number(r.demo) === Number(u.demo))
        : [];

    return NextResponse.json({
      user: {
        id: u.id,
        name: u.name,
        email: u.email,
        role: u.role,
        department: u.department,
        registration: u.registration,
        room: u.room,
        block: u.block,
        floor: u.floor,
        mobile: u.mobile,
        college_name: u.college_name,
        branch: u.branch,
        academic_year: u.academic_year,
        title_role: u.title_role,
        approval_status: u.approval_status,
        residency_verified: !!u.residency_verified,
        email_verified: !!u.email_verified,
        available: u.available,
      },
      complaints: records,
      history,
      agentEvents,
      feedback,
      staff,
      passes: passes.map(({ token, ...p }: any) => p),
      notifications: all('SELECT * FROM notifications WHERE user_id=? ORDER BY id DESC LIMIT 100', u.id),
      directory:
        u.role === 'warden'
          ? all(
              "SELECT id,name,registration,block,floor,room,college_name,branch,academic_year,mobile,approval_status,residency_verified FROM users WHERE role='student' AND hostel_id=? AND demo=?",
              u.hostel_id,
              u.demo
            )
          : [],
      accounts,
      roster,
      invites,
      emailConfigured: emailProviderConfigured(),
      incidents: incidentRows,
      jobs: all("SELECT * FROM scheduled_actions WHERE status='pending'").filter((j) => ids.includes(j.complaint_id)),
      settings: one('SELECT * FROM settings WHERE hostel_id=?', u.hostel_id),
      workerLock: one('SELECT owner,expires FROM worker_lock WHERE id=1'),
      demo: !!u.demo,
      provider: providerStatus().status,
      providerHealth: providerStatus(),
      catalog,
    });
  } catch (e) {
    return error(e);
  }
}

export async function POST(req: NextRequest) {
  try {
    if (req.headers.get('origin') && new URL(req.headers.get('origin')!).host !== req.headers.get('host')) {
      return NextResponse.json({ error: 'Origin rejected' }, { status: 403 });
    }
    const action = req.nextUrl.pathname.split('/').pop();

    if (action === 'upload') {
      const u = user(req);
      if (!u) throw Error('Forbidden');
      const form = await req.formData();
      const file = form.get('file');
      const id = Number(form.get('id'));
      const kind = form.get('kind');
      if (kind === 'pass') passAccess(u, id);
      else complaint(u, id);
      if (!(file instanceof File) || file.size > 5 * 1024 * 1024 || file.size === 0) throw Error('Select a file up to 5 MB');
      const bytes = Buffer.from(await file.arrayBuffer());
      const mime =
        bytes.subarray(0, 4).toString() === '%PDF'
          ? 'application/pdf'
          : bytes[0] === 137 && bytes.subarray(1, 4).toString() === 'PNG'
            ? 'image/png'
            : bytes[0] === 255 && bytes[1] === 216
              ? 'image/jpeg'
              : null;
      if (!mime) throw Error('Only PDF, PNG and JPEG files are accepted');
      db.prepare('INSERT INTO evidence(complaint_id,pass_id,owner_id,name,mime,content,created) VALUES(?,?,?,?,?,?,?)').run(
        kind === 'pass' ? null : id,
        kind === 'pass' ? id : null,
        u.id,
        file.name.slice(0, 150),
        mime,
        bytes,
        Date.now()
      );
      return NextResponse.json({ ok: true });
    }

    const b = await req.json();

    if (action === 'signup') {
      return NextResponse.json(await registerStudent(b, req.nextUrl.origin));
    }

    if (action === 'verify-email') {
      return NextResponse.json(verifyAccountEmail(z.string().min(10).max(200).parse(b.token)));
    }

    if (action === 'forgot-password') {
      return NextResponse.json(await requestPasswordRecovery(z.string().email().parse(b.email), req.nextUrl.origin));
    }

    if (action === 'reset-password') {
      return NextResponse.json(
        resetPasswordWithToken(
          z.string().min(10).max(200).parse(b.token),
          z.string().min(8).max(200).parse(b.password),
          z.string().min(8).max(200).parse(b.confirmPassword)
        )
      );
    }

    if (action === 'bootstrap-warden') {
      return NextResponse.json(bootstrapInitialWarden(b));
    }

    if (action === 'invite-accept') {
      return NextResponse.json(acceptStaffInvite(b));
    }

    if (action === 'login') {
      const identifier = z.string().trim().min(1).max(160).parse(b.identifier || b.email);
      const password = z.string().min(1).max(200).parse(b.password);
      const environment = b.environment === 'real' || b.environment === 'demo' ? b.environment : 'auto';
      const clientIp = req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || '127.0.0.1';
      const result = authenticateUser({ identifier, password, environment, clientIp });
      const res = NextResponse.json({ role: result.role, demo: result.demo });
      res.cookies.set('session', result.token, {
        httpOnly: true,
        sameSite: 'strict',
        secure: req.nextUrl.protocol === 'https:',
        path: '/',
        maxAge: 86400,
      });
      return res;
    }

    const u = user(req);
    if (!u) return NextResponse.json({ error: 'Sign in required' }, { status: 401 });

    if (action === 'logout') {
      db.prepare('DELETE FROM sessions WHERE token=?').run(digest(req.cookies.get('session')?.value || ''));
      const res = NextResponse.json({ ok: true });
      res.cookies.delete('session');
      return res;
    }

    if (action === 'user-status') return NextResponse.json(approveOrUpdateUser(u, b));
    if (action === 'roster') return NextResponse.json(upsertRosterEntry(u, b));
    if (action === 'roster-delete') {
      if (u.role !== 'warden') throw Error('Forbidden');
      db.prepare('DELETE FROM approved_roster WHERE id=? AND hostel_id=?').run(z.number().int().parse(b.id), u.hostel_id);
      return NextResponse.json({ ok: true });
    }
    if (action === 'staff-invite') return NextResponse.json(await createStaffInvite(u, b, req.nextUrl.origin));
    if (action === 'issue-recovery') return NextResponse.json(issueWardenRecoveryLink(u, z.number().int().parse(b.userId), req.nextUrl.origin));

    if (action === 'preview' || action === 'create') {
      if (u.role !== 'student') throw Error('Forbidden');
      const i = z
        .object({
          description: z.string().min(5).max(3000),
          confidential: z.boolean().default(false),
          category: z.string().optional(),
          subcategory: z.string().max(200).default(''),
        })
        .parse(b);
      if (i.category && !catalog[i.category]) throw Error('Invalid category');
      const restricted = i.confidential || i.category === 'Personal' || sensitive(i.description);
      if (action === 'preview') {
        const a = restricted ? { ...local('Private human review'), category: 'Personal', priority: 'P1', provider: 'LOCAL FALLBACK' } : await classify(i.description);
        return NextResponse.json({ ...a, department: departmentFor(a.category), confidential: restricted });
      }
      return NextResponse.json({ id: await create(u.id, i.description, i.confidential, i.category, i.subcategory) });
    }

    if (action === 'ai-health') {
      if (!['warden', 'department'].includes(u.role)) throw Error('Forbidden');
      return NextResponse.json(await verifyProvider(true));
    }

    if (action === 'ai-summary') {
      if (!['warden', 'department'].includes(u.role)) throw Error('Forbidden');
      const records = all('SELECT * FROM complaints WHERE hostel_id=? AND demo=? AND confidential=0', u.hostel_id, u.demo).filter((c) => scope(u, c));
      const aggregates = Array.from(new Set(records.map((c) => c.department))).map((department) => ({
        department,
        total: records.filter((c) => c.department === department).length,
        active: records.filter((c) => c.department === department && c.status !== 'RESOLVED').length,
        reopened: records.filter((c) => c.department === department && c.reopens > 0).length,
      }));
      const summary = await administrativeSummary(aggregates);
      recordAgentEvent(u.hostel_id, u.demo, 'Intelligence', 'administrativeSummary', `${summary.provider}: ${summary.summary.slice(0, 140)}`);
      return NextResponse.json(summary);
    }

    if (action === 'tick') {
      if (u.role !== 'warden') throw Error('Forbidden');
      return NextResponse.json(advanceMonitoringClock(u, Number(b?.advanceMs) || 0));
    }
    if (action === 'update') return NextResponse.json(updateComplaint(u, b));
    if (action === 'pass-submit') return NextResponse.json(submitPass(u, b));
    if (action === 'pass-action') return NextResponse.json(passAction(u, b));

    if (action === 'message') {
      const i = z.object({ id: z.number().int(), body: z.string().min(1).max(3000), kind: z.enum(['message', 'meeting', 'information']).default('message') }).parse(b);
      const c = complaint(u, i.id);
      if (!['student', 'warden'].includes(u.role) && !(u.role === 'department' && !c.confidential)) throw Error('Forbidden');
      db.transaction(() => {
        db.prepare('INSERT INTO private_messages(complaint_id,sender_id,body,kind,created) VALUES(?,?,?,?,?)').run(c.id, u.id, i.body, i.kind, Date.now());
        if (u.role === 'student') {
          notifyReviewers(c.id, c.confidential ? 'New private reply.' : 'Student supplied additional information.');
          if (c.status === 'NEEDS_INFORMATION') {
            db.prepare("UPDATE complaints SET status='ACKNOWLEDGED',updated=? WHERE id=?").run(Date.now(), c.id);
            if (!c.confidential) log(c.id, 'Dispatch', 'informationProvided', 'Student provided requested information; returned to ACKNOWLEDGED');
          }
        } else notify(c.id, c.confidential ? 'You have a private warden response.' : 'Staff replied to your complaint.');
      })();
      return NextResponse.json({ ok: true });
    }

    if (action === 'notifications') {
      if (b.id) db.prepare('UPDATE notifications SET read_at=? WHERE user_id=? AND id=?').run(Date.now(), u.id, z.number().parse(b.id));
      else db.prepare('UPDATE notifications SET read_at=? WHERE user_id=? AND read_at IS NULL').run(Date.now(), u.id);
      return NextResponse.json({ ok: true });
    }

    if (action === 'availability') {
      const id = u.role === 'technician' ? u.id : z.number().int().parse(b.id);
      const t = one("SELECT * FROM users WHERE id=? AND role='technician'", id);
      if (!t || t.hostel_id !== u.hostel_id || t.demo !== u.demo || !(u.role === 'warden' || (u.role === 'department' && t.department === u.department) || u.id === id))
        throw Error('Forbidden');
      db.prepare('UPDATE users SET available=? WHERE id=?').run(z.boolean().parse(b.available) ? 1 : 0, id);
      if (!b.available) {
        for (const c of all("SELECT * FROM complaints WHERE technician_id=? AND status IN ('ASSIGNED','ACKNOWLEDGED') AND confidential=0", id)) {
          if (c.incident_id) db.prepare("UPDATE complaints SET status='REOPENED' WHERE incident_id=? AND status='ASSIGNED'").run(c.incident_id);
          dispatch(c.id);
        }
      }
      return NextResponse.json({ ok: true });
    }

    if (action === 'settings') {
      if (u.role !== 'warden') throw Error('Forbidden');
      const i = z
        .object({
          gate_types: z.array(z.string().min(3).max(100)).min(1).max(10),
          ack_seconds: z.number().int().min(60).max(86400),
          resolution_seconds: z.number().int().min(300).max(604800),
        })
        .parse(b);
      db.prepare('UPDATE settings SET gate_types=?,ack_seconds=?,resolution_seconds=? WHERE hostel_id=?').run(
        JSON.stringify(i.gate_types),
        i.ack_seconds,
        i.resolution_seconds,
        u.hostel_id
      );
      return NextResponse.json({ ok: true });
    }

    if (action === 'demo') {
      const scenario = z.enum(['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H', 'fan', 'water', 'confidential']).parse(b.scenario);
      return NextResponse.json(await runDemoScenario(u, scenario, req.nextUrl.origin));
    }
    if (action === 'demo-reset') return NextResponse.json(safeDemoReset(u));

    throw Error('Unknown action');
  } catch (e) {
    return error(e);
  }
}
