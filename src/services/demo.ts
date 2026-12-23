import QRCode from 'qrcode';
import { db, all, one } from '../database/connection';
import { create, recordAgentEvent, tick } from '../agents/orchestrator';
import { administrativeSummary } from './gemini';
import { passAction, passTick, submitPass, updateComplaint } from './portal';

export type DemoScenario = 'A' | 'B' | 'C' | 'D' | 'E' | 'F' | 'G' | 'H' | 'fan' | 'water' | 'confidential';

function getStudent(hostelId: string, offset = 0) {
  const rows = all("SELECT * FROM users WHERE role='student' AND demo=1 AND hostel_id=? ORDER BY id LIMIT 10", hostelId);
  return rows[offset] || rows[0];
}

export async function runDemoScenario(warden: any, scenario: DemoScenario, origin: string) {
  if (warden.role !== 'warden' || process.env.DEMO_MODE !== 'true' || !warden.demo) {
    throw Error('Forbidden');
  }
  const hostelId = warden.hostel_id;
  const student = getStudent(hostelId, 0);
  const ids: number[] = [];
  const steps: string[] = [];
  let passSummary: any = null;
  let intelligence: any = null;

  if (scenario === 'A' || scenario === 'fan') {
    const text =
      scenario === 'A'
        ? 'అన్న వాషింగ్ మెషిన్ లో బట్టలు ఇరుక్కుపోయాయి, దయచేసి సహాయం చేయండి.'
        : 'Anna maa room lo fan work avvatledu.';
    const id = await create(student.id, text, false);
    ids.push(id);
    const c = one('SELECT * FROM complaints WHERE id=?', id);
    steps.push(`Telugu complaint HM-${id} classified as ${c.category} (${c.provider}) → routed to ${c.department} and assigned.`);
  } else if (scenario === 'B' || scenario === 'water') {
    const s1 = getStudent(hostelId, 0);
    const s2 = getStudent(hostelId, 2);
    const s3 = getStudent(hostelId, 4);
    const prompts = [
      'No water supply in bathroom',
      'Water ravatledu morning nundi',
      'బాత్రూం ట్యాప్ పని చేయడం లేదు, నీరు రావడం లేదు',
    ];
    for (const [idx, s] of [s1, s2, s3].entries()) {
      ids.push(await create(s.id, prompts[idx], false));
    }
    const c0 = one('SELECT * FROM complaints WHERE id=?', ids[0]);
    steps.push(`3 water complaints (${ids.map((i) => `HM-${i}`).join(', ')}) linked under Incident #${c0.incident_id} with one coordinated assignment.`);
  } else if (scenario === 'C') {
    db.prepare("UPDATE users SET available=1 WHERE hostel_id=? AND demo=1 AND role='technician' AND department='Electrical'").run(hostelId);
    const id = await create(student.id, 'Ceiling fan regulator sparking and stopped spinning', false, 'Electrical', 'Fan malfunction');
    ids.push(id);
    const initial = one('SELECT * FROM complaints WHERE id=?', id);
    const firstTech = one('SELECT * FROM users WHERE id=?', initial.technician_id);
    if (!firstTech) throw Error('No available Electrical technician found for rejection demo');
    updateComplaint(firstTech, {
      id,
      operation: 'reject',
      notes: 'Scenario C: primary technician tied up on urgent main-panel fault; triggering automatic reassignment.',
    });
    const after = one('SELECT * FROM complaints WHERE id=?', id);
    const secondTech = after.technician_id ? one('SELECT * FROM users WHERE id=?', after.technician_id) : null;
    steps.push(`HM-${id} assigned to ${firstTech.name}, rejected, and automatically reassigned to ${secondTech ? secondTech.name : 'escalation queue'} (${after.status}).`);
  } else if (scenario === 'D') {
    const id = await create(student.id, 'Hostel corridor Wi-Fi router is down and unresponsive', false, 'Internet', 'Router failure');
    ids.push(id);
    const jobs = all("SELECT kind, due FROM scheduled_actions WHERE complaint_id=? AND status='pending' ORDER BY due", id);
    steps.push(`Unattended HM-${id} registered with ${jobs.length} durable monitoring checks (${jobs.map((j) => j.kind).join(' → ')}). Watch live countdowns or advance clock.`);
  } else if (scenario === 'E' || scenario === 'confidential') {
    const id = await create(student.id, 'Na roommate tho comfortable ga lenu, private discussion kavali', true);
    ids.push(id);
    steps.push(`Confidential HM-${id} routed exclusively to Warden HUMAN_REVIEW; bypassed AI inference, technician dispatch, and public heatmap.`);
  } else if (scenario === 'F') {
    const now = Date.now();
    const { id: passId } = submitPass(student, {
      kind: 'OUTPASS',
      purpose: 'Family celebration',
      destination: 'Secunderabad',
      reason: 'Jury demonstration outpass verification workflow',
      contact: '9876543210',
      emergency_contact: '9876501234',
      leaving: now - 1000,
      return_at: now + 6 * 3600000,
    });
    passAction(warden, { id: passId, operation: 'approve' });
    const p = one('SELECT * FROM passes WHERE id=?', passId);
    const verifyUrl = `${origin}/gate?token=${p.token}`;
    const qr = await QRCode.toDataURL(verifyUrl);
    passSummary = {
      id: passId,
      status: p.status,
      kind: p.kind,
      purpose: p.purpose,
      destination: p.destination,
      token: p.token,
      verifyUrl,
      qr,
      student: { name: student.name, registration: student.registration, block: student.block, room: student.room },
    };
    steps.push(`Outpass #${passId} submitted by ${student.name} and approved by ${warden.name} with opaque 64-char token and QR.`);
  } else if (scenario === 'G') {
    db.prepare("UPDATE users SET available=1 WHERE hostel_id=? AND demo=1 AND role='technician' AND department='Plumbing'").run(hostelId);
    const id = await create(student.id, 'Washroom tap leaking continuously after previous check', false, 'Plumbing', 'Water leakage');
    ids.push(id);
    const assigned = one('SELECT * FROM complaints WHERE id=?', id);
    const tech1 = one('SELECT * FROM users WHERE id=?', assigned.technician_id);
    if (!tech1) throw Error('No Plumbing technician available for Scenario G');
    updateComplaint(tech1, { id, operation: 'accept', notes: 'Inspecting tap assembly' });
    updateComplaint(tech1, { id, operation: 'start', notes: 'Replacing rubber washer' });
    updateComplaint(tech1, { id, operation: 'complete', notes: 'Tap washer replaced and tested' });
    updateComplaint(student, { id, operation: 'verify', result: 'unresolved', rating: 1, notes: 'Tap is still leaking; requesting follow-up' });
    const reopened = one('SELECT * FROM complaints WHERE id=?', id);
    const tech2 = reopened.technician_id ? one('SELECT * FROM users WHERE id=?', reopened.technician_id) : null;
    steps.push(`HM-${id} completed by ${tech1.name}, rejected by student verification (rating 1/5), reopened (reopens=${reopened.reopens}), and reassigned to ${tech2 ? tech2.name : 'Warden escalation'} (${reopened.status}).`);
  } else if (scenario === 'H') {
    const records = all('SELECT department,status,reopens,block,room FROM complaints WHERE hostel_id=? AND demo=1 AND confidential=0', hostelId);
    const aggregates = Array.from(new Set(records.map((r) => r.department))).map((department) => ({
      department,
      total: records.filter((r) => r.department === department).length,
      active: records.filter((r) => r.department === department && r.status !== 'RESOLVED').length,
      reopened: records.filter((r) => r.department === department && r.reopens > 0).length,
    }));
    const ai = await administrativeSummary(aggregates);
    const roomCounts = new Map<string, number>();
    for (const r of records) {
      const k = `${r.block}/${r.room}`;
      roomCounts.set(k, (roomCounts.get(k) || 0) + 1);
    }
    const recurringRooms = Array.from(roomCounts.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 4)
      .map(([room, count]) => ({ room, count }));
    intelligence = { ...ai, aggregates, recurringRooms };
    recordAgentEvent(hostelId, 1, 'Intelligence', 'administrativeSummary', `${ai.provider}: ${ai.summary.slice(0, 140)}`);
    steps.push(`Administrative intelligence analyzed ${records.length} non-confidential records via ${ai.provider} and highlighted recurring rooms/departments.`);
  }

  const items = ids.map((id) => one('SELECT id,title,category,department,priority,status,provider,confidential,incident_id,technician_id,reopens FROM complaints WHERE id=?', id));
  return { ids, items, pass: passSummary, intelligence, steps };
}

