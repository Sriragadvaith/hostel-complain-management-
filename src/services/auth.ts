import { createHash, randomBytes, scryptSync, timingSafeEqual } from 'node:crypto';
import { existsSync, readFileSync, unlinkSync, writeFileSync } from 'node:fs';
import { z } from 'zod';
import { all, db, one } from '../database/connection';

const digest = (s: string) => createHash('sha256').update(s).digest('hex');

export function hashPassword(password: string) {
  const salt = randomBytes(16).toString('hex');
  return `${salt}:${scryptSync(password, salt, 64).toString('hex')}`;
}

export function verifyPassword(password: string, stored: string) {
  const parts = String(stored || '').split(':');
  if (parts.length !== 2) return false;
  const [salt, hash] = parts;
  return timingSafeEqual(scryptSync(password, salt, 64), Buffer.from(hash, 'hex'));
}

export function emailProviderConfigured() {
  return Boolean(process.env.RESEND_API_KEY || process.env.EMAIL_WEBHOOK_URL);
}

export async function dispatchTransactionalEmail(args: { to: string; subject: string; text: string }) {
  if (process.env.RESEND_API_KEY) {
    const res = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${process.env.RESEND_API_KEY}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        from: process.env.EMAIL_FROM || 'HostelMind AI <onboarding@resend.dev>',
        to: [args.to],
        subject: args.subject,
        text: args.text,
      }),
    });
    if (!res.ok) throw Error('Email provider rejected delivery');
    return { sent: true, provider: 'RESEND' as const };
  }
  if (process.env.EMAIL_WEBHOOK_URL) {
    const res = await fetch(process.env.EMAIL_WEBHOOK_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(args),
    });
    if (!res.ok) throw Error('Email webhook rejected delivery');
    return { sent: true, provider: 'WEBHOOK' as const };
  }
  return { sent: false, provider: 'NOT_CONFIGURED' as const };
}

const RATE_WINDOW_MS = 15 * 60 * 1000;
const MAX_ATTEMPTS = 5;

export function assertLoginAllowed(attemptKey: string) {
  const now = Date.now();
  const row = one('SELECT * FROM login_attempts WHERE attempt_key=?', attemptKey);
  if (!row) return;
  if (row.locked_until > now) {
    const waitSeconds = Math.ceil((row.locked_until - now) / 1000);
    const err: any = Error(`Too many failed login attempts. Try again in ${waitSeconds}s.`);
    err.status = 429;
    throw err;
  }
  if (row.reset_at <= now) {
    db.prepare('DELETE FROM login_attempts WHERE attempt_key=?').run(attemptKey);
  }
}

export function recordLoginFailure(attemptKey: string) {
  const now = Date.now();
  const existing = one('SELECT * FROM login_attempts WHERE attempt_key=?', attemptKey);
  if (!existing || existing.reset_at <= now) {
    db.prepare('INSERT OR REPLACE INTO login_attempts(attempt_key,attempts,reset_at,locked_until) VALUES(?,1,?,0)').run(
      attemptKey,
      now + RATE_WINDOW_MS
    );
    return;
  }
  const next = existing.attempts + 1;
  const lockedUntil = next >= MAX_ATTEMPTS ? now + RATE_WINDOW_MS : 0;
  db.prepare('UPDATE login_attempts SET attempts=?,locked_until=? WHERE attempt_key=?').run(next, lockedUntil, attemptKey);
}

export function clearLoginFailures(attemptKey: string) {
  db.prepare('DELETE FROM login_attempts WHERE attempt_key=?').run(attemptKey);
}

export const signupSchema = z
  .object({
    name: z.string().trim().min(2).max(120),
    registration: z.string().trim().min(3).max(40).regex(/^[A-Za-z0-9/_-]+$/, 'Use letters, numbers, hyphens, or slashes for roll number'),
    email: z.string().trim().email().max(160),
    mobile: z.string().trim().regex(/^[+\d ()-]{7,20}$/, 'Enter a valid mobile number'),
    college_name: z.string().trim().min(2).max(160),
    branch: z.string().trim().min(2).max(100),
    academic_year: z.string().trim().min(1).max(40),
    block: z.string().trim().min(1).max(20),
    floor: z.coerce.number().int().min(1).max(20),
    room: z.string().trim().min(1).max(20),
    password: z.string().min(8).max(200),
    confirmPassword: z.string().min(8).max(200),
  })
  .refine((d) => d.password === d.confirmPassword, { message: 'Passwords do not match' });

