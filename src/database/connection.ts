import Database from 'better-sqlite3';
import {mkdirSync} from 'node:fs';
import {randomBytes,scryptSync} from 'node:crypto';
mkdirSync('data',{recursive:true});
export const db=new Database(process.env.DB_PATH||'data/hostelmind.db');
db.pragma('journal_mode = WAL');db.pragma('foreign_keys = ON');db.pragma('busy_timeout = 10000');
const rawTransaction=db.transaction.bind(db);
(db as any).transaction=<F extends (...args:any[])=>any>(fn:F)=>{const runner=rawTransaction(fn);const run=(...args:any[]):ReturnType<F>=>{for(let i=0;;i++){try{return (runner.immediate as any)(...args);}catch(e:any){if(e?.code==='SQLITE_BUSY'&&i<8)continue;throw e;}}};(run as any).immediate=run;return run;};
db.exec(`CREATE TABLE IF NOT EXISTS users(id INTEGER PRIMARY KEY,email TEXT UNIQUE,password TEXT,role TEXT,name TEXT,skill TEXT,available INTEGER DEFAULT 1,room TEXT DEFAULT '201',block TEXT DEFAULT 'A');
CREATE TABLE IF NOT EXISTS sessions(token TEXT PRIMARY KEY,user_id INTEGER REFERENCES users(id),expires INTEGER);
CREATE TABLE IF NOT EXISTS complaints(id INTEGER PRIMARY KEY,student_id INTEGER REFERENCES users(id),title TEXT,description TEXT,category TEXT,priority TEXT,status TEXT,room TEXT,block TEXT,floor INTEGER,confidential INTEGER DEFAULT 0,technician_id INTEGER REFERENCES users(id),incident_id INTEGER,created INTEGER,updated INTEGER,notes TEXT DEFAULT '',reopens INTEGER DEFAULT 0,provider TEXT);
CREATE TABLE IF NOT EXISTS history(id INTEGER PRIMARY KEY,complaint_id INTEGER REFERENCES complaints(id),agent TEXT,tool TEXT,summary TEXT,created INTEGER);
CREATE TABLE IF NOT EXISTS incidents(id INTEGER PRIMARY KEY,title TEXT,created INTEGER);
CREATE TABLE IF NOT EXISTS assignments(id INTEGER PRIMARY KEY,complaint_id INTEGER REFERENCES complaints(id),technician_id INTEGER REFERENCES users(id),status TEXT,created INTEGER);
CREATE TABLE IF NOT EXISTS scheduled_actions(id INTEGER PRIMARY KEY,complaint_id INTEGER REFERENCES complaints(id),kind TEXT,due INTEGER,status TEXT DEFAULT 'pending',UNIQUE(complaint_id,kind));
CREATE TABLE IF NOT EXISTS notifications(id INTEGER PRIMARY KEY,user_id INTEGER REFERENCES users(id),complaint_id INTEGER REFERENCES complaints(id),message TEXT,created INTEGER);
CREATE TABLE IF NOT EXISTS feedback(id INTEGER PRIMARY KEY,complaint_id INTEGER REFERENCES complaints(id),rating INTEGER,result TEXT,reason TEXT,created INTEGER);
CREATE TABLE IF NOT EXISTS worker_lock(id INTEGER PRIMARY KEY,owner TEXT,expires INTEGER);
CREATE TABLE IF NOT EXISTS audit_logs(id INTEGER PRIMARY KEY,user_id INTEGER,action TEXT,created INTEGER);`);
export function seed(){if(db.prepare('SELECT id FROM users LIMIT 1').get())return;db.transaction(()=>{const salt=randomBytes(16).toString('hex');const hash=salt+':'+scryptSync('HostelDemo!2026',salt,64).toString('hex');const add=db.prepare('INSERT INTO users(email,password,role,name,skill,room) VALUES(?,?,?,?,?,?)');for(let i=0;i<30;i++)add.run(i?'student'+i+'@hostelmind.demo':'student@hostelmind.demo',hash,'student',i?'Student '+i:'Aarav Sharma','',String(201+i%10));['Electrical','Plumbing','Internet','Furniture','Housekeeping','Mess','Plumbing','Electrical'].forEach((s,i)=>add.run(i?'technician'+i+'@hostelmind.demo':'technician@hostelmind.demo',hash,'technician',['Ravi Kumar','Sana Ali','Kiran Rao','Dev Patel','Maya Singh','Arun Das','Priya Rao','Rohan Shah'][i],s,''));for(let i=0;i<2;i++)add.run(i?'warden1@hostelmind.demo':'warden@hostelmind.demo',hash,'warden',i?'Deputy Warden':'Dr. Meera Nair','','');for(let i=0;i<60;i++)db.prepare('INSERT INTO complaints(student_id,title,description,category,priority,status,room,block,floor,created,updated,provider) VALUES(?,?,?,?,?,?,?,?,?,?,?,?)').run(1+i%30,['Fan needs repair','Water supply interruption','Wi-Fi connection unstable'][i%3],'Fictional demonstration maintenance record',['Electrical','Plumbing','Internet'][i%3],'P3','RESOLVED',String(101+i%10),['A','B','C'][i%3],1,Date.now()-(i+1)*3600000,Date.now()-i*3600000,'DEMO DATA');})();}seed();
export const all=(sql:string,...args:any[])=>db.prepare(sql).all(...args) as any[];
export const one=(sql:string,...args:any[])=>db.prepare(sql).get(...args) as any;

