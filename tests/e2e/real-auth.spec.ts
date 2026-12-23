import { test, expect } from '@playwright/test';
import { spawn, ChildProcess } from 'node:child_process';
import { existsSync, rmSync } from 'node:fs';

const PORT = 3011;
const BASE_URL = `http://127.0.0.1:${PORT}`;
const DB_PATH = `data/e2e-real-${Date.now()}.db`;
const SETUP_TOKEN = 'e2e-bootstrap-token-987654';
let serverProc: ChildProcess | null = null;

test.beforeAll(async () => {
  serverProc = spawn(process.execPath, ['node_modules/next/dist/bin/next', 'start', '-H', '127.0.0.1', '-p', String(PORT)], {
    env: {
      ...process.env,
      DB_PATH,
      DEMO_MODE: 'true',
      WARDEN_BOOTSTRAP_TOKEN: SETUP_TOKEN,
    },
    stdio: 'ignore',
  });
  for (let i = 0; i < 40; i++) {
    try {
      const r = await fetch(`${BASE_URL}/api/config`);
      if (r.ok) return;
    } catch {}
    await new Promise((r) => setTimeout(r, 250));
  }
  throw Error('Isolated real-auth test server failed to start');
});

test.afterAll(async () => {
  if (serverProc && !serverProc.killed) serverProc.kill();
  await new Promise((r) => setTimeout(r, 500));
  for (const suffix of ['', '-shm', '-wal']) {
    try {
      if (existsSync(DB_PATH + suffix)) rmSync(DB_PATH + suffix, { force: true });
    } catch {}
  }
});