function issueAuthToken(args: { userId: number | null; kind: 'email_verify' | 'password_reset' | 'staff_invite'; targetEmail: string; payload?: any; ttlMs: number }) {
  const raw = randomBytes(32).toString('hex');
  db.prepare('INSERT INTO auth_tokens(user_id,kind,token_hash,target_email,payload,expires,created) VALUES(?,?,?,?,?,?,?)').run(
    args.userId,
    args.kind,
    digest(raw),
    args.targetEmail.toLowerCase(),
    JSON.stringify(args.payload || {}),
    Date.now() + args.ttlMs,
    Date.now()
  );
  return raw;
}

export async function registerStudent(rawBody: any, origin: string) {
  const input = signupSchema.parse(rawBody);
  const email = input.email.toLowerCase();
  const roll = input.registration.toUpperCase();
  if (email.endsWith('@hostelmind.demo')) {
    throw Error('Demo email domain is reserved');
  }

  const existingEmail = one('SELECT id FROM users WHERE LOWER(email)=?', email);
  if (existingEmail) throw Error('An account with this email already exists');

  const existingRoll = one('SELECT id FROM users WHERE demo=0 AND UPPER(registration)=?', roll);
  if (existingRoll) throw Error('An account with this college roll number already exists');

  const hostelId = 'campus-1';
  const roster = one(
    "SELECT * FROM approved_roster WHERE hostel_id=? AND UPPER(registration)=? AND (email='' OR LOWER(email)=?)",
    hostelId,
    roll,
    email
  );
  const residencyVerified = roster ? 1 : 0;
  const emailConfigured = emailProviderConfigured();
  // Email verification alone never grants hostel access; residency must match roster or be approved by Warden.
  const approvalStatus = residencyVerified && !emailConfigured ? 'APPROVED' : 'PENDING';
  const now = Date.now();

  const userId = db.transaction(() => {
    const id = Number(
      db
        .prepare(
          `INSERT INTO users(email,password,role,name,skill,available,room,block,department,hostel_id,registration,demo,mobile,college_name,branch,academic_year,floor,title_role,approval_status,residency_verified,email_verified,status_reason,created)
           VALUES(?,?,'student',?,'',1,?,?,'',?,?,0,?,?,?,?,?, '',?,?,0,?,?)`
        )
        .run(
          email,
          hashPassword(input.password),
          input.name,
          roster?.room || input.room,
          roster?.block || input.block.toUpperCase(),
          hostelId,
          roll,
          input.mobile,
          input.college_name,
          input.branch,
          input.academic_year,
          roster?.floor || input.floor,
          approvalStatus,
          residencyVerified,
          residencyVerified ? 'Verified against approved hostel roster' : 'Awaiting Warden residency approval',
          now
        ).lastInsertRowid
    );

    if (!residencyVerified) {
      for (const w of all("SELECT id FROM users WHERE hostel_id=? AND demo=0 AND role='warden' AND approval_status='APPROVED'", hostelId)) {
        db.prepare('INSERT INTO notifications(user_id,message,created) VALUES(?,?,?)').run(
          w.id,
          `New student registration pending residency approval: ${input.name} (${roll})`,
          now
        );
      }
    }
    db.prepare('INSERT INTO audit_logs(user_id,action,created) VALUES(?,?,?)').run(
      id,
      `Student registered (${roll}); residencyVerified=${residencyVerified}; status=${approvalStatus}`,
      now
    );
    return id;
  })();

  let emailSent = false;
  if (emailConfigured) {
    const token = issueAuthToken({ userId, kind: 'email_verify', targetEmail: email, ttlMs: 24 * 3600000 });
    await dispatchTransactionalEmail({
      to: email,
      subject: 'Verify your HostelMind AI account email',
      text: `Confirm your email address at ${origin}/verify-account?token=${token}. Note: Hostel residency approval by the Warden or approved roster is still required before workspace login.`,
    });
    emailSent = true;
  }

  return {
    id: userId,
    approvalStatus,
    residencyVerified: Boolean(residencyVerified),
    emailProviderConfigured: emailConfigured,
    emailSent,
  };
}

