'use strict';
// Attacks a fresh copy of the server with DEMO_MODE off. Run: node test.js
const { spawn } = require('node:child_process');
const crypto = require('node:crypto');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const assert = require('node:assert');
const { DatabaseSync } = require('node:sqlite');

const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'crm-'));
const BASE = 'http://127.0.0.1:3999';
const server = spawn(process.execPath, [path.join(__dirname, 'server.js')], { env: { ...process.env, PORT: '3999', DATA_DIR: dir, DEMO_MODE: '0', DATA_KEY: 'test-key', DEMO_PASSWORD: 'demo-pass-2026', WA_API: 'http://127.0.0.1:3997', WA_TOKEN: 't', WA_PHONE_ID: '111', WA_APP_SECRET: 's', WA_VERIFY_TOKEN: 'v', SHOW_OTP: '1', POW_BITS: '8', TRUST_PROXY: '1', VIEW_LIMIT: '5', IDLE_MS: '3000' }, stdio: ['ignore', 'pipe', 'inherit'] });

const keys = crypto.generateKeyPairSync('ec', { namedCurve: 'P-256' });
let id, cookie = '';
async function call(method, url, data, { sign = true, headers = {} } = {}) {
  const body = data ? JSON.stringify(data) : '';
  const h = { cookie, ...headers };
  if (sign) {
    const ts = String(Date.now()), nonce = crypto.randomUUID();
    const msg = [method, url, ts, nonce, crypto.createHash('sha256').update(body).digest('hex')].join('\n');
    Object.assign(h, { 'x-device': id, 'x-ts': ts, 'x-nonce': nonce, 'x-sig': crypto.sign('sha256', Buffer.from(msg), { key: keys.privateKey, dsaEncoding: 'ieee-p1363' }).toString('base64') });
  }
  const r = await fetch(BASE + url, { method, headers: h, body: body || undefined });
  if (r.headers.get('set-cookie')) cookie = r.headers.get('set-cookie').split(';')[0];
  return { status: r.status, text: await r.text(), sent: h };
}
async function work() {
  const { c, bits } = JSON.parse((await call('GET', '/api/challenge', null, { sign: false })).text);
  for (let n = 0; ; n++) if (crypto.createHash('sha256').update(`${c}.${n}`).digest().readUInt32BE(0) >>> (32 - bits) === 0) return { c, n };
}
const getCode = async phone => JSON.parse((await call('POST', '/api/otp', { phone, ...await work() }, { sign: false })).text).demoCode;
// The authenticator app's side of the second sign-in step.
function totp(base32, step = Math.floor(Date.now() / 30000)) {
  const bits = [...base32].map(c => 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567'.indexOf(c).toString(2).padStart(5, '0')).join('');
  const msg = Buffer.alloc(8); msg.writeBigUInt64BE(BigInt(step));
  const h = crypto.createHmac('sha1', Buffer.from(bits.match(/.{8}/g).map(b => parseInt(b, 2)))).update(msg).digest();
  return String((h.readUInt32BE(h[19] & 15) & 0x7fffffff) % 1000000).padStart(6, '0');
}
const enquire = async data => call('POST', '/api/enquiry', { consent: 'on', ...data, otp: await getCode(data.phone) }, { sign: false });
const ok = (name, cond) => { assert.ok(cond, name); console.log('PASS', name); };

(async () => {
  await new Promise(r => server.stdout.once('data', r));
  const login = { username: 'amit', password: 'demo-pass-2026' };
  const reg = await call('POST', '/api/device', { jwk: keys.publicKey.export({ format: 'jwk' }) }, { sign: false });
  id = JSON.parse(reg.text).id;
  ok('unapproved device cannot sign in', (await call('POST', '/api/login', login)).status === 403);
  ok('device cannot approve itself', (await call('POST', '/api/device/demo-approve', { id }, { sign: false })).status === 403);
  const db = new DatabaseSync(path.join(dir, 'educrm.db'));
  db.prepare('UPDATE devices SET approved=1 WHERE id=?').run(id);
  ok('outside office network is blocked', (await call('POST', '/api/login', login, { headers: { 'x-forwarded-for': '203.0.113.9' } })).status === 403);
  const light = async headers => JSON.parse((await call('POST', '/api/status', { jwk: keys.publicKey.export({ format: 'jwk' }) }, { sign: false, headers })).text);
  const inside = await light(), outside = await light({ 'x-forwarded-for': '203.0.113.9' });
  ok('status light reports each check and nothing else', inside.office && inside.device && !outside.office && Object.keys(outside).join() === 'office,device');
  const first = await call('POST', '/api/login', login), { setup, needCode } = JSON.parse(first.text);
  ok('a password alone does not sign in', needCode && !!setup && !cookie);
  const wrong = totp(setup) === '000000' ? '111111' : '000000';
  ok('a wrong code is turned away', (await call('POST', '/api/login', { ...login, code: wrong })).status === 401);
  const signCode = totp(setup);
  ok('approved office device signs in', (await call('POST', '/api/login', { ...login, code: signCode })).status === 200);
  ok('the setup key is not shown again', !JSON.parse((await call('POST', '/api/login', login)).text).setup);
  ok('a used code cannot be used again', (await call('POST', '/api/login', { ...login, code: signCode })).status === 401);
  ok('stolen cookie without device key fails', (await call('GET', '/api/students', null, { sign: false })).status === 403);
  const list = await call('GET', '/api/students');
  ok('no full mobile number in the list', list.status === 200 && !/[6-9]\d{9}/.test(list.text));
  const replay = await fetch(BASE + '/api/students', { headers: list.sent });
  ok('replayed request is refused', replay.status === 403);
  const sid = JSON.parse(list.text).students[0].id;
  const other = db.prepare('SELECT id FROM students WHERE owner != (SELECT id FROM users WHERE username=?)').get('amit').id;
  ok("cannot open another counsellor's student", (await call('GET', `/api/students/${other}`)).status === 403);
  const rows = action => db.prepare('SELECT COUNT(*) n FROM audit WHERE action=?').get(action).n;
  ok('that attempt is logged', rows('blocked: not your student') === 1);
  await call('GET', '/api/students', null, { headers: { 'x-poll': '1' } });
  const listed = rows('viewed list');
  await call('GET', '/api/students', null, { headers: { 'x-poll': '1' } });
  ok('an unchanged auto-refresh adds no log row', rows('viewed list') === listed);
  const waitingSince = JSON.parse((await call('GET', '/api/students?tab=reply')).text).students.filter(x => !x.action.due).map(x => x.action.since);
  ok('queue puts the longest waiting first', waitingSince.length > 0 && waitingSince.every((t, i) => !i || waitingSince[i - 1] <= t));
  ok('export is blocked', (await call('GET', '/api/export')).status === 403);
  for (const text of ['call me on 98123 45670', 'nine eight one two three four five six seven zero', 'mail me at amit@gmail.com', 'join wa.me/919812345670'])
    ok('guard blocks: ' + text, (await call('POST', `/api/students/${sid}/send`, { channel: 'sms', text })).status === 422);
  for (const text of ['९८१२३४५६७०', '98I23 45670', 'nau aath ek do teen chaar paanch chhe saat shunya'])
    ok('guard blocks disguise: ' + text, (await call('POST', `/api/students/${sid}/send`, { channel: 'sms', text })).status === 422);
  ok('normal message is allowed', (await call('POST', `/api/students/${sid}/send`, { channel: 'sms', text: 'Fees are 45,000 per year. Last date is 30 June 2027.' })).status === 200);
  await call('POST', `/api/students/${sid}/send`, { channel: 'sms', text: 'first part 98123' });
  ok('guard blocks a number sent in pieces', (await call('POST', `/api/students/${sid}/send`, { channel: 'sms', text: 'then 45670' })).status === 422);
  const probe = db.prepare('SELECT id FROM students WHERE owner=(SELECT id FROM users WHERE username=?) AND id!=?').get('amit', sid).id;
  for (const text of ['Fees are 45,000 per year. Last date is 30/06/2027.', 'Hostel is 8500 per month.', 'B.Tech is 4 years with 120 seats.', 'Round 2 starts in room 204.', 'Score above 75 in 12th is needed.'])
    ok('guard allows: ' + text, (await call('POST', `/api/students/${probe}/send`, { channel: 'sms', text })).status === 200);
  for (const text of ['amit at the rate gmail', 'amit @ g mail . com', 'amit gma1l', 'what is your email id'])
    ok('mail ID is stopped: ' + text, (await call('POST', `/api/students/${probe}/send`, { channel: 'sms', text })).status === 422);
  ok('ordinary talk about email is allowed', (await call('POST', `/api/students/${probe}/send`, { channel: 'sms', text: 'We have emailed the brochure. We offer B.Com too.' })).status === 200);
  ok('enquiry without consent is refused', (await call('POST', '/api/enquiry', { name: 'No Consent', phone: '9876500000' }, { sign: false })).status === 400);
  ok('badly formed name or email is refused', (await enquire({ name: '12345', phone: '9876500001' })).status === 400 && (await enquire({ name: 'Bad Email', phone: '9876500002', email: 'a@b' })).status === 400);
  const who = { consent: 'on', name: 'Test Student', phone: '9876543210', message: 'My dad is on 98123 45670' };
  ok('enquiry without a code is refused', (await call('POST', '/api/enquiry', who, { sign: false })).status === 400);
  const code = await getCode(who.phone);
  ok('a wrong code is refused', (await call('POST', '/api/enquiry', { ...who, otp: code === '000000' ? '000001' : '000000' }, { sign: false })).status === 400);
  const form = await call('POST', '/api/enquiry', { ...who, otp: code }, { sign: false });
  ok('a code works only once', (await call('POST', '/api/enquiry', { ...who, otp: code }, { sign: false })).status === 400);
  const chat = await call('GET', '/api/chat?t=' + JSON.parse(form.text).chat, null, { sign: false });
  ok('incoming number is hidden', !chat.text.includes('45670') && chat.text.includes('98XXXXXX70'));
  const raw = JSON.stringify(db.prepare('SELECT * FROM contacts').all());
  ok('database holds no plain numbers', !raw.includes('9876543210') && !raw.includes('9812345670'));
  const newId = JSON.parse(form.text).chat.split('.')[0];
  ok('consent is saved', !!db.prepare('SELECT consent_at FROM students WHERE id=?').get(newId).consent_at);
  await enquire({ name: 'Test Student', phone: '9876543210', message: 'Is hostel open? call 98111 22233' });
  const repeat = db.prepare("SELECT body FROM events WHERE student_id=? AND direction='repeat'").get(newId);
  ok('repeat enquiry keeps the question, number hidden', repeat && repeat.body.toLowerCase().includes('is hostel open') && !repeat.body.includes('22233'));
  ok('repeat enquiry stays out of the student chat', !(await call('GET', '/api/chat?t=' + JSON.parse(form.text).chat, null, { sign: false })).text.toLowerCase().includes('is hostel open'));
  const chatT = JSON.parse(form.text).chat;
  const offer = await call('POST', `/api/students/${newId}/live`, { kind: 'video', offer: 'v=0 offer' });
  const ring = JSON.parse((await call('GET', '/api/call?t=' + chatT, null, { sign: false })).text);
  ok('student is offered the call', offer.status === 200 && ring.offer === 'v=0 offer');
  const sha = s => crypto.createHash('sha256').update(s).digest();
  const past = Date.now() - 1000, stale = crypto.createHmac('sha256', sha('test-key')).update(`chat.${newId}.${past}.0`).digest('hex').slice(0, 32);
  ok('an expired chat link is refused', (await call('GET', `/api/chat?t=${newId}.${past}.${stale}`, null, { sign: false })).status === 403);
  ok('a code is not sent without the browser check', (await call('POST', '/api/otp', { phone: '9876500099' }, { sign: false })).status === 403);
  const once = await work();
  await call('POST', '/api/otp', { phone: '9876500098', ...once }, { sign: false });
  ok('a browser check works only once', (await call('POST', '/api/otp', { phone: '9876500097', ...once }, { sign: false })).status === 403);
  ok('a call needs the student chat link', (await call('GET', `/api/call?t=${newId}.wrong`, null, { sign: false })).status === 403);
  await call('POST', '/api/call', { t: chatT, id: ring.id, answer: 'v=0 answer' }, { sign: false });
  ok('counsellor receives the answer', (await call('GET', `/api/students/${newId}/live`)).text.includes('v=0 answer'));
  ok("cannot call another counsellor's student", (await call('POST', `/api/students/${other}/live`, { offer: 'v=0 x' })).status === 403);
  ok('simulated phone is off outside demo mode', (await call('GET', '/api/phone?t=' + chatT, null, { sign: false })).status === 404 && (await fetch(BASE + '/phone')).status === 404);
  await enquire({ name: 'Multi Pick', phone: '9123456780', course: ['MBA', 'MCA', 'Fake'], university: ['UPES', 'VIT'], language: 'Hindi' });
  const multi = db.prepare("SELECT course, university, language FROM students WHERE name='Multi Pick'").get();
  ok('several choices are saved, unknown ones dropped', multi.course === 'MBA; MCA' && multi.university === 'UPES; VIT' && multi.language === 'Hindi');
  const note = await call('POST', `/api/students/${sid}/outcome`, { outcome: 'connected', note: 'his number is 98123 45670' });
  ok('guard blocks numbers in call notes', note.status === 422);
  const mine = cookie;
  const mark = async (contact, relation) => (await call('POST', `/api/students/${sid}/relation`, { contact, relation })).status;
  const primary = db.prepare("SELECT id FROM contacts WHERE student_id=? AND label='Primary'").get(sid).id;
  ok("the student's own number cannot be relabelled", await mark(primary, 'Mother') === 400);
  const link = (n, until = Date.now() + 864e5) => `${n}.${until}.${crypto.createHmac('sha256', crypto.createHash('sha256').update('test-key').digest()).update(`chat.${n}.${until}.0`).digest('hex').slice(0, 32)}`;
  const theirs = link(sid);
  ok('a current chat link opens', (await call('GET', '/api/chat?t=' + theirs, null, { sign: false })).status === 200);
  await call('POST', '/api/chat', { t: theirs, text: "my mother's number is 9812300077" }, { sign: false });
  const shared = db.prepare("SELECT id FROM contacts WHERE student_id=? AND label!='Primary' ORDER BY id DESC").get(sid).id;
  ok("a shared number can be saved as a parent's", await mark(shared, 'Mother') === 200);
  const detail = await call('GET', `/api/students/${sid}`);
  ok("the parent's number stays masked", detail.text.includes('"label":"Mother"') && !detail.text.includes('9812300077'));
  await call('POST', `/api/students/${sid}/closechat`, {});
  ok('a counsellor can cancel a chat link', (await call('GET', '/api/chat?t=' + theirs, null, { sign: false })).status === 403);
  const leadLogin = { username: 'lead', password: login.password };
  await call('POST', '/api/login', { ...leadLogin, code: totp(JSON.parse((await call('POST', '/api/login', leadLogin)).text).setup) });
  const alerts = JSON.parse((await call('GET', '/api/alerts')).text).alerts;
  ok('alerts hide digits, number words and emails', alerts.length > 0 && alerts.every(a => !/\p{N}|amit@|nine|eight/iu.test(a.text)));
  ok('viewing alerts is logged', rows('viewed alerts') === 1);
  cookie = mine;
  await call('POST', '/api/chat', { t: chatT, text: 'Please call 9988776655' }, { sign: false });
  ok('a number after a word ending in l is saved', !!db.prepare("SELECT 1 FROM contacts WHERE student_id=? AND masked='99XXXXXX55'").get(newId));
  // A stand-in for Meta, so no real message is ever sent by the tests.
  const sent = [];
  let refuse = false;
  const meta = require('node:http').createServer((q, r) => { let b = ''; q.on('data', d => { b += d; }); q.on('end', () => { sent.push({ url: q.url, auth: q.headers.authorization, body: JSON.parse(b) }); r.writeHead(refuse ? 400 : 200); r.end(JSON.stringify(refuse ? { error: { message: 'Re-engagement message' } } : { messages: [{ id: 'x' }] })); }); });
  await new Promise(r => meta.listen(3997, '127.0.0.1', r));
  const wa = await call('POST', `/api/students/${newId}/send`, { channel: 'whatsapp', text: 'Hello from admissions' });
  ok('WhatsApp reply reaches Meta for the right number', wa.status === 200 && sent[0].url === '/111/messages' && sent[0].auth === 'Bearer t' && sent[0].body.to === '919876543210');
  ok('the full number is not returned to the counsellor', !wa.text.includes('9876543210'));
  refuse = true;
  const count = () => db.prepare('SELECT COUNT(*) n FROM events WHERE student_id=?').get(newId).n;
  const n = count();
  ok('a refused WhatsApp message is not recorded as sent', (await call('POST', `/api/students/${newId}/send`, { channel: 'whatsapp', text: 'Hello again' })).status === 502 && count() === n);
  meta.close();
  const hookUrl = BASE + '/api/whatsapp?hub.mode=subscribe&hub.challenge=123&hub.verify_token=';
  ok('Meta can verify the webhook', (await (await fetch(hookUrl + 'v')).text()) === '123' && (await fetch(hookUrl + 'no')).status === 403);
  const inbound = JSON.stringify({ entry: [{ changes: [{ value: { metadata: { phone_number_id: '111' }, messages: [{ id: 'wamid.1', from: '919876543210', type: 'text', text: { body: 'Reply from my phone' } }] } }] }] });
  const post = s => fetch(BASE + '/api/whatsapp', { method: 'POST', headers: { 'x-hub-signature-256': s, 'x-forwarded-for': '203.0.113.9' }, body: inbound });
  const good = 'sha256=' + crypto.createHmac('sha256', 's').update(inbound).digest('hex');
  ok('unsigned WhatsApp delivery is refused', (await post('sha256=bad')).status === 403);
  await post(good); await post(good);
  ok('WhatsApp reply lands on the timeline once', db.prepare("SELECT COUNT(*) n FROM events WHERE student_id=? AND channel='whatsapp' AND body='Reply from my phone'").get(newId).n === 1);
  const fresh = JSON.stringify({ entry: [{ changes: [{ value: { metadata: { phone_number_id: '111' }, contacts: [{ wa_id: '919765432109', profile: { name: 'Kiran Bose' } }], messages: [{ id: 'wamid.2', from: '919765432109', type: 'text', text: { body: 'I want to study MBA' } }] } }] }] });
  await fetch(BASE + '/api/whatsapp', { method: 'POST', headers: { 'x-hub-signature-256': 'sha256=' + crypto.createHmac('sha256', 's').update(fresh).digest('hex') }, body: fresh });
  const lead = db.prepare("SELECT id,owner,consent_at FROM students WHERE name='Kiran Bose' AND source='WhatsApp'").get();
  ok('an unknown WhatsApp sender becomes an allocated lead', lead && lead.owner && !lead.consent_at && db.prepare('SELECT COUNT(*) n FROM events WHERE student_id=?').get(lead.id).n === 1);
  for (const text of ['Fees Rs 98,123 and hostel Rs 45,670', '98% 12% 34% 56% 70%', 'see amitcounsel.com', 'amit@gmail com', 'ab#cd*ef~gh^ij'])
    ok('guard blocks: ' + text, (await call('POST', `/api/students/${probe}/send`, { channel: 'sms', text })).status === 422);
  await call('POST', '/api/chat', { t: chatT, text: 'also 9123456711' }, { sign: false });
  ok('a shared number cannot block a real applicant', !!JSON.parse((await enquire({ name: 'Real Person', phone: '9123456711' })).text).chat);
  await call('POST', '/api/kiosk', {});
  ok('walk-in mode hides student data', (await call('GET', '/api/students')).status === 423);
  ok('walk-in mode needs the password to leave', (await call('POST', '/api/kiosk/exit', { password: 'x' })).status === 403);
  ok('correct password leaves walk-in mode', (await call('POST', '/api/kiosk/exit', { password: login.password })).status === 200);
  await new Promise(done => { const s = require('node:net').connect(3999, '127.0.0.1', () => s.end('GET // HTTP/1.1\r\nHost: x\r\nConnection: close\r\n\r\n')); s.on('close', done); s.resume(); });
  ok('a malformed address does not crash the server', (await call('GET', '/api/me')).status === 200);
  const soon = new Date(Date.now() + 1000).toISOString();
  await call('POST', `/api/students/${sid}/outcome`, { outcome: 'call_back', followup: soon });
  await new Promise(r => setTimeout(r, 1500));
  const due = JSON.parse((await call('GET', '/api/students?tab=due')).text);
  ok('a due follow-up reaches the top of the queue', due.counts.due === 1 && due.students[0].id === sid);
  let last;
  for (let i = 0; i < 8; i++) last = await call('GET', `/api/students/${sid}`);
  ok('rapid profile copying is stopped', last.status === 429);
  let idle;
  for (let i = 0; i < 4; i++) { await new Promise(r => setTimeout(r, 1000)); idle = await call('GET', `/api/students/${sid}/pulse`); }
  ok('automatic refresh does not keep a session alive', idle.status === 401);
  await call('POST', '/api/chat/close', { t: chatT }, { sign: false });
  ok('a student can close their own chat link', (await call('GET', '/api/chat?t=' + chatT, null, { sign: false })).status === 403);
  assert.throws(() => db.exec('DELETE FROM audit'), /append-only/); console.log('PASS audit rows cannot be deleted');
  console.log('\nAll checks passed.');
})().catch(e => { console.error('FAIL', e.message); process.exitCode = 1; }).finally(() => server.kill());
