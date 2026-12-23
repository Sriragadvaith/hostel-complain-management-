import { beforeAll, expect, test } from 'vitest';
process.env.DB_PATH = 'data/auth-test-' + Date.now() + '.db';
process.env.DEMO_MODE = 'true';
delete process.env.GEMINI_API_KEY;
delete process.env.RESEND_API_KEY;
delete process.env.EMAIL_WEBHOOK_URL;

let d: typeof import('../src/database/connection');
let auth: typeof import('../src/services/auth');
let orch: typeof import('../src/agents/orchestrator');
let portal: typeof import('../src/services/portal');
let demoSvc: typeof import('../src/services/demo');
let realWarden: any;

beforeAll(async () => {
  d = await import('../src/database/connection');
  auth = await import('../src/services/auth');
  orch = await import('../src/agents/orchestrator');
  portal = await import('../src/services/portal');
  demoSvc = await import('../src/services/demo');
  process.env.WARDEN_BOOTSTRAP_TOKEN = 'test-bootstrap-secret-12345';
  const res = auth.bootstrapInitialWarden({
    setupToken: 'test-bootstrap-secret-12345',
    name: 'Chief Warden Real',
    email: 'chief@college.edu',
    mobile: '9876500001',
    password: 'WardenStrong!2026',
    confirmPassword: 'WardenStrong!2026',
  });
  realWarden = d.one('SELECT * FROM users WHERE id=?', res.id);
});

test('real student signup enforces duplicates, residency approval, and role isolation', async () => {
  const reg = await auth.registerStudent(
    {
      name: 'Riya Verma',
      registration: '24CS1001',
      email: 'riya@college.edu',
      mobile: '9876543211',
      college_name: 'National Tech Institute',
      branch: 'CSE',
      academic_year: '2nd Year',
      block: 'A',
      floor: 2,
      room: '204',
      password: 'StudentPass!2026',
      confirmPassword: 'StudentPass!2026',
    },
    'http://127.0.0.1:3000'
  );
  expect(reg.approvalStatus).toBe('PENDING');
  expect(reg.residencyVerified).toBe(false);
  expect(reg.emailProviderConfigured).toBe(false);
  expect(reg.emailSent).toBe(false);

  // Duplicate email & duplicate roll number blocked
  await expect(
    auth.registerStudent(
      {
        name: 'Other',
        registration: '24CS9999',
        email: 'riya@college.edu',
        mobile: '9876543212',
        college_name: 'National Tech Institute',
        branch: 'CSE',
        academic_year: '2nd Year',
        block: 'A',
        floor: 2,
        room: '205',
        password: 'StudentPass!2026',
        confirmPassword: 'StudentPass!2026',
      },
      'http://127.0.0.1:3000'
    )
  ).rejects.toThrow(/email already exists/i);

  await expect(
    auth.registerStudent(
      {
        name: 'Other',
        registration: '24cs1001',
        email: 'other@college.edu',
        mobile: '9876543212',
        college_name: 'National Tech Institute',
        branch: 'CSE',
        academic_year: '2nd Year',
        block: 'A',
        floor: 2,
        room: '205',
        password: 'StudentPass!2026',
        confirmPassword: 'StudentPass!2026',
      },
      'http://127.0.0.1:3000'
    )
  ).rejects.toThrow(/roll number already exists/i);

  // Pending student cannot sign in yet
  expect(() =>
    auth.authenticateUser({ identifier: '24CS1001', password: 'StudentPass!2026', environment: 'real', clientIp: '10.0.0.1' })
  ).toThrow(/pending Warden residency approval/i);

  // Warden approves student -> can now sign in with email OR roll number
  auth.approveOrUpdateUser(realWarden, { userId: reg.id, operation: 'approve', reason: 'Verified ID card' });
  const sessionByRoll = auth.authenticateUser({
    identifier: '24cs1001',
    password: 'StudentPass!2026',
    environment: 'real',
    clientIp: '10.0.0.1',
  });
  expect(sessionByRoll.role).toBe('student');
  expect(sessionByRoll.demo).toBe(false);
});