export function authenticateUser(args: { identifier: string; password: string; environment?: 'real' | 'demo' | 'auto'; clientIp: string }) {
  const rawId = args.identifier.trim();
  if (args.environment === 'real' && rawId.toLowerCase().endsWith('@hostelmind.demo')) {
    throw Error('Demo accounts cannot sign in to the Real Hostel Portal');
  }
  const key = `${args.clientIp}:${rawId.toLowerCase()}`;
  assertLoginAllowed(key);

  const isEmail = rawId.includes('@');
  const candidates = isEmail
    ? all('SELECT * FROM users WHERE LOWER(email)=?', rawId.toLowerCase())
    : all('SELECT * FROM users WHERE demo=0 AND UPPER(registration)=?', rawId.toUpperCase());

  const u =
    args.environment === 'real'
      ? candidates.find((c) => c.demo === 0)
      : args.environment === 'demo'
        ? candidates.find((c) => c.demo === 1)
        : candidates[0];

  if (!u || !verifyPassword(args.password, u.password)) {
    recordLoginFailure(key);
    throw Error('Invalid credentials');
  }

  if (u.demo === 1 && (process.env.DEMO_MODE !== 'true' || args.environment === 'real')) {
    recordLoginFailure(key);
    throw Error(args.environment === 'real' ? 'Demo accounts cannot sign in to the Real Hostel Portal' : 'Demo accounts disabled');
  }
  if (u.demo === 0 && args.environment === 'demo') {
    recordLoginFailure(key);
    throw Error('Real accounts must sign in through the Real Hostel Portal');
  }

  if (u.approval_status === 'PENDING') {
    const err: any = Error('Your account is pending Warden residency approval');
    err.code = 'PENDING_APPROVAL';
    err.status = 403;
    throw err;
  }
  if (u.approval_status === 'SUSPENDED') {
    const err: any = Error('Your account has been suspended. Contact hostel administration.');
    err.code = 'ACCOUNT_SUSPENDED';
    err.status = 403;
    throw err;
  }
  if (u.approval_status === 'REJECTED') {
    const err: any = Error('Your registration was declined. Contact hostel administration.');
    err.code = 'ACCOUNT_REJECTED';
    err.status = 403;
    throw err;
  }
  if (u.demo === 0 && emailProviderConfigured() && !u.email_verified) {
    const err: any = Error('Please verify your college email before signing in.');
    err.code = 'EMAIL_VERIFICATION_REQUIRED';
    err.status = 403;
    throw err;
  }

  clearLoginFailures(key);
  const token = randomBytes(32).toString('hex');
  db.prepare('INSERT INTO sessions VALUES(?,?,?)').run(digest(token), u.id, Date.now() + 86400000);
  db.prepare('INSERT INTO audit_logs(user_id,action,created) VALUES(?,?,?)').run(u.id, `Login (${u.demo ? 'demo' : 'real'})`, Date.now());
  return { token, role: u.role, demo: Boolean(u.demo) };
}

export function verifyAccountEmail(rawToken: string) {
  const row = one("SELECT * FROM auth_tokens WHERE token_hash=? AND kind='email_verify' AND used_at IS NULL AND expires>?", digest(rawToken), Date.now());
  if (!row) throw Error('Verification token is invalid or expired');
  return db.transaction(() => {
    db.prepare('UPDATE auth_tokens SET used_at=? WHERE id=?').run(Date.now(), row.id);
    const u = one('SELECT * FROM users WHERE id=?', row.user_id);
    if (!u) throw Error('Account not found');
    const nextStatus = u.residency_verified === 1 && u.approval_status === 'PENDING' ? 'APPROVED' : u.approval_status;
    db.prepare('UPDATE users SET email_verified=1,approval_status=? WHERE id=?').run(nextStatus, u.id);
    db.prepare('INSERT INTO audit_logs(user_id,action,created) VALUES(?,?,?)').run(u.id, 'Email verified', Date.now());
    return {
      ok: true,
      emailVerified: true,
      residencyVerified: Boolean(u.residency_verified),
      approvalStatus: nextStatus,
    };
  })();
}