// Additive, repeatable migrations; existing records are preserved.
function column(table:string,name:string,definition:string){if(!(db.prepare(`PRAGMA table_info(${table})`).all() as any[]).some(c=>c.name===name))db.exec(`ALTER TABLE ${table} ADD COLUMN ${name} ${definition}`);}
db.transaction(()=>{
column('users','department',"TEXT DEFAULT ''");column('users','hostel_id',"TEXT DEFAULT 'campus-1'");column('users','registration',"TEXT DEFAULT ''");column('users','demo','INTEGER DEFAULT 0');
column('complaints','department',"TEXT DEFAULT ''");column('complaints','subcategory',"TEXT DEFAULT ''");column('complaints','hostel_id',"TEXT DEFAULT 'campus-1'");column('complaints','demo','INTEGER DEFAULT 0');column('complaints','deadline','INTEGER');
column('notifications','read_at','INTEGER');column('notifications','pass_id','INTEGER');
db.exec(`CREATE TABLE IF NOT EXISTS private_messages(id INTEGER PRIMARY KEY,complaint_id INTEGER NOT NULL REFERENCES complaints(id),sender_id INTEGER NOT NULL REFERENCES users(id),body TEXT NOT NULL,kind TEXT DEFAULT 'message',created INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS passes(id INTEGER PRIMARY KEY,student_id INTEGER NOT NULL REFERENCES users(id),hostel_id TEXT NOT NULL,demo INTEGER NOT NULL,kind TEXT NOT NULL,purpose TEXT NOT NULL,destination TEXT NOT NULL,reason TEXT NOT NULL,contact TEXT NOT NULL,emergency_contact TEXT NOT NULL,leaving INTEGER NOT NULL,return_at INTEGER NOT NULL,status TEXT NOT NULL DEFAULT 'PENDING',decision_reason TEXT,approved_by INTEGER REFERENCES users(id),approved_at INTEGER,token TEXT UNIQUE,created INTEGER NOT NULL,reminded INTEGER DEFAULT 0);
CREATE TABLE IF NOT EXISTS pass_history(id INTEGER PRIMARY KEY,pass_id INTEGER NOT NULL REFERENCES passes(id),actor_id INTEGER REFERENCES users(id),action TEXT NOT NULL,created INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS settings(hostel_id TEXT PRIMARY KEY,gate_types TEXT NOT NULL,ack_seconds INTEGER DEFAULT 900,resolution_seconds INTEGER DEFAULT 86400);
CREATE TABLE IF NOT EXISTS evidence(id INTEGER PRIMARY KEY,complaint_id INTEGER REFERENCES complaints(id),pass_id INTEGER REFERENCES passes(id),owner_id INTEGER REFERENCES users(id),name TEXT NOT NULL,mime TEXT NOT NULL,content BLOB NOT NULL,created INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS agent_events(id INTEGER PRIMARY KEY,hostel_id TEXT NOT NULL,demo INTEGER NOT NULL,agent TEXT NOT NULL,tool TEXT NOT NULL,summary TEXT NOT NULL,ref_id INTEGER,created INTEGER NOT NULL);
CREATE INDEX IF NOT EXISTS complaint_scope ON complaints(hostel_id,demo,department,confidential);
CREATE INDEX IF NOT EXISTS action_due ON scheduled_actions(status,due);
CREATE INDEX IF NOT EXISTS notification_owner ON notifications(user_id,read_at);
CREATE INDEX IF NOT EXISTS agent_events_scope ON agent_events(hostel_id,demo,id);`);
db.prepare("INSERT OR IGNORE INTO settings(hostel_id,gate_types) VALUES('campus-1',?)").run(JSON.stringify(['Short-duration campus exit','Authorized material movement','Other permitted purpose']));
db.exec("UPDATE users SET demo=1,registration='DEMO-'||printf('%04d',id) WHERE email LIKE '%@hostelmind.demo'; UPDATE complaints SET demo=1 WHERE student_id IN(SELECT id FROM users WHERE demo=1); UPDATE complaints SET department=CASE category WHEN 'Internet' THEN 'IT' WHEN 'Furniture' THEN 'Infrastructure' ELSE category END WHERE department='';");
const departments=['Laundry','Mess','Housekeeping','Plumbing','Electrical','IT','Infrastructure','Sanitation'];
for(const department of departments){const salt=randomBytes(16).toString('hex');const password=salt+':'+scryptSync('HostelDemo!2026',salt,64).toString('hex');db.prepare("INSERT OR IGNORE INTO users(email,password,role,name,department,demo) VALUES(?,?,'department',?,?,1)").run(department.toLowerCase()+'@hostelmind.demo',password,department+' Admin',department);if(!db.prepare("SELECT id FROM users WHERE role='technician' AND skill=?").get(department==='IT'?'Internet':department))db.prepare("INSERT OR IGNORE INTO users(email,password,role,name,skill,department,demo) VALUES(?,?,'technician',?,?,?,1)").run(department.toLowerCase()+'.staff@hostelmind.demo',password,department+' Specialist',department==='IT'?'Internet':department,department);}
const salt=randomBytes(16).toString('hex');db.prepare("INSERT OR IGNORE INTO users(email,password,role,name,demo) VALUES(?,?,'gate','Gate Officer',1)").run('gate@hostelmind.demo',salt+':'+scryptSync('HostelDemo!2026',salt,64).toString('hex'));
db.exec("UPDATE users SET department=CASE skill WHEN 'Internet' THEN 'IT' WHEN 'Furniture' THEN 'Infrastructure' ELSE skill END WHERE role='technician' AND department=''");
})();