test('approved roster auto-verifies residency, and email verification alone never grants hostel access', async () => {
  auth.upsertRosterEntry(realWarden, {
    registration: '24EC2002',
    email: 'kiran@college.edu',
    name: 'Kiran Sai',
    block: 'B',
    floor: 3,
    room: '305',
  });
  const matched = await auth.registerStudent(
    {
      name: 'Kiran Sai',
      registration: '24EC2002',
      email: 'kiran@college.edu',
      mobile: '9876543222',
      college_name: 'National Tech Institute',
      branch: 'ECE',
      academic_year: '3rd Year',
      block: 'B',
      floor: 3,
      room: '305',
      password: 'StudentPass!2026',
      confirmPassword: 'StudentPass!2026',
    },
    'http://127.0.0.1:3000'
  );
  expect(matched.residencyVerified).toBe(true);
  expect(matched.approvalStatus).toBe('APPROVED');

  // Even if someone receives an email token for an unapproved student, email verification alone keeps status PENDING
  const unapproved = await auth.registerStudent(
    {
      name: 'Meena Rao',
      registration: '24ME3003',
      email: 'meena@college.edu',
      mobile: '9876543233',
      college_name: 'National Tech Institute',
      branch: 'MECH',
      academic_year: '1st Year',
      block: 'C',
      floor: 1,
      room: '102',
      password: 'StudentPass!2026',
      confirmPassword: 'StudentPass!2026',
    },
    'http://127.0.0.1:3000'
  );
  const rawToken = 'manual-test-email-token-' + Date.now();
  const { createHash } = await import('node:crypto');
  d.db
    .prepare("INSERT INTO auth_tokens(user_id,kind,token_hash,target_email,expires,created) VALUES(?,'email_verify',?,?,?,?)")
    .run(unapproved.id, createHash('sha256').update(rawToken).digest('hex'), 'meena@college.edu', Date.now() + 60000, Date.now());
  const verified = auth.verifyAccountEmail(rawToken);
  expect(verified.emailVerified).toBe(true);
  expect(verified.residencyVerified).toBe(false);
  expect(verified.approvalStatus).toBe('PENDING');
});

test('staff invitations, real complaint synchronization, isolation, rate limit, recovery & safe demo reset', async () => {
  // Invite real Electrical Dept Admin & Technician
  const adminInvite = await auth.createStaffInvite(
    realWarden,
    { name: 'Electrical Dept Head', email: 'elec.head@college.edu', role: 'department', department: 'Electrical' },
    'http://127.0.0.1:3000'
  );
  const adminToken = new URL(adminInvite.inviteUrl).searchParams.get('token')!;
  const adminAccepted = auth.acceptStaffInvite({
    token: adminToken,
    name: 'Electrical Dept Head',
    mobile: '9876500111',
    password: 'StaffPass!2026',
    confirmPassword: 'StaffPass!2026',
  });
  expect(adminAccepted.role).toBe('department');

  const techInvite = await auth.createStaffInvite(
    realWarden,
    { name: 'Real Electrician', email: 'elec.tech@college.edu', role: 'technician', department: 'Electrical' },
    'http://127.0.0.1:3000'
  );
  auth.acceptStaffInvite({
    token: new URL(techInvite.inviteUrl).searchParams.get('token')!,
    name: 'Real Electrician',
    mobile: '9876500222',
    password: 'StaffPass!2026',
    confirmPassword: 'StaffPass!2026',
  });

  // Real student submits complaint -> routes to real Electrical Admin & real Technician; demo Warden CANNOT read it
  const riya = d.one("SELECT * FROM users WHERE email='riya@college.edu'");
  const elecAdmin = d.one("SELECT * FROM users WHERE email='elec.head@college.edu'");
  const demoWarden = d.one("SELECT * FROM users WHERE email='warden@hostelmind.demo'");

  const cid = await orch.create(riya.id, 'Ceiling fan stopped working in room', false, 'Electrical', 'Fan malfunction');
  expect(portal.complaint(riya, cid).demo).toBe(0);
  expect(portal.complaint(elecAdmin, cid).department).toBe('Electrical');
  expect(portal.complaint(realWarden, cid).id).toBe(cid);
  expect(() => portal.complaint(demoWarden, cid)).toThrow('Forbidden');

  // Other real student cannot read Riya's complaint
  const kiran = d.one("SELECT * FROM users WHERE email='kiran@college.edu'");
  expect(() => portal.complaint(kiran, cid)).toThrow('Forbidden');

  // Login rate limit after 5 failures -> recovery link resets password and clears lock
  for (let i = 0; i < 5; i++) {
    expect(() =>
      auth.authenticateUser({ identifier: 'riya@college.edu', password: 'WrongPassword', environment: 'real', clientIp: '10.0.0.99' })
    ).toThrow();
  }
  expect(() =>
    auth.authenticateUser({ identifier: 'riya@college.edu', password: 'StudentPass!2026', environment: 'real', clientIp: '10.0.0.99' })
  ).toThrow(/Too many failed login attempts/i);

  const recovery = auth.issueWardenRecoveryLink(realWarden, riya.id, 'http://127.0.0.1:3000');
  const resetToken = new URL(recovery.resetUrl).searchParams.get('token')!;
  auth.resetPasswordWithToken(resetToken, 'NewStudentPass!2026', 'NewStudentPass!2026');
  const afterReset = auth.authenticateUser({
    identifier: 'riya@college.edu',
    password: 'NewStudentPass!2026',
    environment: 'real',
    clientIp: '10.0.0.99',
  });
  expect(afterReset.role).toBe('student');

  // Safe demo reset does NOT remove real student, real Warden, or real complaint
  const resetRes = demoSvc.safeDemoReset(demoWarden);
  expect(resetRes.ok).toBe(true);
  expect(d.one('SELECT * FROM users WHERE id=?', riya.id)).toBeTruthy();
  expect(portal.complaint(realWarden, cid).id).toBe(cid);
});