export async function requestPasswordRecovery(emailRaw: string, origin: string) {
  const email = emailRaw.trim().toLowerCase();
  const configured = emailProviderConfigured();
  if (!configured) {
    return {
      sent: false,
      emailProviderConfigured: false,
      message: 'No email delivery provider is configured on this server. Ask an authorized Warden to generate a one-time password recovery link after verifying your identity.',
    };
  }
  const u = one('SELECT id,email,demo,approval_status FROM users WHERE LOWER(email)=? AND demo=0', email);
  if (u && u.approval_status !== 'SUSPENDED') {
    const token = issueAuthToken({ userId: u.id, kind: 'password_reset', targetEmail: email, ttlMs: 30 * 60000 });
    await dispatchTransactionalEmail({
      to: email,
      subject: 'HostelMind AI password recovery',
      text: `Reset your password within 30 minutes: ${origin}/forgot-password?token=${token}`,
    });
  }
  return {
    sent: true,
    emailProviderConfigured: true,
    message: 'If a matching real account exists, a password recovery link has been sent.',
  };
}

export function issueWardenRecoveryLink(warden: any, targetUserId: number, origin: string) {
  if (warden.role !== 'warden' || warden.demo !== 0) throw Error('Authorized real Warden required');
  const u = one('SELECT * FROM users WHERE id=? AND hostel_id=? AND demo=0', targetUserId, warden.hostel_id);
  if (!u) throw Error('User not found');
  const token = issueAuthToken({ userId: u.id, kind: 'password_reset', targetEmail: u.email, ttlMs: 30 * 60000 });
  db.prepare('INSERT INTO audit_logs(user_id,action,created) VALUES(?,?,?)').run(warden.id, `Issued recovery token for user ${u.id}`, Date.now());
  return { resetUrl: `${origin}/forgot-password?token=${token}`, expiresInMinutes: 30 };
}

export function resetPasswordWithToken(rawToken: string, password: string, confirmPassword: string) {
  if (password.length < 8 || password !== confirmPassword) throw Error('Password must be at least 8 characters and match confirmation');
  const row = one("SELECT * FROM auth_tokens WHERE token_hash=? AND kind='password_reset' AND used_at IS NULL AND expires>?", digest(rawToken), Date.now());
  if (!row) throw Error('Recovery token is invalid or expired');
  return db.transaction(() => {
    db.prepare('UPDATE auth_tokens SET used_at=? WHERE id=?').run(Date.now(), row.id);
    db.prepare('UPDATE users SET password=? WHERE id=?').run(hashPassword(password), row.user_id);
    db.prepare('DELETE FROM sessions WHERE user_id=?').run(row.user_id);
    const u = one('SELECT email,registration FROM users WHERE id=?', row.user_id);
    if (u) {
      db.prepare('DELETE FROM login_attempts WHERE attempt_key LIKE ? OR attempt_key LIKE ?').run(`%:${u.email.toLowerCase()}`, `%:${String(u.registration || '').toLowerCase()}`);
    }
    db.prepare('INSERT INTO audit_logs(user_id,action,created) VALUES(?,?,?)').run(row.user_id, 'Password reset completed', Date.now());
    return { ok: true };
  })();
}

export function approveOrUpdateUser(warden: any, body: any) {
  if (warden.role !== 'warden') throw Error('Forbidden');
  const i = z.object({ userId: z.number().int(), operation: z.enum(['approve', 'reject', 'suspend', 'reactivate']), reason: z.string().max(400).default('') }).parse(body);
  if (i.userId === warden.id && ['suspend', 'reject'].includes(i.operation)) throw Error('Cannot suspend your own Warden account');
  const target = one('SELECT * FROM users WHERE id=? AND hostel_id=? AND demo=?', i.userId, warden.hostel_id, warden.demo);
  if (!target) throw Error('Forbidden');
  const nextStatus = i.operation === 'approve' || i.operation === 'reactivate' ? 'APPROVED' : i.operation === 'suspend' ? 'SUSPENDED' : 'REJECTED';
  return db.transaction(() => {
    db.prepare('UPDATE users SET approval_status=?,residency_verified=?,status_reason=?,approved_by=?,approved_at=? WHERE id=?').run(
      nextStatus,
      nextStatus === 'APPROVED' ? 1 : target.residency_verified,
      i.reason || `${i.operation} by ${warden.name}`,
      warden.id,
      Date.now(),
      target.id
    );
    if (['SUSPENDED', 'REJECTED'].includes(nextStatus)) {
      db.prepare('DELETE FROM sessions WHERE user_id=?').run(target.id);
    }
    db.prepare('INSERT INTO audit_logs(user_id,action,created) VALUES(?,?,?)').run(
      warden.id,
      `User ${target.id} (${target.email}) -> ${nextStatus}: ${i.reason}`,
      Date.now()
    );
    return { ok: true, status: nextStatus };
  })();
}

