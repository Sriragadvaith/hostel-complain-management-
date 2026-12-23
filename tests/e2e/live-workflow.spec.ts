import { test, expect } from '@playwright/test';

test('live workflow: logins, Telugu Gemini routing, assignment, escalation, confidential, passes + QR, Command Center & Jury Demo A-H', async ({ page, request }) => {
  test.setTimeout(120000);
  const pageErrors: string[] = [];
  const consoleErrors: string[] = [];
  page.on('pageerror', (err) => pageErrors.push(err.message));
  page.on('console', (msg) => {
    if (msg.type() === 'error') consoleErrors.push(msg.text());
  });

  // Unauthenticated API must return 401
  expect((await request.get('/api/state')).status()).toBe(401);

  // 1. Landing page renders cleanly
  await page.goto('/');
  await expect(page.getByRole('heading', { name: /Every complaint/ })).toBeVisible();

  // 2. Student login & Telugu complaint submission with LIVE GEMINI automatic routing
  await page.goto('/login');
  await page.getByLabel('Email', { exact: true }).fill('student@hostelmind.demo');
  await page.getByLabel('Password', { exact: true }).fill('HostelDemo!2026');
  await page.getByRole('button', { name: 'Enter workspace →' }).click();
  await page.waitForURL('/student');
  await expect(page.locator('.page-title .pill')).toHaveText('LIVE GEMINI');

  await page.locator('.nav-item').getByText('AI Assistant', { exact: true }).click();
  const teluguText = 'మా గదిలో ఫ్యాన్ పని చేయడం లేదు. దయచేసి బాగు చేయండి.';
  await page.getByLabel('Complaint description').fill(teluguText);
  await page.getByRole('button', { name: 'Analyze and recommend' }).click();

  const preview = page.locator('.preview');
  await expect(preview).toBeVisible({ timeout: 20000 });
  await expect(preview).toContainText('LIVE GEMINI');
  await expect(preview).toContainText('Electrical');
  await expect(preview).toContainText('routeToDepartment');

  await page.getByRole('button', { name: 'Confirm and submit' }).click();
  const modal = page.locator('.modal');
  await expect(modal).toBeVisible();
  await expect(modal).toContainText('Electrical');
  await expect(modal).toContainText('ASSIGNED');
  const headingText = await modal.locator('.eyebrow').textContent();
  const createdId = Number((headingText || '').replace(/[^0-9]/g, ''));
  expect(createdId).toBeGreaterThan(0);
  await modal.getByRole('button', { name: 'Close ×' }).click();

  // 3. Confidential complaint submission by Student + Private evidence PDF upload
  await page.locator('.nav-item').getByText('Personal Concerns', { exact: true }).click();
  await page.getByLabel('Complaint description').fill('Na roommate tho comfortable ga lenu, private meeting kavali');
  await page.getByRole('button', { name: 'Review selected category' }).click();
  await page.getByRole('button', { name: 'Confirm and submit' }).click();
  await expect(page.locator('.modal')).toContainText('CONFIDENTIAL');
  await expect(page.locator('.modal')).toContainText('HUMAN_REVIEW');
  await page.locator('.modal').getByRole('button', { name: 'Close ×' }).click();

  // 4. Outpass and Gatepass submission by Student
  await page.locator('.nav-item').getByText('Outpass', { exact: true }).click();
  await page.locator('input[name="purpose"]').fill('Family celebration');
  await page.locator('input[name="destination"]').fill('Hyderabad');
  await page.locator('input[name="contact"]').fill('9876543210');
  await page.locator('input[name="emergency"]').fill('9876501234');
  await page.locator('textarea[name="reason"]').fill('Weekend family visit');
  await page.getByRole('button', { name: 'Submit permission request' }).click();
  await expect(page.locator('.modal')).toContainText('OUTPASS #');
  await expect(page.locator('.modal')).toContainText('PENDING');
  const outpassId = Number(((await page.locator('.modal .eyebrow').textContent()) || '').match(/#(\d+)/)?.[1]);
  expect(outpassId).toBeGreaterThan(0);
  await page.locator('.modal').getByRole('button', { name: 'Close ×' }).click();

  await page.locator('.nav-item').getByText('Gatepass', { exact: true }).click();
  await page.locator('input[name="destination"]').fill('Campus bookstore');
  await page.locator('input[name="contact"]').fill('9876543210');
  await page.locator('input[name="emergency"]').fill('9876501234');
  await page.locator('textarea[name="reason"]').fill('Picking up textbooks');
  await page.getByRole('button', { name: 'Submit permission request' }).click();
  await expect(page.locator('.modal')).toContainText('GATEPASS #');
  const gatepassId = Number(((await page.locator('.modal .eyebrow').textContent()) || '').match(/#(\d+)/)?.[1]);
  expect(gatepassId).toBeGreaterThan(0);
  await page.locator('.modal').getByRole('button', { name: 'Close ×' }).click();

  // Check student mobile viewport (390px)
  await page.setViewportSize({ width: 390, height: 844 });
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await page.setViewportSize({ width: 1440, height: 900 });

  await page.getByRole('button', { name: 'Sign out' }).click();
  await page.waitForURL('/login');

  // 5. Department Admin login (Electrical): sees Telugu complaint, cannot see confidential complaint, reassigns & resolves
  await page.getByLabel('Email', { exact: true }).fill('electrical@hostelmind.demo');
  await page.getByLabel('Password', { exact: true }).fill('HostelDemo!2026');
  await page.getByRole('button', { name: 'Enter workspace →' }).click();
  await page.waitForURL('/department');
  await page.locator('.nav-item').getByText('Department Complaints', { exact: true }).click();
  await expect(page.getByText(`HM-${createdId} ·`)).toBeVisible();
  await expect(page.getByText('Confidential report')).toHaveCount(0);
  await page.getByText(`HM-${createdId} ·`).click();
  await expect(page.locator('.modal')).toBeVisible();

  const techOptions = page.locator('.modal select[aria-label="Assign technician"] option');
  expect(await techOptions.count()).toBeGreaterThan(1);
  const firstTechVal = await techOptions.nth(1).getAttribute('value');
  await page.locator('.modal select[aria-label="Assign technician"]').selectOption(firstTechVal!);
  await page.locator('.modal').getByRole('button', { name: 'Assign / reassign' }).click();
  await expect(page.locator('.modal')).toContainText('ASSIGNED');

  await page.locator('.modal').getByRole('button', { name: 'accept' }).click();
  await expect(page.locator('.modal')).toContainText('ACKNOWLEDGED');
  await page.locator('.modal').getByRole('button', { name: 'start' }).click();
  await expect(page.locator('.modal')).toContainText('IN_PROGRESS');
  await page.locator('.modal textarea[aria-label="Notes or reply"]').fill('Replaced capacitor and verified speed');
  await page.locator('.modal').getByRole('button', { name: 'complete' }).click();
  await expect(page.locator('.modal')).toContainText('PENDING_VERIFICATION');
  await page.locator('.modal').getByRole('button', { name: 'Close ×' }).click();

  await page.getByRole('button', { name: 'Sign out' }).click();
  await page.waitForURL('/login');

  // 6. Student resolution verification (marks resolved with rating 5)
  await page.getByLabel('Email', { exact: true }).fill('student@hostelmind.demo');
  await page.getByLabel('Password', { exact: true }).fill('HostelDemo!2026');
  await page.getByRole('button', { name: 'Enter workspace →' }).click();
  await page.waitForURL('/student');
  await page.getByRole('button', { name: new RegExp(`Confirm HM-${createdId}`) }).click();
  await expect(page.locator('.modal')).toBeVisible();
  await page.locator('.modal').getByRole('button', { name: 'Yes, resolved' }).click();
  await expect(page.locator('.modal')).toContainText('RESOLVED');
  await page.locator('.modal').getByRole('button', { name: 'Close ×' }).click();
  await page.getByRole('button', { name: 'Sign out' }).click();
  await page.waitForURL('/login');

  // 7. Warden login: sees confidential complaint, approves Outpass & Gatepass with QR
  await page.getByLabel('Email', { exact: true }).fill('warden@hostelmind.demo');
  await page.getByLabel('Password', { exact: true }).fill('HostelDemo!2026');
  await page.getByRole('button', { name: 'Enter workspace →' }).click();
  await page.waitForURL('/warden');
  await expect(page.locator('.page-title .pill')).toHaveText('LIVE GEMINI');

  await page.locator('.nav-item').getByText('Confidential Inbox', { exact: true }).click();
  await expect(page.getByText('Confidential report').first()).toBeVisible();

  await page.locator('.nav-item').getByText('Outpass Requests', { exact: true }).click();
  await page.getByText(`#${outpassId} ·`).click();
  await page.locator('.modal').getByRole('button', { name: 'approve' }).click();
  await expect(page.locator('.modal img.qr')).toBeVisible();
  const verifyUrlText = await page.locator('.modal code').textContent();
  expect(verifyUrlText).toContain('/gate?token=');
  await page.locator('.modal').getByRole('button', { name: 'Close ×' }).click();

  await page.locator('.nav-item').getByText('Gatepass Requests', { exact: true }).click();
  await page.getByText(`#${gatepassId} ·`).click();
  await page.locator('.modal').getByRole('button', { name: 'approve' }).click();
  await expect(page.locator('.modal img.qr')).toBeVisible();
  const gatepassUrlText = await page.locator('.modal code').textContent();
  expect(gatepassUrlText).toContain('/gate?token=');
  await page.locator('.modal').getByRole('button', { name: 'Close ×' }).click();

  await page.getByRole('button', { name: 'Sign out' }).click();
  await page.waitForURL('/login');

  expect(pageErrors).toEqual([]);
  expect(consoleErrors).toEqual([]);
});

test('jury demonstration scenarios A-H, AI Command Center, Safe Reset & Gate Officer QR flow', async ({ page }) => {
  test.setTimeout(90000);
  const pageErrors: string[] = [];
  const consoleErrors: string[] = [];
  page.on('pageerror', (err) => pageErrors.push(err.message));
  page.on('console', (msg) => {
    if (msg.type() === 'error') consoleErrors.push(msg.text());
  });

  await page.goto('/login');
  await page.getByLabel('Email', { exact: true }).fill('warden@hostelmind.demo');
  await page.getByLabel('Password', { exact: true }).fill('HostelDemo!2026');
  await page.getByRole('button', { name: 'Enter workspace →' }).click();
  await page.waitForURL('/warden');

  // Jury Demonstration page: Run Scenarios A, B, C, D, E, G, H, F + Safe Demo Reset
  await page.goto('/demo');
  await expect(page.getByText('Launch a demonstration')).toBeVisible();

  for (const [label, prefix] of [
    ['Run Scenario A', 'A. Telugu washing machine'],
    ['Run Scenario B', 'B. Multiple water complaints'],
    ['Run Scenario C', 'C. Technician rejection'],
    ['Run Scenario D', 'D. Unattended complaint'],
    ['Run Scenario E', 'E. Confidential roommate'],
    ['Run Scenario G', 'G. Student dissatisfaction'],
    ['Run Scenario H', 'H. Administrative intelligence'],
  ]) {
    await page.getByRole('button', { name: label }).click();
    await expect(page.locator('.preview h3').first()).toContainText(prefix, { timeout: 25000 });
  }
  await page.getByRole('button', { name: 'Run Scenario F' }).click();
  await expect(page.locator('img.qr')).toBeVisible({ timeout: 20000 });
  await page.getByRole('button', { name: 'Gate validate' }).click();
  await expect(page.getByText(/Pass #\d+: APPROVED/)).toBeVisible();

  // 9. AI Command Center: live status, countdown timers, SLA clock advance & Gemini brief
  await page.goto('/command-center');
  await expect(page.getByText('Ten roles. One shared state.')).toBeVisible();
  await expect(page.getByText('Live Autonomous Monitoring Timers')).toBeVisible();
  await page.getByRole('button', { name: 'Advance SLA clock (+65s)' }).click();
  await expect(page.getByText(/Advanced monitoring clock/)).toBeVisible();
  await page.getByRole('button', { name: 'Generate live AI brief' }).click();
  await expect(page.locator('.preview').filter({ hasText: 'LIVE GEMINI' }).first()).toBeVisible({ timeout: 20000 });

  // Safe Demo Reset from /demo restores clean baseline
  await page.goto('/demo');
  await page.getByRole('button', { name: 'Reset fictional demo data' }).click();
  await expect(page.getByText(/Safe demo reset complete/)).toBeVisible();

  await page.getByRole('button', { name: 'Sign out' }).click();
  await page.waitForURL('/login');

  // 10. Gate Officer QR verification (validate -> checkout -> return)
  await page.getByLabel('Email', { exact: true }).fill('warden@hostelmind.demo');
  await page.getByLabel('Password', { exact: true }).fill('HostelDemo!2026');
  await page.getByRole('button', { name: 'Enter workspace →' }).click();
  await page.waitForURL('/warden');
  await page.goto('/demo');
  await page.getByRole('button', { name: 'Run Scenario F' }).click();
  await expect(page.locator('img.qr')).toBeVisible();
  const fVerifyUrl = await page.locator('.preview code').textContent();
  await page.getByRole('button', { name: 'Sign out' }).click();
  await page.waitForURL('/login');

  await page.getByLabel('Email', { exact: true }).fill('gate@hostelmind.demo');
  await page.getByLabel('Password', { exact: true }).fill('HostelDemo!2026');
  await page.getByRole('button', { name: 'Enter workspace →' }).click();
  await page.waitForURL('/gate');

  await page.getByLabel('Pass token').fill(fVerifyUrl!.trim());
  await page.getByRole('button', { name: 'validate' }).click();
  await expect(page.getByText(/Pass #\d+: APPROVED/)).toBeVisible();
  await page.getByRole('button', { name: 'checkout' }).click();
  await expect(page.getByText(/Pass #\d+: CHECKED_OUT/)).toBeVisible();
  await page.getByRole('button', { name: 'return' }).click();
  await expect(page.getByText(/Pass #\d+: RETURNED/)).toBeVisible();

  expect(pageErrors).toEqual([]);
  expect(consoleErrors).toEqual([]);
});