export function safeDemoReset(warden: any) {
  if (warden.role !== 'warden' || process.env.DEMO_MODE !== 'true' || !warden.demo) {
    throw Error('Forbidden');
  }
  const hostelId = warden.hostel_id;
  return db.transaction(() => {
    const demoComplaintIds = all('SELECT id FROM complaints WHERE hostel_id=? AND demo=1', hostelId).map((r) => r.id);
    const demoPassIds = all('SELECT id FROM passes WHERE hostel_id=? AND demo=1', hostelId).map((r) => r.id);
    const demoUserIds = all('SELECT id FROM users WHERE hostel_id=? AND demo=1', hostelId).map((r) => r.id);

    if (demoComplaintIds.length) {
      const ph = demoComplaintIds.map(() => '?').join(',');
      db.prepare(`DELETE FROM feedback WHERE complaint_id IN (${ph})`).run(...demoComplaintIds);
      db.prepare(`DELETE FROM private_messages WHERE complaint_id IN (${ph})`).run(...demoComplaintIds);
      db.prepare(`DELETE FROM history WHERE complaint_id IN (${ph})`).run(...demoComplaintIds);
      db.prepare(`DELETE FROM assignments WHERE complaint_id IN (${ph})`).run(...demoComplaintIds);
      db.prepare(`DELETE FROM scheduled_actions WHERE complaint_id IN (${ph})`).run(...demoComplaintIds);
      db.prepare(`DELETE FROM evidence WHERE complaint_id IN (${ph})`).run(...demoComplaintIds);
    }
    if (demoPassIds.length) {
      const ph = demoPassIds.map(() => '?').join(',');
      db.prepare(`DELETE FROM pass_history WHERE pass_id IN (${ph})`).run(...demoPassIds);
      db.prepare(`DELETE FROM evidence WHERE pass_id IN (${ph})`).run(...demoPassIds);
    }
    if (demoUserIds.length) {
      const ph = demoUserIds.map(() => '?').join(',');
      db.prepare(`DELETE FROM notifications WHERE user_id IN (${ph})`).run(...demoUserIds);
    }
    db.prepare('DELETE FROM agent_events WHERE hostel_id=? AND demo=1').run(hostelId);
    db.prepare('DELETE FROM passes WHERE hostel_id=? AND demo=1').run(hostelId);
    db.prepare('DELETE FROM complaints WHERE hostel_id=? AND demo=1').run(hostelId);
    db.prepare('DELETE FROM incidents WHERE id NOT IN (SELECT DISTINCT incident_id FROM complaints WHERE incident_id IS NOT NULL)').run();
    db.prepare("UPDATE users SET available=1 WHERE hostel_id=? AND demo=1 AND role='technician'").run(hostelId);

    const students = all("SELECT id FROM users WHERE hostel_id=? AND demo=1 AND role='student' ORDER BY id LIMIT 30", hostelId);
    if (students.length) {
      const insertHistorical = db.prepare(
        'INSERT INTO complaints(student_id,title,description,category,priority,status,room,block,floor,created,updated,provider,department,hostel_id,demo) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,1)'
      );
      for (let i = 0; i < 60; i++) {
        const cat = ['Electrical', 'Plumbing', 'Internet'][i % 3];
        const dept = cat === 'Internet' ? 'IT' : cat;
        insertHistorical.run(
          students[i % students.length].id,
          ['Fan needs repair', 'Water supply interruption', 'Wi-Fi connection unstable'][i % 3],
          'Fictional demonstration maintenance record',
          cat,
          'P3',
          'RESOLVED',
          String(101 + (i % 10)),
          ['A', 'B', 'C'][i % 3],
          1,
          Date.now() - (i + 1) * 3600000,
          Date.now() - i * 3600000,
          'DEMO DATA',
          dept,
          hostelId
        );
      }
    }
    db.prepare('INSERT INTO audit_logs(user_id,action,created) VALUES(?,?,?)').run(warden.id, 'Safe demo reset executed', Date.now());
    return { ok: true, restoredBaseline: 60 };
  })();
}

export function advanceMonitoringClock(warden: any, advanceMs = 65000) {
  if (warden.role !== 'warden') throw Error('Forbidden');
  const now = Date.now() + Math.max(0, Math.min(advanceMs, 3600000));
  tick(now);
  passTick(now);
  return { ok: true, simulatedNow: now };
}