export function upsertRosterEntry(warden: any, body: any) {
  if (warden.role !== 'warden') throw Error('Forbidden');
  const i = z.object({
    registration: z.string().trim().min(3).max(40),
    email: z.string().trim().email().or(z.literal('')).default(''),
    name: z.string().trim().max(120).default(''),
    block: z.string().trim().min(1).max(20),
    floor: z.coerce.number().int().min(1).max(20),
    room: z.string().trim().min(1).max(20),
  }).parse(body);
  db.prepare(
    `INSERT INTO approved_roster(hostel_id,registration,email,name,block,floor,room,added_by,created)
     VALUES(?,?,?,?,?,?,?,?,?)
     ON CONFLICT(hostel_id,registration) DO UPDATE SET email=excluded.email,name=excluded.name,block=excluded.block,floor=excluded.floor,room=excluded.room,added_by=excluded.added_by`
  ).run(warden.hostel_id, i.registration.toUpperCase(), i.email.toLowerCase(), i.name, i.block.toUpperCase(), i.floor, i.room, warden.id, Date.now());
  return { ok: true };
}

export async function createStaffInvite(warden: any, body: any, origin: string) {
  if (warden.role !== 'warden') throw Error('Forbidden');
  const i = z.object({
    email: z.string().trim().email().max(160),
    name: z.string().trim().min(2).max(120),
    role: z.enum(['warden', 'department', 'technician', 'gate']),
    department: z.string().trim().max(80).default(''),
    title_role: z.string().trim().max(80).default(''),
  }).parse(body);
  const email = i.email.toLowerCase();
  if (email.endsWith('@hostelmind.demo') && warden.demo === 0) throw Error('Demo domain cannot be invited for real staff');
  if (['department', 'technician'].includes(i.role) && !i.department) throw Error('Department is required for department admins and technicians');
  if (one('SELECT id FROM users WHERE LOWER(email)=?', email)) throw Error('An account with this email already exists');

  const rawToken = issueAuthToken({
    userId: null,
    kind: 'staff_invite',
    targetEmail: email,
    payload: {
      email,
      name: i.name,
      role: i.role,
      department: i.department,
      skill: i.department === 'IT' ? 'Internet' : i.department,
      title_role: i.title_role || (i.role === 'warden' ? 'Warden' : ''),
      hostel_id: warden.hostel_id,
      demo: warden.demo,
      invited_by: warden.id,
    },
    ttlMs: 72 * 3600000,
  });
  const inviteUrl = `${origin}/activate?token=${rawToken}`;
  let emailSent = false;
  if (emailProviderConfigured()) {
    await dispatchTransactionalEmail({
      to: email,
      subject: `HostelMind AI staff invitation (${i.role})`,
      text: `You were invited as ${i.title_role || i.role}. Activate your account at: ${inviteUrl}`,
    });
    emailSent = true;
  }
  db.prepare('INSERT INTO audit_logs(user_id,action,created) VALUES(?,?,?)').run(warden.id, `Invited ${i.role} (${email})`, Date.now());
  return { inviteUrl, emailSent, role: i.role, department: i.department };
}

export function inspectStaffInvite(rawToken: string) {
  const row = one("SELECT * FROM auth_tokens WHERE token_hash=? AND kind='staff_invite' AND used_at IS NULL AND expires>?", digest(rawToken), Date.now());
  if (!row) throw Error('Invitation link is invalid or expired');
  const p = JSON.parse(row.payload);
  return { email: p.email, name: p.name, role: p.role, department: p.department, title_role: p.title_role };
}