test('real-world registration, Warden approval, staff invite, multi-session sync & environment isolation', async ({ browser }) => {
  test.setTimeout(90000);
  const uniq = String(Date.now()).slice(-6);
  const studentRoll = `24REAL${uniq}`;
  const studentEmail = `student.${uniq}@college.edu`;
  const peerRoll = `24PEER${uniq}`;
  const peerEmail = `peer.${uniq}@college.edu`;
  const deptEmail = `plumbing.real.${uniq}@college.edu`;
  const wardenEmail = `chief.${uniq}@college.edu`;
  const wardenPass = 'ChiefWarden!2026';

  const wardenCtx = await browser.newContext({ baseURL: BASE_URL });
  const wardenPage = await wardenCtx.newPage();

  // 1. Initialize Chief Warden via Real Hostel Portal setup
  await wardenPage.goto('/login?mode=real');
  await wardenPage.getByRole('button', { name: /initialize Chief Warden/i }).click();
  await wardenPage.getByLabel('Setup token').fill(SETUP_TOKEN);
  await wardenPage.getByLabel('Chief Warden full name').fill('Real Chief Warden');
  await wardenPage.getByLabel('Official email').fill(wardenEmail);
  await wardenPage.getByLabel('Mobile number').fill('9999911111');
  await wardenPage.getByLabel('Password (min 8 characters)').fill(wardenPass);
  await wardenPage.getByLabel('Confirm password').fill(wardenPass);
  await wardenPage.getByRole('button', { name: 'Initialize Chief Warden' }).click();
  await expect(wardenPage.getByText(`Chief Warden ${wardenEmail} initialized`)).toBeVisible();

  // 2. Student registers via /signup
  const studentCtx = await browser.newContext({ baseURL: BASE_URL });
  const studentPage = await studentCtx.newPage();
  await studentPage.goto('/signup');
  await studentPage.getByLabel('Full name').fill('Anika Reddy');
  await studentPage.getByLabel('College roll number').fill(studentRoll);
  await studentPage.getByLabel('College email address').fill(studentEmail);
  await studentPage.getByLabel('Mobile number').fill('9876543210');
  await studentPage.getByLabel('College name').fill('Vignan Engineering College');
  await studentPage.getByLabel('Branch').fill('CSE');
  await studentPage.getByLabel('Room number').fill('308');
  await studentPage.getByLabel('Password (min 8 characters)').fill('RealStudent!2026');
  await studentPage.getByLabel('Confirm password').fill('RealStudent!2026');
  await studentPage.getByRole('button', { name: 'Create Student Account →' }).click();
  await expect(studentPage.getByText('PENDING WARDEN APPROVAL')).toBeVisible();

  // Pending student cannot sign in yet
  await studentPage.goto('/login?mode=real');
  await studentPage.getByLabel('Email', { exact: true }).fill(studentRoll);
  await studentPage.getByLabel('Password', { exact: true }).fill('RealStudent!2026');
  await studentPage.getByRole('button', { name: 'Enter workspace →' }).click();
  await expect(studentPage.locator('.error[role="alert"]')).toContainText('pending Warden residency approval');

  // Demo accounts are rejected in Real Hostel Portal mode
  await studentPage.getByLabel('Email', { exact: true }).fill('student@hostelmind.demo');
  await studentPage.getByLabel('Password', { exact: true }).fill('HostelDemo!2026');
  await studentPage.getByRole('button', { name: 'Enter workspace →' }).click();
  await expect(studentPage.locator('.error[role="alert"]')).toContainText('Demo accounts cannot sign in to the Real Hostel Portal');

  // 3. Real Warden logs in, approves student & invites Plumbing Department Admin
  await wardenPage.getByLabel('Email', { exact: true }).fill(wardenEmail);
  await wardenPage.getByLabel('Password', { exact: true }).fill(wardenPass);
  await wardenPage.getByRole('button', { name: 'Enter workspace →' }).click();
  await wardenPage.waitForURL('/warden');

  await wardenPage.locator('.nav-item').getByText('Access & Staff', { exact: true }).click();
  await expect(wardenPage.getByText('Anika Reddy')).toBeVisible();
  await wardenPage.locator('tr', { hasText: studentEmail }).getByRole('button', { name: 'Approve' }).click();
  await expect(wardenPage.locator('tr', { hasText: studentEmail })).toContainText('APPROVED');

  const inviteSection = wardenPage.locator('section.panel', { hasText: 'Authorized Staff Invitation' });
  await inviteSection.getByLabel('Staff full name').fill('Real Plumbing Admin');
  await inviteSection.getByLabel('Staff email').fill(deptEmail);
  await inviteSection.locator('select[name="role"]').selectOption('department');
  await inviteSection.locator('select[name="department"]').selectOption('Plumbing');
  await inviteSection.getByRole('button', { name: 'Generate secure staff invite' }).click();
  const inviteUrl = await inviteSection.locator('code').textContent();
  expect(inviteUrl).toContain('/activate?token=');

  // 4. Accept staff invitation in a third isolated browser session
  const deptCtx = await browser.newContext({ baseURL: BASE_URL });
  const deptPage = await deptCtx.newPage();
  await deptPage.goto(inviteUrl!.trim());
  await deptPage.getByLabel('Mobile number').fill('9876500333');
  await deptPage.getByLabel('Password (min 8 characters)').fill('RealStaff!2026');
  await deptPage.getByLabel('Confirm password').fill('RealStaff!2026');
  await deptPage.getByRole('button', { name: 'Activate Staff Account' }).click();
  await expect(deptPage.getByText('is active')).toBeVisible();

  await deptPage.goto('/login?mode=real');
  await deptPage.getByLabel('Email', { exact: true }).fill(deptEmail);
  await deptPage.getByLabel('Password', { exact: true }).fill('RealStaff!2026');
  await deptPage.getByRole('button', { name: 'Enter workspace →' }).click();
  await deptPage.waitForURL('/department');

  // 5. Approved student signs in using College Roll Number & verifies Profile + session persistence
  await studentPage.getByLabel('Email', { exact: true }).fill(studentRoll);
  await studentPage.getByLabel('Password', { exact: true }).fill('RealStudent!2026');
  await studentPage.getByRole('button', { name: 'Enter workspace →' }).click();
  await studentPage.waitForURL('/student');
  await studentPage.reload();
  await expect(studentPage.locator('.page-title')).toContainText(studentRoll);

  await studentPage.locator('.nav-item').getByText('Profile', { exact: true }).click();
  await expect(studentPage.getByText('Vignan Engineering College')).toBeVisible();
  await expect(studentPage.getByText('REAL HOSTEL ACCOUNT')).toBeVisible();

  // 6. Registered student submits Plumbing complaint -> syncs to Real Dept Admin & Real Warden
  await studentPage.locator('.nav-item').getByText('Raise Complaint', { exact: true }).click();
  await studentPage.locator('select').first().selectOption('Plumbing');
  await studentPage.getByLabel('Complaint description').fill(`Real leak in room 308 ${uniq}`);
  await studentPage.getByRole('button', { name: 'Review selected category' }).click();
  await studentPage.getByRole('button', { name: 'Confirm and submit' }).click();
  await expect(studentPage.locator('.modal')).toContainText(`Real leak in room 308 ${uniq}`);
  const modalText = await studentPage.locator('.modal .eyebrow').textContent();
  const complaintId = Number((modalText || '').replace(/[^0-9]/g, ''));

  await deptPage.locator('.nav-item').getByText('Department Complaints', { exact: true }).click();
  await expect(deptPage.getByText(`HM-${complaintId} ·`)).toBeVisible({ timeout: 8000 });

  await wardenPage.locator('.nav-item').getByText('All Complaints', { exact: true }).click();
  await expect(wardenPage.getByText(`HM-${complaintId} ·`)).toBeVisible({ timeout: 8000 });

  // Demo Warden cannot read real complaint (403)
  const demoCtx = await browser.newContext({ baseURL: BASE_URL });
  await demoCtx.request.post('/api/login', { data: { email: 'warden@hostelmind.demo', password: 'HostelDemo!2026' } });
  expect((await demoCtx.request.get('/api/state?id=' + complaintId)).status()).toBe(403);
  await demoCtx.close();

  // 7. Peer student added via Approved Roster cannot access Anika's complaint (403)
  await wardenPage.locator('.nav-item').getByText('Access & Staff', { exact: true }).click();
  const rosterSection = wardenPage.locator('section.panel', { hasText: 'Approved Student Roster' });
  await rosterSection.locator('input[name="registration"]').fill(peerRoll);
  await rosterSection.locator('input[name="room"]').fill('309');
  await rosterSection.getByRole('button', { name: 'Add / update roster entry' }).click();
  await expect(rosterSection).toContainText(peerRoll);

  const peerCtx = await browser.newContext({ baseURL: BASE_URL });
  const signupRes = await peerCtx.request.post('/api/signup', {
    data: {
      name: 'Peer Student',
      registration: peerRoll,
      email: peerEmail,
      mobile: '9876543999',
      college_name: 'Vignan Engineering College',
      branch: 'ECE',
      academic_year: '2nd Year',
      block: 'A',
      floor: 2,
      room: '309',
      password: 'RealStudent!2026',
      confirmPassword: 'RealStudent!2026',
    },
  });
  expect((await signupRes.json()).approvalStatus).toBe('APPROVED');
  await peerCtx.request.post('/api/login', { data: { identifier: peerRoll, password: 'RealStudent!2026', environment: 'real' } });
  expect((await peerCtx.request.get('/api/state?id=' + complaintId)).status()).toBe(403);

  await peerCtx.close();
  await deptCtx.close();
  await studentCtx.close();
  await wardenCtx.close();
});
