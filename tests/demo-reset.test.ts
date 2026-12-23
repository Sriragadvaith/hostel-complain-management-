import { beforeAll, expect, test } from 'vitest';
process.env.DB_PATH = 'data/demo-test-' + Date.now() + '.db';
process.env.DEMO_MODE = 'true';
delete process.env.GEMINI_API_KEY;

let d: typeof import('../src/database/connection');
let demo: typeof import('../src/services/demo');
let warden: any;
let student: any;

beforeAll(async () => {
  d = await import('../src/database/connection');
  demo = await import('../src/services/demo');
  warden = d.one("SELECT * FROM users WHERE email='warden@hostelmind.demo'");
  student = d.one("SELECT * FROM users WHERE email='student@hostelmind.demo'");
});

test('jury scenarios B, C, D, E, F, G execute genuine DB workflows', async () => {
  const b = await demo.runDemoScenario(warden, 'B', 'http://127.0.0.1:3000');
  expect(b.items).toHaveLength(3);
  expect(new Set(b.items.map((i: any) => i.incident_id)).size).toBe(1);

  const c = await demo.runDemoScenario(warden, 'C', 'http://127.0.0.1:3000');
  expect(c.items[0].status).toBe('ASSIGNED');
  expect(d.all("SELECT * FROM assignments WHERE complaint_id=? AND status='rejected'", c.items[0].id)).toHaveLength(1);

  const dRes = await demo.runDemoScenario(warden, 'D', 'http://127.0.0.1:3000');
  expect(d.all("SELECT * FROM scheduled_actions WHERE complaint_id=? AND status='pending'", dRes.items[0].id)).toHaveLength(4);
  demo.advanceMonitoringClock(warden, 65000);
  expect(d.one('SELECT status FROM complaints WHERE id=?', dRes.items[0].id).status).toBe('ESCALATED');

  const e = await demo.runDemoScenario(warden, 'E', 'http://127.0.0.1:3000');
  expect(e.items[0].confidential).toBe(1);
  expect(e.items[0].status).toBe('HUMAN_REVIEW');

  const f = await demo.runDemoScenario(warden, 'F', 'http://127.0.0.1:3000');
  expect(f.pass.status).toBe('APPROVED');
  expect(f.pass.token).toHaveLength(64);
  expect(f.pass.qr).toContain('data:image/png');

  const g = await demo.runDemoScenario(warden, 'G', 'http://127.0.0.1:3000');
  expect(g.items[0].reopens).toBe(1);

  const h = await demo.runDemoScenario(warden, 'H', 'http://127.0.0.1:3000');
  expect(h.intelligence.summary).toBeTruthy();
  expect(h.intelligence.recurringRooms.length).toBeGreaterThan(0);
});

test('safe demo reset removes only demo=1 records and preserves demo=0 records', () => {
  const realUserId = Number(
    d.db
      .prepare("INSERT INTO users(email,password,role,name,room,block,hostel_id,demo) VALUES(?,?,?,?,?,?,?,0)")
      .run('real-student@campus.edu', student.password, 'student', 'Real Student', '301', 'B', 'campus-1')
      .lastInsertRowid
  );
  const realComplaintId = Number(
    d.db
      .prepare("INSERT INTO complaints(student_id,title,description,category,priority,status,room,block,floor,confidential,created,updated,provider,department,hostel_id,demo) VALUES(?,?,?,?,?,?,?,?,?,0,?,?,?,'Electrical','campus-1',0)")
      .run(realUserId, 'Real non-demo record', 'Must survive demo reset', 'Electrical', 'P3', 'CLASSIFIED', '301', 'B', 3, Date.now(), Date.now(), 'LOCAL FALLBACK')
      .lastInsertRowid
  );

  const res = demo.safeDemoReset(warden);
  expect(res.ok).toBe(true);
  expect(res.restoredBaseline).toBe(60);
  expect(d.one('SELECT COUNT(*) n FROM complaints WHERE demo=1').n).toBe(60);
  expect(d.one('SELECT COUNT(*) n FROM passes WHERE demo=1').n).toBe(0);
  expect(d.one('SELECT * FROM complaints WHERE id=? AND demo=0', realComplaintId)).toBeTruthy();
  expect(() => demo.safeDemoReset({ ...warden, demo: 0 })).toThrow('Forbidden');
  expect(() => demo.safeDemoReset(student)).toThrow('Forbidden');
});