export function acceptStaffInvite(body: any) {
  const i = z.object({
    token: z.string().min(10).max(200),
    name: z.string().trim().min(2).max(120),
    mobile: z.string().trim().regex(/^[+\d ()-]{7,20}$/),
    password: z.string().min(8).max(200),
    confirmPassword: z.string().min(8).max(200),
  }).refine((d) => d.password === d.confirmPassword, { message: 'Passwords do not match' }).parse(body);

  const row = one("SELECT * FROM auth_tokens WHERE token_hash=? AND kind='staff_invite' AND used_at IS NULL AND expires>?", digest(i.token), Date.now());
  if (!row) throw Error('Invitation link is invalid or expired');
  const p = JSON.parse(row.payload);
  if (one('SELECT id FROM users WHERE LOWER(email)=?', p.email.toLowerCase())) throw Error('Account already exists');

  return db.transaction(() => {
    const userId = Number(
      db
        .prepare(
          `INSERT INTO users(email,password,role,name,skill,available,room,block,department,hostel_id,registration,demo,mobile,title_role,approval_status,residency_verified,email_verified,approved_by,approved_at,created)
           VALUES(?,?,?,?,?,1,'','',?,?,?, ?, ?,?,'APPROVED',1,1,?,?,?)`
        )
        .run(
          p.email.toLowerCase(),
          hashPassword(i.password),
          p.role,
          i.name,
          p.skill || '',
          p.department || '',
          p.hostel_id,
          '',
          p.demo,
          i.mobile,
          p.title_role || '',
          p.invited_by || null,
          Date.now(),
          Date.now()
        ).lastInsertRowid
    );
    db.prepare('UPDATE auth_tokens SET used_at=?,user_id=? WHERE id=?').run(Date.now(), userId, row.id);
    db.prepare('INSERT INTO audit_logs(user_id,action,created) VALUES(?,?,?)').run(userId, `Staff invite accepted (${p.role})`, Date.now());
    return { ok: true, role: p.role, email: p.email };
  })();
}

const SETUP_TOKEN_PATH = 'data/warden-setup.token';

export function hasRealWarden() {
  return Boolean(one("SELECT id FROM users WHERE role='warden' AND demo=0 LIMIT 1"));
}

export function ensureBootstrapTokenFile() {
  if (hasRealWarden()) return null;
  if (!existsSync(SETUP_TOKEN_PATH)) {
    const token = randomBytes(24).toString('hex');
    writeFileSync(SETUP_TOKEN_PATH, token, 'utf8');
  }
  return SETUP_TOKEN_PATH;
}

export function bootstrapInitialWarden(body: any) {
  if (hasRealWarden()) throw Error('Real hostel Warden already initialized');
  const i = z.object({
    setupToken: z.string().min(8).max(200),
    name: z.string().trim().min(2).max(120),
    email: z.string().trim().email().max(160),
    mobile: z.string().trim().regex(/^[+\d ()-]{7,20}$/),
    password: z.string().min(8).max(200),
    confirmPassword: z.string().min(8).max(200),
  }).refine((d) => d.password === d.confirmPassword, { message: 'Passwords do not match' }).parse(body);

  const expected = process.env.WARDEN_BOOTSTRAP_TOKEN || (existsSync(SETUP_TOKEN_PATH) ? readFileSync(SETUP_TOKEN_PATH, 'utf8').trim() : '');
  if (!expected || expected.length !== i.setupToken.trim().length || !timingSafeEqual(Buffer.from(expected), Buffer.from(i.setupToken.trim()))) {
    throw Error('Invalid bootstrap setup token');
  }
  const email = i.email.toLowerCase();
  if (email.endsWith('@hostelmind.demo')) throw Error('Cannot use demo domain for real Warden');
  if (one('SELECT id FROM users WHERE LOWER(email)=?', email)) throw Error('Email already exists');

  const id = Number(
    db
      .prepare(
        `INSERT INTO users(email,password,role,name,skill,available,room,block,department,hostel_id,registration,demo,mobile,title_role,approval_status,residency_verified,email_verified,approved_at,created)
         VALUES(?,?,'warden',?,'',1,'','','','campus-1','',0,?,'Chief Warden','APPROVED',1,1,?,?)`
      )
      .run(email, hashPassword(i.password), i.name, i.mobile, Date.now(), Date.now()).lastInsertRowid
  );
  if (existsSync(SETUP_TOKEN_PATH)) unlinkSync(SETUP_TOKEN_PATH);
  db.prepare('INSERT INTO audit_logs(user_id,action,created) VALUES(?,?,?)').run(id, 'Bootstrapped initial real Chief Warden', Date.now());
  return { ok: true, id, email };
}
