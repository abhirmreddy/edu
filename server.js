'use strict';
// EduCRM: zero-dependency admissions CRM. Every check happens here, never only in the browser.
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const { DatabaseSync } = require('node:sqlite');
// ---------- message guard ----------
const guard = (() => {
const exports = {};
// Message guard: finds phone numbers, emails, links and social handles, including common disguises.
const W = {};
['zero oh shunya sunya शून्य', 'one ek एक', 'two do दो', 'three teen तीन', 'four char chaar चार', 'five panch paanch पांच पाँच',
  'six chhe chhah che छह छः', 'seven saat सात', 'eight aath ath आठ', 'nine nau नौ'].forEach((list, n) => list.split(' ').forEach(w => { W[w] = String(n); }));
const TEENS = 'ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen'.split(' ');
const TENS = 'twenty thirty forty fifty sixty seventy eighty ninety'.split(' ');
const word = Object.keys(W).sort((a, b) => b.length - a.length).join('|');
const EDGE = '(?<![\\p{L}\\p{M}])', END = '(?![\\p{L}\\p{M}])';
const NUMBERISH = new RegExp(`(?:(?:\\d|${EDGE}(?:${word})${END})[\\s.\\-()_*,/|+:;'~#@=^&!<>{}\\[\\]"]{0,3}){8,}`, 'giu');
const LINK = /(?:https?:\/\/|www\.|wa\.me\/|t\.me\/)\S+|\b[\w-]+\.(?:com|in|me|ly|io)\/\S+|\b[a-z0-9-]{3,}\.(?:com|net|org|io|co\.in)\b/i;
const HANDLE = /(?:^|\s)@\w{3,}|\b(?:insta|instagram|telegram|snapchat|snap id|discord)\b/i;
const ROMAN = /(?:\b(?:i{1,3}|iv|vi{0,3}|ix|x)\b[\s,.\-]*){6,}/i;
const DATES = /\b\d{1,2}[\/.-]\d{1,2}[\/.-](?:19|20)\d\d\b|\b20[2-3]\d\s*(?:-|to)\s*20[2-3]\d\b|\b20[2-3]\d\b/g;
const MONEY = /(?:₹|\brs\.?|\binr|\b(?:fees?|scholarship)(?:\s+(?:is|are|of))?:?)\s*₹?\s*\d{1,2}(?:,?\d\d)?,?\d{3}\b|\b\d{1,3}(?:,\d\d)?,\d{3}(?=\s*(?:rupees|per\s+(?:year|annum|semester|month)))|\b\d{1,3}\s*%/gi;
const DAYS = /\b\d{1,2}(?:st|nd|rd|th)?\s+(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*/gi;
const TIMES = /\b\d{1,2}(?::\d\d)?\s*(?:am|pm)\b/gi;

// Any script's digit (Hindi, Bengali, Tamil and so on) becomes 0-9. Invisible characters are removed.
const plain = text => text.normalize('NFKC').replace(/[\p{Cf}\u20e3\ufe0f]/gu, '').replace(/\p{Nd}/gu, ch => {
  const cp = ch.codePointAt(0);
  let zero = cp;
  while (/\p{Nd}/u.test(String.fromCodePoint(zero - 1))) zero--;
  return String((cp - zero) % 10);
});
// Email addresses. A counsellor never needs to swap one: messages go out through the gateway, which holds the contacts.
// So the mail company, the "@" sign (also spoken or bracketed) and requests for a mail ID are all refused, not only full addresses.
const spread = w => [...w].join('[^a-z0-9]{0,2}'); // g-mail, g mail, G.M.A.I.L
const PROVIDER = `(?<![a-z])(?:${['gmail', 'gmal', 'gmial', 'gmaill', 'geemail', 'jimail', 'ymail', 'yahoo', 'hotmail', 'rediffmail', 'rediff', 'icloud', 'protonmail', 'zohomail', 'googlemail'].map(spread).join('|')}|google[^a-z0-9]{0,2}mail|जीमेल)(?![a-z])`;
const AT = String.raw`(?:@|[\(\[\{<]\s*at\s*[\)\]\}>]|at[\s._-]*(?:the|d|da)[\s._-]*rate(?!\s*(?:of\s*)?(?:\d|₹|rs|interest))(?:\s*of)?|ऐट\s*द\s*रेट)`;
const DOT = String.raw`(?:\bd[\s._-]?[o0][\s._-]?t[\s._-]*(?:c[\s._-]?[o0][\s._-]?m|in|org|net|edu|co)\b|[a-z0-9]{2,}(?:\.(?:com|org|net|edu|co|in)|\s*[.,]\s*com)\b)`;
const ASKING = String.raw`\b(?:e[\s-]*)?mail[\s-]*(?:id|i\.d|address)s?\b|\b(?:e[\s-]*)?mail\s+(?:me|us)\b|\b(?:my|your)\s+(?:(?:personal|own|private)\s+)?e[\s-]*mail\b|\bmy\s+(?:personal\s+|own\s+|private\s+)?mail\b`;
const OTHERS = String.raw`\b(?:at|on)\s+(?:outlook|proton|zoho)\b|\b(?:outlook|proton|zoho)\s*(?:\.|dot)\s*com`;
const EMAIL = new RegExp([PROVIDER, AT, DOT, ASKING, OTHERS].join('|'), 'i');
// Digits typed in place of letters (gma1l, yah00) are read back as letters.
const unleet = t => t.replace(/(?<=[a-z])[1!|](?=[a-z])/g, 'i').replace(/(?<=[a-z]{2})0|0(?=0?[a-z]{2})/g, 'o');
const mailish = text => { const t = plain(text).toLowerCase(); return EMAIL.test(t) || EMAIL.test(unleet(t)); };
// What to hide in a student's message before a counsellor sees it: the whole address, not only the give-away word.
const WHOLE = new RegExp(String.raw`[\w.+-]+\s*(?:${AT}|\s(?:at|on)\s)\s*(?:${PROVIDER}|[\w-]+)(?:\s*(?:\.|\(dot\)|\[dot\]|\bdot\b)\s*[a-z]{2,})+|[\w.+-]+\s*(?:${AT}|\s(?:at|on)\s)\s*(?:${PROVIDER})|[\w.+-]+\s*(?:@|\(at\)|\[at\])\s*[\w-]+|[\w.+-]*[\s._-]*(?:${PROVIDER})(?:\s*(?:\.|dot)\s*com)?`, 'gi');
const undisguise = text => plain(text)
  .replace(/([a-z])(?=[A-Z])/g, '$1 ').toLowerCase()
  .replace(new RegExp(`(?:${word}){3,}`, 'g'), run => run.match(new RegExp(word, 'g')).join(' '))
  .replace(new RegExp(`\\b(${TENS.join('|')})(?:[\\s-]*(one|two|three|four|five|six|seven|eight|nine))?\\b`, 'g'), (m, t, u) => `${TENS.indexOf(t) + 2}${u ? W[u] : '0'}`)
  .replace(new RegExp(`\\b(${TEENS.join('|')})\\b`, 'g'), t => String(10 + TEENS.indexOf(t)))
  .replace(new RegExp(`\\b(double|triple)\\s+(\\d|(?:${word})\\b)`, 'g'), (m, k, d) => (W[d] || d).repeat(k === 'double' ? 2 : 3))
  .replace(/(?<=\d[\s.-]?)o|o(?=[\s.-]?\d)/g, '0')
  .replace(/(?<=\d[\s.-]?)[il|](?!\p{L})|(?<!\p{L})[il|](?=[\s.-]?\d)/gu, '1');
const digits = s => s.toLowerCase().replace(new RegExp(word, 'gu'), w => W[w]).replace(/\D/g, '');
// Short numbers that the words around them explain: "120 seats", "room 204", "8500 per month".
const COUNTED = /(?<!\d)\d{1,4}(?:st|nd|rd|th)\b|(?<!\d)\d{1,4}(?=\s*(?:%|percent|years?\b|months?\b|semesters?\b|seats?\b|students?\b|marks?\b|credits?\b|hours?\b|days?\b|weeks?\b|rupees\b|per\b))/g;
const LABELLED = /\b(?:room|round|block|floor|hall|page|gate|batch|semester|year|class|score|above|below|hostel(?: fees?)?(?: is)?|rs\.?)\s*:?\s*\d{1,4}(?!\d)/g;
// Digits left over after dates, times, money and explained numbers. Used to catch a number sent in pieces.
const loose = text => undisguise(text).replace(MONEY, ' ').replace(DAYS, ' ').replace(DATES, ' ').replace(TIMES, ' ')
  .replace(COUNTED, ' ').replace(LABELLED, ' ').replace(/\D/g, '');

// Number words with a letter missing or changed ("nin", "on", "sevn").
const ENGLISH = 'zero one two three four five six seven eight nine'.split(' ');
const near = (a, b) => {
  if (a.length < 2 || Math.abs(a.length - b.length) > 1) return false;
  let i = 0;
  while (i < a.length && a[i] === b[i]) i++;
  return [[1, 1], [1, 0], [0, 1]].some(([x, y]) => a.slice(i + x) === b.slice(i + y));
};
// A run of single digits, number words and near-misses, joined by anything that is not a letter or digit.
const chained = text => {
  let run = 0, sure = 0;
  for (const tok of text.split(/[^\p{L}\p{M}\p{N}]+/u).filter(Boolean)) {
    const exact = /^\d{1,2}$/.test(tok) || Object.hasOwn(W, tok);
    if (exact || ENGLISH.some(w => near(tok, w))) { run++; sure += exact; if (run >= 8 && sure >= 5) return true; }
    else run = sure = 0;
  }
  return false;
};
// Not clearly a number, but not normal writing either. These are held and reported.
exports.unusual = text => {
  const t = plain(text).replace(/\p{Extended_Pictographic}/gu, ' ');
  if (/(?:[\p{L}\p{M}\p{N}]{1,6}[@#*^~|_=+<>{}\[\]\\$%&;:!?]{1,3}){4,}[\p{L}\p{N}]/u.test(t)) return 'unusual formatting with symbols between words';
  if (/[@#*^~|_=+<>{}\[\]\\$%&;:]{4,}/.test(t)) return 'an unusual run of symbols';
  return null;
};
// earlier: what the same counsellor already wrote to this student in the last 24 hours.
exports.check = (text, earlier = []) => {
  const t = undisguise(text), raw = plain(text);
  if ((t.replace(DATES, ' ; x ').match(NUMBERISH) || []).some(m => digits(m).length >= 8) || chained(t.replace(DATES, ' ; x '))) return 'a phone number';
  if (mailish(text) || (earlier[0] && !mailish(earlier[0]) && mailish(earlier[0] + ' ' + text))) return 'an email address';
  if (LINK.test(raw.replace(/\b[BM]\.Com\b/gi, 'degree'))) return 'a link'; // B.Com/BBA is a course, not a link
  if (HANDLE.test(raw)) return 'a social media handle';
  if (ROMAN.test(raw)) return 'a number written in Roman numerals';
  if (/[6-9]\d{9}/.test(t.replace(DATES, ' ').replace(DAYS, ' ').replace(TIMES, ' ').replace(/\D/g, ''))) return 'figures that spell out a phone number';
  const now = loose(text);
  // Refuse only when the pieces, in the order sent, start to look like a mobile number.
  if (now && /[6-9]\d{7}/.test([...earlier].reverse().map(loose).join('') + now)) return 'digits that complete a phone number sent in pieces';
  return null;
};
// For alerts shown to leads: what was tried stays readable, the digits and addresses do not.
const spelled = [...Object.keys(W), ...TEENS, ...TENS].sort((a, b) => b.length - a.length).join('|');
exports.mask = text => text.normalize('NFKC').replace(/[\p{Cf}\u20e3\ufe0f]/gu, '')
  .replace(WHOLE, '[email]')
  .replace(new RegExp(`(?:${spelled}){2,}|${EDGE}(?:${spelled})${END}`, 'giu'), '•')
  .replace(/\p{N}/gu, '•');
// For incoming messages: hide numbers and emails, and hand mobile numbers back for encrypted storage.
exports.extract = text => {
  const phones = [];
  let found = false;
  const cleaned = undisguise(text).replace(NUMBERISH, m => {
    const d = digits(m);
    if (d.length < 8 || new RegExp(DATES.source).test(m)) return m;
    found = true;
    const p = d.replace(/^(91|0)(?=\d{10}$)/, '');
    const tail = /\s$/.test(m) ? ' ' : '';
    if (/^[6-9]\d{9}$/.test(p)) { phones.push(p); return `[shared number ${p.slice(0, 2)}XXXXXX${p.slice(-2)}]` + tail; }
    return '[number hidden]' + tail;
  });
  // Keep the student's own wording unless there was something to hide.
  const redacted = (found ? cleaned : plain(text)).replace(WHOLE, '[email hidden]');
  return { redacted, phones };
};
return exports;
})();
const seed = require('./seed');
// ---------- WhatsApp Cloud API ----------
const whatsapp = (() => {
const module = {};
// WhatsApp Cloud API. Off unless WA_TOKEN, WA_PHONE_ID, WA_APP_SECRET and WA_VERIFY_TOKEN are all set.
const crypto = require('node:crypto');
const { WA_TOKEN, WA_PHONE_ID, WA_APP_SECRET, WA_VERIFY_TOKEN } = process.env;
const BASE = process.env.WA_API || `https://graph.facebook.com/${process.env.WA_VERSION || 'v24.0'}`;
const enabled = !!(WA_TOKEN && WA_PHONE_ID && WA_APP_SECRET && WA_VERIFY_TOKEN);
const same = (a, b) => a.length === b.length && crypto.timingSafeEqual(Buffer.from(a), Buffer.from(b));

async function send(phone, body) {
  let r, j;
  try {
    r = await fetch(`${BASE}/${WA_PHONE_ID}/messages`, { method: 'POST', signal: AbortSignal.timeout(10000),
      headers: { Authorization: `Bearer ${WA_TOKEN}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ messaging_product: 'whatsapp', to: '91' + phone, type: 'text', text: { body } }) });
    j = await r.json();
  } catch { throw new Error('Could not reach WhatsApp'); }
  // Never pass a full number from Meta's error text back to the browser.
  if (!r.ok) throw new Error(String(j.error?.message || 'Request refused').replace(/\d{8,}/g, '[number]').slice(0, 200));
}
// Meta's one-time check of the webhook address. Returns the challenge, or null to refuse.
const verify = q => enabled && q.get('hub.mode') === 'subscribe' && same(String(q.get('hub.verify_token')), WA_VERIFY_TOKEN) ? String(q.get('hub.challenge')) : null;
const signed = (raw, header) => enabled && same(String(header || ''), 'sha256=' + crypto.createHmac('sha256', WA_APP_SECRET).update(raw).digest('hex'));
// Incoming messages for our number. Delivery receipts carry no messages and are ignored.
const messages = body => [body.entry].flat().flatMap(e => e?.changes || []).map(c => c.value)
  .filter(v => v?.metadata?.phone_number_id === WA_PHONE_ID).flatMap(v => (v.messages || []).map(m => ({ ...m, name: v.contacts?.find(c => c.wa_id === m.from)?.profile?.name })))
  .map(m => ({ id: String(m.id), from: String(m.from), name: String(m.name || ''), text: m.type === 'text' ? String(m.text?.body || '') : `[${String(m.type).slice(0, 20)} message, open on the office WhatsApp]` }));
module.exports = { enabled, send, verify, signed, messages };
return module.exports;
})();
// ---------- logo ----------
const LOGO = `<svg width="840" height="660" viewBox="6 13 84 66" xmlns="http://www.w3.org/2000/svg"><g stroke="#e3a13a" stroke-width="3.4" stroke-linecap="round" transform="translate(0 1.6)"><path d="M69.65 37.50L75.71 34.00"/><path d="M60.50 28.35L64.00 22.29"/><path d="M48.00 25.00L48.00 18.00"/><path d="M35.50 28.35L32.00 22.29"/><path d="M26.35 37.50L20.29 34.00"/></g><path d="M29.75 49.9A18.25 18.25 0 0 1 66.25 49.9C59.5 50.75 53 53 48 57C43 53 36.5 50.75 29.75 49.9Z" fill="#e3a13a"/><g fill="none" stroke="#1c2140" stroke-width="3.4" stroke-linecap="round" stroke-linejoin="round"><path d="M48 57C38 49 22 48 10 51V68C22 65 38 66 48 74C58 66 74 65 86 68V51C74 48 58 49 48 57ZM48 57V74"/></g></svg>`;
// Programmes and universities as listed on tawgedu.in, December 2026. Also sent to the pages as /options.js.
const OPTIONS = {
  courses: ['MBA', 'MCA', 'M.Com', 'MA', 'BBA', 'BCA', 'B.Com', 'BA', 'Certificate courses'],
  universities: ['Aligarh Muslim University', 'Alliance University', 'Amity University, Rajasthan', 'Amity University, Uttar Pradesh', 'Amrita Vishwa Vidyapeetham', 'Andhra University', 'ARKA Jain University', 'Bharati Vidyapeeth', 'Chaudhary Charan Singh University', 'Chandigarh University', 'CHRIST University', 'Dayananda Sagar University', 'Dr. Bhimrao Ambedkar University', 'Galgotias University', 'GLA University', 'JAIN University', 'Jamia Hamdard', 'Jaypee Institute of Information Technology', 'Lovely Professional University', 'Mizoram University', 'NMIMS', 'Shoolini University', 'UPES', 'Uttaranchal University', 'VIT'],
};

const DEMO = process.env.DEMO_MODE === '1';
const PORT = process.env.PORT || 3000;
const DATA = process.env.DATA_DIR || path.join(__dirname, 'data');
const OFFICE = (process.env.OFFICE_IPS || '127.0.0.1,::1,::ffff:127.0.0.1').split(',').map(s => s.trim());
const TRUST_PROXY = process.env.TRUST_PROXY === '1';
// No SMS provider is connected, so the code can only be shown on screen: in demo mode, or for the tests.
const SHOW_OTP = DEMO || process.env.SHOW_OTP === '1';
// OFFICE_IPS marks a real deployment. Showing codes there would let anyone verify a stranger's number.
if (!DEMO && process.env.SHOW_OTP === '1' && process.env.OFFICE_IPS) throw new Error('SHOW_OTP is for tests only. Remove it on a live server.');
const VIEW_LIMIT = Number(process.env.VIEW_LIMIT || 20);
const IDLE_MS = Number(process.env.IDLE_MS || 30 * 60 * 1000);
const KEY_FILE = process.env.DATA_KEY_FILE;
if (!DEMO && !((process.env.DATA_KEY || KEY_FILE) && process.env.DEMO_PASSWORD)) {
  console.error('Set DATA_KEY_FILE (or DATA_KEY) and DEMO_PASSWORD, or run npm run demo.'); process.exit(1);
}
// A key kept beside the database or the code would be copied along with them.
const inside = (file, folder) => !path.relative(path.resolve(folder), path.resolve(file)).startsWith('..');
if (KEY_FILE && (inside(KEY_FILE, DATA) || inside(KEY_FILE, __dirname))) throw new Error('Keep DATA_KEY_FILE outside the app and data folders.');
process.umask(0o077); // new files are readable only by the account that runs the server
fs.mkdirSync(DATA, { recursive: true });
try { fs.chmodSync(DATA, 0o700); for (const f of fs.readdirSync(DATA)) fs.chmodSync(path.join(DATA, f), 0o600); } catch {}

// ---------- keys and encryption (key lives outside the database) ----------
function loadKey() {
  const secret = KEY_FILE ? fs.readFileSync(KEY_FILE, 'utf8').trim() : process.env.DATA_KEY;
  if (KEY_FILE && secret.length < 32) throw new Error('DATA_KEY_FILE needs at least 32 characters.');
  if (secret) return crypto.createHash('sha256').update(secret).digest();
  const f = path.join(DATA, 'key');
  if (!fs.existsSync(f)) fs.writeFileSync(f, crypto.randomBytes(32), { mode: 0o600 });
  return fs.readFileSync(f);
}
const KEY = loadKey();
const mac = s => crypto.createHmac('sha256', KEY).update(s).digest('hex');
function enc(s) {
  const iv = crypto.randomBytes(12), c = crypto.createCipheriv('aes-256-gcm', KEY, iv);
  const body = Buffer.concat([c.update(s, 'utf8'), c.final()]);
  return Buffer.concat([iv, c.getAuthTag(), body]).toString('base64');
}
function dec(s) {
  const b = Buffer.from(s, 'base64'), d = crypto.createDecipheriv('aes-256-gcm', KEY, b.subarray(0, 12));
  d.setAuthTag(b.subarray(12, 28));
  return Buffer.concat([d.update(b.subarray(28)), d.final()]).toString('utf8');
}
const maskPhone = p => p.slice(0, 2) + 'XXXXXX' + p.slice(-2);
const maskEmail = e => e ? e[0] + '•••@' + e.split('@')[1] : '';

// ---------- database ----------
const db = new DatabaseSync(path.join(DATA, 'educrm.db'));
db.exec(`
CREATE TABLE IF NOT EXISTS users(id INTEGER PRIMARY KEY, username TEXT UNIQUE, name TEXT, role TEXT, team TEXT, salt TEXT, pass TEXT);
CREATE TABLE IF NOT EXISTS students(id INTEGER PRIMARY KEY, name TEXT, email_enc TEXT, email_masked TEXT, course TEXT, source TEXT,
  stage TEXT DEFAULT 'New', best_time TEXT, owner INTEGER REFERENCES users(id), created TEXT, followup_at TEXT, consent_at TEXT, consent_via TEXT, university TEXT, language TEXT);
CREATE TABLE IF NOT EXISTS contacts(id INTEGER PRIMARY KEY, student_id INTEGER REFERENCES students(id), label TEXT, enc TEXT, masked TEXT, hash TEXT);
CREATE TABLE IF NOT EXISTS wa_seen(id TEXT PRIMARY KEY);
CREATE TABLE IF NOT EXISTS alerts(id INTEGER PRIMARY KEY, user_id INTEGER, student_id INTEGER, reason TEXT, body TEXT, at TEXT, reviewed_by INTEGER);
CREATE TABLE IF NOT EXISTS events(id INTEGER PRIMARY KEY, student_id INTEGER REFERENCES students(id), channel TEXT, direction TEXT, body TEXT, by_user INTEGER, simulated INTEGER, at TEXT);
CREATE TABLE IF NOT EXISTS devices(id TEXT PRIMARY KEY, jwk TEXT, label TEXT, approved INTEGER, created TEXT);
CREATE TABLE IF NOT EXISTS audit(id INTEGER PRIMARY KEY, at TEXT, user TEXT, action TEXT, detail TEXT, ip TEXT, hash TEXT);
CREATE TRIGGER IF NOT EXISTS audit_no_update BEFORE UPDATE ON audit BEGIN SELECT RAISE(ABORT,'audit is append-only'); END;
CREATE TRIGGER IF NOT EXISTS audit_no_delete BEFORE DELETE ON audit BEGIN SELECT RAISE(ABORT,'audit is append-only'); END;
`);
for (const col of ['users totp_enc TEXT', 'users totp_on INTEGER', 'users totp_last INTEGER', 'students chat_ver INTEGER']) { const [t, ...c] = col.split(' '); try { db.exec(`ALTER TABLE ${t} ADD COLUMN ${c.join(' ')}`); } catch {} }
for (const col of ['followup_at', 'consent_at', 'consent_via', 'university', 'language', 'preferred']) { try { db.exec(`ALTER TABLE students ADD COLUMN ${col} TEXT`); } catch {} } // databases made by an earlier version
db.exec(`CREATE INDEX IF NOT EXISTS events_student ON events(student_id, at);
CREATE INDEX IF NOT EXISTS contacts_student ON contacts(student_id);
CREATE INDEX IF NOT EXISTS contacts_hash ON contacts(hash);
CREATE INDEX IF NOT EXISTS students_owner ON students(owner);`);
const one = (q, ...a) => db.prepare(q).get(...a);
const all = (q, ...a) => db.prepare(q).all(...a);
const run = (q, ...a) => db.prepare(q).run(...a);

function audit(user, action, detail = '', ip = '') {
  const prev = one('SELECT hash FROM audit ORDER BY id DESC LIMIT 1')?.hash || 'start';
  const at = new Date().toISOString();
  run('INSERT INTO audit(at,user,action,detail,ip,hash) VALUES(?,?,?,?,?,?)',
    at, user, action, detail, ip, mac([prev, at, user, action, detail, ip].join('|')));
}
function verifyAudit() {
  let prev = 'start', count = 0;
  for (const r of all('SELECT * FROM audit ORDER BY id')) {
    if (r.hash !== mac([prev, r.at, r.user, r.action, r.detail, r.ip].join('|'))) return { ok: false, brokenAt: r.id };
    prev = r.hash; count++;
  }
  return { ok: true, count };
}

// ---------- gateway: the single door for every channel ----------
const CHANNELS = ['call', 'whatsapp', 'sms', 'email', 'webchat', 'video', 'walkin'];
function ingest({ studentId, channel, direction, text, by = null, simulated = false, at = new Date().toISOString() }) {
  if (!CHANNELS.includes(channel)) throw err(400, 'Unknown channel');
  let body = String(text || '').slice(0, 1000);
  if (direction === 'in') {
    const found = guard.extract(body);
    for (const p of found.phones) saveContact(studentId, p, 'Shared in ' + channel);
    body = found.redacted;
  }
  if (direction === 'repeat') body = guard.extract(body).redacted; // unverified sender: hide numbers, never add contacts
  // A later message from the student moves their preference to the channel they actually used.
  if (direction === 'in' && ['webchat', 'whatsapp', 'sms', 'email'].includes(channel)) run('UPDATE students SET preferred=? WHERE id=? AND preferred IS NOT NULL', channel, studentId);
  run('INSERT INTO events(student_id,channel,direction,body,by_user,simulated,at) VALUES(?,?,?,?,?,?,?)',
    studentId, channel, direction, body, by, simulated ? 1 : 0, at);
  return body;
}
function saveContact(studentId, phone, label) {
  const h = mac(phone);
  if (one('SELECT 1 FROM contacts WHERE student_id=? AND hash=?', studentId, h)) return;
  run('INSERT INTO contacts(student_id,label,enc,masked,hash) VALUES(?,?,?,?,?)', studentId, label, enc(phone), maskPhone(phone), h);
}
const TIMES = ['9 AM to 12 PM', '12 PM to 3 PM', '3 PM to 5 PM', '5 PM to 7 PM', '7 PM to 9 PM'];
// Keep only listed choices; several programmes or universities can be picked.
const picked = (value, list) => [...new Set([].concat(value || []))].filter(v => list.includes(v)).join('; ');
function createStudent({ name, phone, email, course, source, best, university, language }) {
  name = String(name || '').trim().slice(0, 60);
  phone = String(phone || '').replace(/\D/g, '').replace(/^91(?=\d{10}$)/, '');
  email = String(email || '').trim().slice(0, 100);
  if (!/^\p{L}[\p{L}\p{M} .'-]+$/u.test(name) || !/^[6-9]\d{9}$/.test(phone)) throw err(400, 'Enter a name (letters only) and a 10-digit mobile number');
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) throw err(400, 'Enter a full email address');
  const hash = mac(phone);
  const old = one("SELECT student_id id FROM contacts WHERE hash=? AND label='Primary'", hash);
  if (old) return { id: old.id, duplicate: true };
  const c = one(`SELECT u.id FROM users u LEFT JOIN students s ON s.owner=u.id WHERE u.role='counsellor'
    GROUP BY u.id ORDER BY COUNT(s.id), u.id LIMIT 1`);
  const id = Number(run('INSERT INTO students(name,email_enc,email_masked,course,source,owner,created) VALUES(?,?,?,?,?,?,?)',
    name, email ? enc(email) : '', maskEmail(email.includes('@') ? email : ''), picked(course, OPTIONS.courses) || 'Undecided',
    source, c.id, new Date().toISOString()).lastInsertRowid);
  run('UPDATE students SET university=?, language=? WHERE id=?', picked(university, OPTIONS.universities), ['English', 'Hindi'].includes(language) ? language : '', id);
  saveContact(id, phone, 'Primary');
  if (TIMES.includes(best)) run('UPDATE students SET best_time=? WHERE id=?', best, id);
  audit('system', 'lead allocated', `student ${id} to counsellor ${c.id}`);
  return { id };
}

function recordConsent(id, via) {
  const r = run('UPDATE students SET consent_at=?, consent_via=? WHERE id=? AND consent_at IS NULL', new Date().toISOString(), via, id);
  if (r.changes) audit('system', 'consent recorded', `student ${id} via ${via}`);
}
const needConsent = body => { if (!body.consent) throw err(400, 'Please agree to be contacted'); };

// ---------- next best action: plain rules, so every suggestion has a reason ----------
function nextAction(s) {
  const events = all('SELECT channel,direction,body,at FROM events WHERE student_id=? ORDER BY at DESC, id DESC', s.id);
  const lastIn = events.findIndex(e => e.direction === 'in' || e.direction === 'repeat');
  // Only a sent message or a connected call answers a student. An unanswered call does not.
  const answered = events.findIndex(e => (e.direction === 'out' && !['call', 'video'].includes(e.channel)) || (e.direction === 'note' && e.body.startsWith('Connected')));
  const waiting = lastIn >= 0 && (answered < 0 || lastIn < answered);
  const due = !!s.followup_at && Date.parse(s.followup_at) <= Date.now();
  const days = events[0] ? Math.floor((Date.now() - Date.parse(events[0].at)) / 864e5) : 0;
  const channel = lastIn >= 0 && events[lastIn].channel !== 'walkin' ? events[lastIn].channel : 'call';
  let score = 0, reason = 'Keep in touch';
  if (due) { score = 200; reason = 'Follow-up is due'; }
  else if (waiting) { score = 100; reason = 'Waiting for your reply'; }
  else if (s.followup_at) { score = 5; reason = 'Follow-up scheduled'; }
  else if (s.stage === 'Admitted') { score = -1; reason = 'Admitted'; }
  else if (!events.some(e => e.direction === 'out' || e.direction === 'note')) { score = 80; reason = 'New enquiry, not contacted yet'; }
  else if (days >= 2) { score = 50 + days; reason = `No contact for ${days} days`; }
  const written = ['webchat', 'whatsapp', 'sms', 'email'];
  const replyOn = s.preferred || (events.find(e => e.direction === 'in' && written.includes(e.channel)) || events.find(e => e.direction === 'out' && written.includes(e.channel)))?.channel || 'whatsapp';
  // Since when the student has needed something: the follow-up time, or their oldest unanswered message.
  const unanswered = events.slice(0, answered < 0 ? events.length : answered).filter(e => e.direction === 'in' || e.direction === 'repeat');
  const since = due ? s.followup_at : waiting ? unanswered.at(-1).at : null;
  return { score, reason, channel: s.preferred || channel, replyOn, when: s.best_time, waiting, due, since, days };
}

// What this counsellor already wrote to this student today, so a number cannot be sent in pieces.
const written = (sid, uid) => all("SELECT body FROM events WHERE student_id=? AND by_user=? AND direction IN ('out','note') AND channel NOT IN ('video') AND at>? ORDER BY at DESC, id DESC", sid, uid, new Date(Date.now() - 864e5).toISOString()).map(e => e.body);

// One counsellor's numbers for the team page. Student names are the same shortened ones the work queue shows.
function performance(c) {
  const mine = all('SELECT s.* FROM students s WHERE s.owner=?', c.id).map(view);
  const attention = mine.filter(s => s.action.due || s.action.waiting).sort((x, y) => y.action.score - x.action.score);
  return { id: c.id, name: c.name, team: c.team, students: mine.length,
    stages: STAGES.map(st => mine.filter(s => s.stage === st).length),
    waiting: mine.filter(s => s.action.waiting && !s.action.due).length, overdue: mine.filter(s => s.action.due).length,
    sent: Object.fromEntries(all("SELECT e.channel, COUNT(*) n FROM events e JOIN students s ON s.id=e.student_id WHERE e.direction='out' AND COALESCE(e.by_user, s.owner)=? GROUP BY e.channel", c.id).map(r => [r.channel, r.n])),
    blocked: one('SELECT COUNT(*) n FROM alerts WHERE user_id=?', c.id).n,
    attention: attention.slice(0, 8).map(s => ({ id: s.id, name: s.name, stage: s.stage, reason: s.action.reason })) };
}

// ---------- request checks ----------
function err(status, message) { const e = new Error(message); e.status = status; return e; }
const ipOf = req => (TRUST_PROXY && req.headers['x-forwarded-for']?.split(',').pop().trim()) || req.socket.remoteAddress;
const inOffice = req => DEMO ? req.headers['x-demo-outside'] !== '1' : OFFICE.includes(ipOf(req));

const buckets = new Map();
function limit(key, max, ms = 60000) {
  const now = Date.now(), hits = (buckets.get(key) || []).filter(t => now - t < ms);
  if (hits.length >= max) return false;
  hits.push(now); buckets.set(key, hits); return true;
}
const nonces = new Map(), sessions = new Map();

// Each request is signed by a private key that cannot be exported from the approved browser.
function checkDevice(req, url, raw) {
  const { 'x-device': id, 'x-ts': ts, 'x-nonce': nonce, 'x-sig': sig } = req.headers;
  const d = id && one('SELECT * FROM devices WHERE id=?', id);
  if (!d || !d.approved) throw err(403, 'This device is not approved');
  if (!ts || Math.abs(Date.now() - Number(ts)) > 120000 || !nonce || nonces.has(id + nonce)) throw err(403, 'Expired or repeated request');
  const msg = [req.method, url, ts, nonce, crypto.createHash('sha256').update(raw).digest('hex')].join('\n');
  const key = crypto.createPublicKey({ key: JSON.parse(d.jwk), format: 'jwk' });
  if (!crypto.verify('sha256', Buffer.from(msg), { key, dsaEncoding: 'ieee-p1363' }, Buffer.from(sig || '', 'base64'))) throw err(403, 'Device signature failed');
  nonces.set(id + nonce, Date.now());
  return id;
}
function session(req, device) {
  const sid = /(?:^|; )sid=([a-f0-9]+)/.exec(req.headers.cookie || '')?.[1];
  const s = sid && sessions.get(sid);
  if (!s || s.device !== device || Date.now() - s.seen > IDLE_MS) { sessions.delete(sid); throw err(401, 'Please sign in'); }
  // Automatic refresh does not count as activity, so an unattended tab still times out.
  const passive = req.headers['x-poll'] === '1' || (req.method === 'GET' && /^\/api\/students\/\d+\/(pulse|live)$/.test(req.url));
  if (!passive) s.seen = Date.now();
  return { ...one('SELECT id,username,name,role,team,salt,pass FROM users WHERE id=?', s.uid), sid, state: s };
}
function scope(u) {
  if (u.role === 'manager') return ['1=1', []];
  if (u.role === 'lead') return ['s.owner IN (SELECT id FROM users WHERE team=?)', [u.team]];
  if (u.role === 'counsellor') return ['s.owner=?', [u.id]];
  throw err(403, 'This role cannot open student data');
}
function getStudent(u, id, ip) {
  const [w, a] = scope(u);
  const s = one(`SELECT s.* FROM students s WHERE s.id=? AND ${w}`, id, ...a);
  if (!s) {
    if (limit('notmine' + u.id, 10)) audit(u.username, 'blocked: not your student', 'student ' + id, ip);
    throw err(403, 'Not your student');
  }
  return s;
}
const canReassign = u => u.role === 'lead' || u.role === 'manager';
// Counsellors a lead (own team) or manager (any team) can give a student to.
const assignable = u => all("SELECT id,name FROM users WHERE role='counsellor' AND (?=1 OR team=?) ORDER BY name", u.role === 'manager' ? 1 : 0, u.team);
// The only shape of a student that ever leaves the server: first name, initial, masked contacts.
function view(s) {
  const [first, ...rest] = s.name.split(' ');
  return { id: s.id, name: rest.length ? `${first} ${rest.at(-1)[0]}.` : first, course: s.course, stage: s.stage, source: s.source,
    email: s.email_masked, followup: s.followup_at, university: s.university, language: s.language, preferred: s.preferred, consent: s.consent_at && { at: s.consent_at, via: s.consent_via }, contacts: all('SELECT id,label,masked FROM contacts WHERE student_id=?', s.id), action: nextAction(s) };
}

// ---------- second sign-in step: a 6-digit code that changes every 30 seconds (RFC 6238) ----------
const BASE32 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
const base32 = buf => [...buf].map(b => b.toString(2).padStart(8, '0')).join('').match(/.{1,5}/g).map(bits => BASE32[parseInt(bits.padEnd(5, '0'), 2)]).join('');
function totp(secret, step) {
  const msg = Buffer.alloc(8); msg.writeBigUInt64BE(BigInt(step));
  const h = crypto.createHmac('sha1', secret).update(msg).digest();
  return String((h.readUInt32BE(h[19] & 15) & 0x7fffffff) % 1000000).padStart(6, '0');
}
// Returns null once the code is accepted; otherwise what the sign-in screen should ask for.
function secondStep(u, code, ip) {
  let stored = u.totp_enc;
  if (!stored) { stored = enc(crypto.randomBytes(20).toString('hex')); run('UPDATE users SET totp_enc=? WHERE id=?', stored, u.id); }
  const secret = Buffer.from(dec(stored), 'hex'), now = Math.floor(Date.now() / 30000);
  // The setup key is shown only until the first code has been accepted.
  if (!code) return { needCode: true, ...(DEMO ? { demoCode: totp(secret, now) } : u.totp_on ? {} : { setup: base32(secret) }) };
  const key = 'code' + u.id;
  if ((buckets.get(key) || []).filter(t => Date.now() - t < 600000).length >= 5) throw err(429, 'Too many wrong codes. Try again in 10 minutes.');
  // Outside demo mode a code works once, so one seen over a shoulder cannot be used again.
  const step = [now, now - 1, now + 1].find(n => totp(secret, n) === String(code).trim() && (DEMO || n > (u.totp_last || 0)));
  if (step === undefined) { limit(key, 5, 600000); audit(u.username, 'login failed', 'wrong or used code', ip); throw err(401, 'That code is wrong or already used. Wait for the next one.'); }
  run('UPDATE users SET totp_on=1, totp_last=? WHERE id=?', step, u.id);
  return null;
}

// ---------- live calls: the server only relays connection details, never audio or video ----------
const calls = new Map();
const activeCall = id => {
  const c = calls.get(id);
  if (c && Date.now() - c.started > (c.answer ? 2 * 3600e3 : 60e3)) { calls.delete(id); return; }
  return c;
};
const sdp = v => { if (typeof v !== 'string' || !v.startsWith('v=0') || v.length > 30000) throw err(400, 'Bad call request'); return v; };

// ---------- one-time code: proves the enquirer holds the mobile number ----------
const otps = new Map();
const mobile = v => String(v || '').replace(/\D/g, '').replace(/^91(?=\d{10}$)/, '');
function sendOtp(value) {
  const phone = mobile(value);
  if (!/^[6-9]\d{9}$/.test(phone)) throw err(400, 'Enter a 10-digit mobile number');
  if (!SHOW_OTP) throw err(503, 'SMS verification is not set up yet');
  if (!limit('otp' + mac(phone), 3, 600000)) throw err(429, 'Too many codes for this number. Try again in 10 minutes.');
  if (!limit('otpall', OTP_HOURLY, 3600e3)) throw err(429, 'Too many codes are being requested. Try again later.');
  const code = String(crypto.randomInt(1000000)).padStart(6, '0');
  otps.set(mac(phone), { code: mac('otp' + code), expires: Date.now() + 300000, tries: 0 });
  return { ok: true, demoCode: code }; // a real SMS provider would send this instead of returning it
}
function checkOtp(value, code) {
  const key = mac(mobile(value)), o = otps.get(key);
  if (!o || Date.now() > o.expires) throw err(400, 'Ask for a code to verify your mobile number');
  if (mac('otp' + String(code || '').trim()) !== o.code) {
    if (++o.tries >= 5) otps.delete(key);
    throw err(400, o.tries >= 5 ? 'Too many wrong tries. Ask for a new code.' : 'That code is not right');
  }
  return () => otps.delete(key); // call once the enquiry is saved, so a code works only once
}

// ---------- routes ----------
const PARENTS = ['Mother', 'Father', 'Guardian'];
const STAGES = ['New', 'Contacted', 'Interested', 'Applied', 'Admitted'];
const REPLIES = ['Is this degree recognised by UGC-DEB?', 'What are the fees for this course?', 'Can you call me after 5 pm?', 'My phone is off, use 9812345670 instead.', 'Is a scholarship available?'];
// A student's chat link carries its expiry date, and closing it cancels every copy.
const CHAT_DAYS = Number(process.env.CHAT_DAYS || 30);
const chatSign = (id, until, ver) => mac(`chat.${id}.${until}.${ver}`).slice(0, 32);
const chatVersion = id => one('SELECT chat_ver v FROM students WHERE id=?', id)?.v || 0;
const chatToken = (id, until = Date.now() + CHAT_DAYS * 864e5) => `${id}.${until}.${chatSign(id, until, chatVersion(id))}`;
function chatStudent(t) {
  const [id, until, sign] = String(t).split('.');
  if (!(Number(until) > Date.now()) || sign !== chatSign(Number(id), Number(until), chatVersion(Number(id)))) throw err(403, 'This chat link has closed');
  return Number(id);
}
function closeChat(id) {
  run('UPDATE students SET chat_ver=COALESCE(chat_ver,0)+1 WHERE id=?', id);
  calls.delete(id);
}

// ---------- floods ----------
// Before a code is sent the browser must do a small calculation: unnoticed by one person, costly to repeat thousands of times.
const POW_BITS = Number(process.env.POW_BITS || 16);
const OTP_HOURLY = Number(process.env.OTP_HOURLY || 100); // ceiling across all visitors, which caps the SMS bill
const solved = new Map();
function challenge() {
  const c = `${Date.now()}.${crypto.randomBytes(12).toString('hex')}`;
  return { c: `${c}.${mac('pow' + c).slice(0, 32)}`, bits: POW_BITS };
}
function checkWork(c, n) {
  const [at, rand, sign] = String(c || '').split('.');
  const fresh = sign === mac(`pow${at}.${rand}`).slice(0, 32) && Date.now() - Number(at) < 300000 && !solved.has(c);
  if (!fresh || crypto.createHash('sha256').update(`${c}.${n}`).digest().readUInt32BE(0) >>> (32 - POW_BITS)) throw err(403, 'The browser check failed. Please try again.');
  solved.set(c, Date.now());
}

async function api(req, res, url, body, raw) {
  const p = url.pathname, m = req.method, ip = ipOf(req);
  const key = `${m} ${p}`;

  // Public side: students are outside the office. These routes never return stored data except their own chat.
  if (key === 'GET /api/config') return { demo: DEMO };
  if (key === 'GET /api/challenge') {
    if (!limit('pow' + ip, 30)) throw err(429, 'Too many requests. Try again in a minute.');
    return challenge();
  }
  if (key === 'POST /api/otp') {
    if (!limit('otpip' + ip, 10)) throw err(429, 'Too many requests. Try again in a minute.');
    if (!limit('otphour' + ip, 20, 3600e3)) throw err(429, 'Too many codes from this connection. Try again later.');
    checkWork(body.c, body.n);
    return sendOtp(body.phone);
  }
  // Meta calls this from outside the office, so it is trusted only by its signature.
  if (key === 'POST /api/whatsapp') {
    if (!whatsapp.signed(raw, req.headers['x-hub-signature-256'])) throw err(403, 'Bad signature');
    for (const msg of whatsapp.messages(body)) {
      if (!run('INSERT OR IGNORE INTO wa_seen(id) VALUES(?)', msg.id).changes) continue;
      const c = one("SELECT student_id id FROM contacts WHERE hash=? ORDER BY label='Primary' DESC", mac(msg.from.replace(/^91(?=\d{10}$)/, '')));
      let id = c?.id;
      if (!id) {
        // A new sender is a new lead. No consent is recorded until a counsellor obtains it.
        const name = /^\p{L}[\p{L}\p{M} .'-]+$/u.test(msg.name.trim()) ? msg.name : 'Unknown';
        try { id = createStudent({ name, phone: msg.from, source: 'WhatsApp' }).id; }
        catch (e) { if (!e.status) throw e; audit('system', 'inbound from unsupported number', 'whatsapp', ip); continue; }
      }
      ingest({ studentId: id, channel: 'whatsapp', direction: 'in', text: msg.text });
    }
    return { ok: true };
  }
  if (key === 'POST /api/enquiry') {
    if (!limit('enq' + ip, 10)) throw err(429, 'Too many enquiries. Try again in a minute.');
    needConsent(body);
    const preferred = ['whatsapp', 'sms', 'email', 'webchat'].includes(body.preferred) ? body.preferred : null;
    if (preferred === 'email' && !String(body.email || '').includes('@')) throw err(400, 'Add your email address so we can write to you there');
    const used = checkOtp(body.phone, body.otp);
    const r = createStudent({ ...body, source: 'Website' });
    used();
    // A duplicate gets no chat link, so knowing someone's number does not open their chat.
    if (r.duplicate) {
      if (body.message) ingest({ studentId: r.id, channel: 'webchat', direction: 'repeat', text: body.message });
      return { ok: true };
    }
    recordConsent(r.id, 'web form');
    if (body.message) ingest({ studentId: r.id, channel: 'webchat', direction: 'in', text: body.message });
    // Saved after the form's own message, which arrives as web chat.
    if (preferred) run('UPDATE students SET preferred=? WHERE id=?', preferred, r.id);
    const c = one('SELECT u.name FROM students s JOIN users u ON u.id=s.owner WHERE s.id=?', r.id);
    return { ok: true, chat: chatToken(r.id), counsellor: c.name };
  }
  const busy = id => { if (!limit('say' + id, 20, 600000)) throw err(429, 'Too many messages. Please wait a few minutes.'); };
  if (key === 'POST /api/chat/close') {
    if (!limit('chat' + ip, 60)) throw err(429, 'Slow down');
    const id = chatStudent(body.t);
    closeChat(id); audit('student', 'chat link closed', 'student ' + id, ip);
    return { ok: true };
  }
  if (p === '/api/chat') {
    if (!limit('chat' + ip, 60)) throw err(429, 'Slow down');
    const id = chatStudent(m === 'GET' ? url.searchParams.get('t') : body.t);
    if (m === 'POST') { busy(id); ingest({ studentId: id, channel: 'webchat', direction: 'in', text: body.text }); }
    return { messages: all("SELECT direction,body,at FROM events WHERE student_id=? AND channel='webchat' AND direction IN ('in','out') ORDER BY id", id) };
  }

  if (p === '/api/call') {
    if (!limit('call' + ip, 90)) throw err(429, 'Slow down');
    const id = chatStudent(m === 'GET' ? url.searchParams.get('t') : body.t);
    const c = activeCall(id);
    if (m === 'GET') return c ? { id: c.id, kind: c.kind, offer: c.answer ? null : c.offer } : {};
    if (!c || c.id !== body.id) throw err(409, 'The call has ended');
    if (body.end) calls.delete(id);
    else if (c.answer) throw err(409, 'Already answered on another screen');
    else c.answer = sdp(body.answer);
    return { ok: true };
  }

  // Demo only: the student's side of the simulated WhatsApp, SMS and email, opened with their own chat link.
  if (p === '/api/phone') {
    if (!DEMO) throw err(404, 'Not found');
    if (!limit('phone' + ip, 90)) throw err(429, 'Slow down');
    const id = chatStudent(m === 'GET' ? url.searchParams.get('t') : body.t);
    if (m === 'POST') {
      if (!['whatsapp', 'sms', 'email'].includes(body.channel)) throw err(400, 'Choose a channel');
      if (!String(body.text || '').trim()) throw err(400, 'Write a message');
      busy(id);
      ingest({ studentId: id, channel: body.channel, direction: 'in', text: body.text, simulated: true });
    }
    return { messages: all("SELECT channel,direction,body,at FROM events WHERE student_id=? AND channel IN ('whatsapp','sms','email') AND direction IN ('in','out') ORDER BY at, id", id) };
  }

  // Sign-in status light: two yes/no answers, so a blocked person knows what to fix. It grants nothing.
  if (key === 'POST /api/status') {
    if (!limit('status' + ip, 30)) throw err(429, 'Too many requests. Try again in a minute.');
    const { x, y } = body.jwk || {};
    const known = x && y && one('SELECT approved FROM devices WHERE id=?', crypto.createHash('sha256').update(x + y).digest('hex').slice(0, 16));
    return { office: inOffice(req), device: !!known?.approved };
  }

  // Office side: network first, then device, then person.
  if (!inOffice(req)) { audit('unknown', 'blocked: outside office', p, ip); throw err(403, 'Open EduCRM from the office network'); }
  if (key === 'POST /api/device') {
    if (!limit('dev' + ip, 20)) throw err(429, 'Too many device requests');
    const { kty, crv, x, y } = body.jwk || {};
    if (kty !== 'EC' || crv !== 'P-256' || !x || !y) throw err(400, 'Bad device key');
    const id = crypto.createHash('sha256').update(x + y).digest('hex').slice(0, 16);
    run('INSERT OR IGNORE INTO devices(id,jwk,label,approved,created) VALUES(?,?,?,0,?)', id, JSON.stringify({ kty, crv, x, y }), String(body.label || 'Browser').slice(0, 60), new Date().toISOString());
    return { id, approved: !!one('SELECT approved FROM devices WHERE id=?', id).approved };
  }
  if (key === 'POST /api/device/demo-approve') {
    if (!DEMO) throw err(403, 'Only an admin can approve devices');
    run('UPDATE devices SET approved=1 WHERE id=?', String(body.id));
    audit('demo', 'device approved', String(body.id), ip);
    return { ok: true };
  }
  let device;
  try { device = checkDevice(req, url.pathname + url.search, raw); }
  catch (e) { if (limit('deny' + ip, 5)) audit('unknown', 'blocked: device', e.message, ip); throw e; }

  if (key === 'POST /api/login') {
    if (!limit('login' + ip, 30) || !limit('login' + ip + String(body.username).slice(0, 30), 10)) throw err(429, 'Too many attempts. Wait a minute.');
    const u = one('SELECT * FROM users WHERE username=?', String(body.username).trim().toLowerCase());
    const given = u && crypto.scryptSync(String(body.password), u.salt, 32);
    if (!u || !crypto.timingSafeEqual(given, Buffer.from(u.pass, 'hex'))) { audit(String(body.username).slice(0, 30), 'login failed', '', ip); throw err(401, 'Wrong username or password'); }
    const ask = secondStep(u, body.code, ip);
    if (ask) return ask;
    const sid = crypto.randomBytes(24).toString('hex');
    sessions.set(sid, { uid: u.id, device, seen: Date.now() });
    res.setHeader('Set-Cookie', `sid=${sid}; HttpOnly; SameSite=Strict; Path=/${req.headers['x-forwarded-proto'] === 'https' ? '; Secure' : ''}`);
    audit(u.username, 'login', 'device ' + device, ip);
    return { name: u.name, role: u.role };
  }
  const u = session(req, device);
  const log = (a, d) => audit(u.username, a, d, ip);

  if (key === 'GET /api/me') return { name: u.name, role: u.role, kiosk: !!u.state.kiosk };
  // Walk-in mode: the visitor at the screen can only submit the form.
  if (u.state.kiosk && !['POST /api/walkin', 'POST /api/logout', 'POST /api/kiosk/exit'].includes(key)) throw err(423, 'Walk-in mode is on');
  if (key === 'POST /api/kiosk') { scope(u); u.state.kiosk = true; log('walk-in mode on'); return { ok: true }; }
  if (key === 'POST /api/kiosk/exit') {
    if (!limit('exit' + u.id, 5)) throw err(429, 'Too many attempts. Wait a minute.');
    if (!crypto.timingSafeEqual(crypto.scryptSync(String(body.password), u.salt, 32), Buffer.from(u.pass, 'hex'))) { log('walk-in mode exit failed'); throw err(403, 'Wrong password'); }
    u.state.kiosk = false; log('walk-in mode off'); return { ok: true };
  }
  // Urgent reports: a lead sees their own team, a manager sees everyone.
  const reviewed = /^\/api\/alerts\/(\d+)\/reviewed$/.exec(p);
  if (p === '/api/alerts' || reviewed) {
    if (!canReassign(u)) { log('blocked: alerts', p); throw err(403, 'Team leads and managers only'); }
    const open = all('SELECT a.*, c.name counsellor, s.name student FROM alerts a JOIN users c ON c.id=a.user_id JOIN students s ON s.id=a.student_id WHERE a.reviewed_by IS NULL AND (?=1 OR c.team=?) ORDER BY a.id DESC', u.role === 'manager' ? 1 : 0, u.team);
    // Refreshed every few seconds, so it is logged each time the alerts shown change.
    const seen = open.slice(0, 20).map(a => a.id).join();
    if (!reviewed && open.length && u.state.alertsSeen !== seen) { u.state.alertsSeen = seen; log('viewed alerts', `${open.length} open`); }
    if (!reviewed) return { alerts: open.slice(0, 20).map(a => ({ id: a.id, counsellor: a.counsellor, student: a.student.split(' ')[0], reason: a.reason, text: guard.mask(dec(a.body)), at: a.at })), total: open.length };
    if (m !== 'POST' || !open.some(a => a.id === Number(reviewed[1]))) throw err(404, 'Alert not found');
    run('UPDATE alerts SET reviewed_by=? WHERE id=?', u.id, Number(reviewed[1]));
    log('alert reviewed', 'alert ' + reviewed[1]);
    return { ok: true };
  }
  // Keeps the attempted text (encrypted) so the team lead can see what was tried.
  const report = (studentId, reason, text) => run('INSERT INTO alerts(user_id,student_id,reason,body,at) VALUES(?,?,?,?,?)', u.id, studentId, reason, enc(String(text).slice(0, 500)), new Date().toISOString());
  if (key === 'POST /api/logout') { sessions.delete(u.sid); log('logout'); return { ok: true }; }
  if (p === '/api/export') { log('blocked: export attempt'); throw err(403, 'Bulk export is disabled for every role'); }

  if (key === 'GET /api/students') {
    if (!limit('list' + (DEMO ? u.sid : u.id), 60)) { log('blocked: rate limit', 'list'); throw err(429, 'Too fast. Wait a minute.'); }
    const [w, a] = scope(u);
    const q = String(url.searchParams.get('q') || '').slice(0, 40).toLowerCase();
    const tab = url.searchParams.get('tab') || 'all';
    const every = all(`SELECT s.* FROM students s WHERE ${w}`, ...a).map(view);
    const stage = url.searchParams.get('stage') || 'All';
    if (stage !== 'All' && !STAGES.includes(stage)) throw err(400, 'Unknown stage');
    const tabs = { reply: s => s.action.waiting, due: s => s.action.due, new: s => s.stage === 'New', all: () => true };
    const counts = Object.fromEntries(Object.entries(tabs).map(([k, f]) => [k, every.filter(f).length]));
    // Search matches only the name shown on screen, so hidden surnames cannot be guessed.
    const rows = every.filter(tabs[tab] || tabs.all).filter(s => (stage === 'All' || s.stage === stage) && s.name.toLowerCase().includes(q)).sort((x, y) => y.action.score - x.action.score || String(x.action.since).localeCompare(String(y.action.since)));
    const from = Math.min(Math.max(0, Number(url.searchParams.get('from')) || 0), Math.max(0, rows.length - 1));
    const page = rows.slice(from, from + 20);
    for (const row of page) row.last = one("SELECT body,at,direction FROM events WHERE student_id=? AND direction IN ('in','out') ORDER BY at DESC, id DESC LIMIT 1", row.id) || null;
    // An automatic refresh is logged only when it shows something new. The browser cannot use the header to hide a new view.
    const shown = page.map(r => `${r.id}:${r.last?.at}`).join();
    if (req.headers['x-poll'] !== '1' || u.state.listSeen !== shown) log('viewed list', `${page.length} students from ${from + 1}`);
    u.state.listSeen = shown;
    return { counts, total: rows.length, from, students: page };
  }
  if (key === 'POST /api/walkin') {
    scope(u);
    needConsent(body);
    const r = createStudent({ ...body, source: 'Walk-in' });
    recordConsent(r.id, 'walk-in');
    ingest({ studentId: r.id, channel: 'walkin', direction: 'in', text: 'Visited the office', by: u.id });
    log('walk-in added', 'student ' + r.id);
    return { ok: true, duplicate: !!r.duplicate };
  }
  // A change counter only: no student data, so it is safe to poll without logging a view.
  const pulse = /^\/api\/students\/(\d+)\/pulse$/.exec(p);
  if (pulse && m === 'GET') { const st = getStudent(u, Number(pulse[1]), ip); return { n: one('SELECT COUNT(*) n FROM events WHERE student_id=?', st.id).n }; }
  const match = /^\/api\/students\/(\d+)(?:\/(\w+))?$/.exec(p);
  if (match) {
    const s = getStudent(u, Number(match[1]), ip), action = match[2];
    if (m === 'GET' && !action) {
      if (!limit('view' + (DEMO ? u.sid + (req.headers['x-demo-robot'] || '') : u.id), VIEW_LIMIT)) { log('blocked: rate limit', 'profiles'); throw err(429, 'Too many profiles opened. Wait a minute.'); }
      log('viewed student', 'student ' + s.id);
      const detail = { ...view(s), events: all('SELECT channel,direction,body,simulated,at FROM events WHERE student_id=? ORDER BY at DESC, id DESC', s.id) };
      return canReassign(u) ? { ...detail, owner: s.owner, counsellors: assignable(u) } : detail;
    }
    // Marks a number the student shared as a parent's. The digits are never shown or typed.
    if (m === 'POST' && action === 'relation') {
      const relation = body.relation || '';
      if (relation && !PARENTS.includes(relation)) throw err(400, 'Choose whose number this is');
      const changed = run("UPDATE contacts SET label=? WHERE id=? AND student_id=? AND label!='Primary'", relation || 'Shared by student', Number(body.contact), s.id).changes;
      if (!changed) throw err(400, 'Only a number the student shared can be marked');
      log('contact marked', `student ${s.id}: ${relation || 'not a parent'}`);
      return { ok: true };
    }
    if (m === 'POST' && action === 'closechat') {
      closeChat(s.id); log('chat link closed', 'student ' + s.id);
      return { ok: true };
    }
    if (m === 'POST' && action === 'reassign') {
      if (!canReassign(u)) { log('blocked: reassign attempt', 'student ' + s.id); throw err(403, 'Team leads and managers only'); }
      const target = assignable(u).find(c => c.id === Number(body.owner));
      if (!target) throw err(403, 'Choose a counsellor in your team');
      if (target.id === s.owner) throw err(400, 'This counsellor already has the student');
      run('UPDATE students SET owner=? WHERE id=?', target.id, s.id);
      calls.delete(s.id); // a call offered by the previous counsellor must not stay open
      log('lead reassigned', `student ${s.id} from counsellor ${s.owner} to ${target.id}`);
      return { ok: true };
    }
    if (m === 'POST' && action === 'send') {
      const { channel } = body, text = String(body.text || '').trim();
      if (!['whatsapp', 'sms', 'email', 'webchat'].includes(channel)) throw err(400, 'Choose a channel');
      if (!text) throw err(400, 'Write a message');
      const bad = guard.check(text, written(s.id, u.id)) || guard.unusual(text);
      if (bad) report(s.id, bad, text);
      if (bad) { log('blocked: message guard', `student ${s.id}: ${bad}`); throw err(422, `Not sent. Your message contains ${bad}. Your team lead has been told.`); }
      const sendNow = channel === 'whatsapp' && whatsapp.enabled;
      if (sendNow) {
        const c = one("SELECT enc FROM contacts WHERE student_id=? AND label='Primary'", s.id);
        try { await whatsapp.send(dec(c.enc), text); }
        catch (e) { log('whatsapp send failed', 'student ' + s.id); throw err(502, 'Not sent. WhatsApp said: ' + e.message); }
      }
      ingest({ studentId: s.id, channel, direction: 'out', text, by: u.id, simulated: channel !== 'webchat' && !sendNow });
      if (s.stage === 'New') run("UPDATE students SET stage='Contacted' WHERE id=?", s.id);
      run('UPDATE students SET followup_at=NULL WHERE id=? AND followup_at<=?', s.id, new Date().toISOString());
      log('message sent', `${channel} to student ${s.id}`);
      return { ok: true };
    }
    if (m === 'POST' && (action === 'call' || action === 'video')) {
      const c = one('SELECT * FROM contacts WHERE id=? AND student_id=?', Number(body.contact), s.id)
        || one('SELECT * FROM contacts WHERE student_id=? ORDER BY id LIMIT 1', s.id);
      dec(c.enc); // the server alone resolves the number; a telephony provider would receive it here
      ingest({ studentId: s.id, channel: action, direction: 'out', text: action === 'call' ? `Headset call to ${c.label.toLowerCase()}${PARENTS.includes(c.label) ? "'s" : ''} number` : 'Video session started', by: u.id, simulated: true });
      if (s.stage === 'New') run("UPDATE students SET stage='Contacted' WHERE id=?", s.id);
      log(action + ' started', 'student ' + s.id);
      return { ok: true, masked: c.masked };
    }
    if (m === 'POST' && (action === 'outcome' || action === 'followup')) {
      const when = body.followup ? new Date(body.followup) : null;
      if (when && (Number.isNaN(when.getTime()) || when.getTime() < Date.now() - 60000 || when.getTime() > Date.now() + 366 * 864e5)) throw err(400, 'Choose a time in the future');
      if (action === 'followup') {
        run('UPDATE students SET followup_at=? WHERE id=?', when ? when.toISOString() : null, s.id);
        log(when ? 'follow-up set' : 'follow-up cleared', 'student ' + s.id);
        return { ok: true };
      }
      const label = { connected: 'Connected', no_answer: 'No answer', call_back: 'Call back' }[body.outcome];
      if (!label) throw err(400, 'Choose what happened on the call');
      if (body.outcome === 'call_back' && !when) throw err(400, 'Choose when to call back');
      const note = String(body.note || '').trim().slice(0, 300);
      const bad = note && (guard.check(note, written(s.id, u.id)) || guard.unusual(note));
      if (bad) report(s.id, bad, note);
      if (bad) { log('blocked: message guard', `student ${s.id} note: ${bad}`); throw err(422, `Not saved. Your note contains ${bad}. Contact details are stored only as protected contacts.`); }
      ingest({ studentId: s.id, channel: 'call', direction: 'note', text: note ? `${label}. ${note}` : label, by: u.id });
      // A finished call settles an overdue follow-up; a new time replaces it.
      if (when) run('UPDATE students SET followup_at=? WHERE id=?', when.toISOString(), s.id);
      else if (body.outcome === 'connected') run('UPDATE students SET followup_at=NULL WHERE id=? AND followup_at<=?', s.id, new Date().toISOString());
      log('call outcome saved', `student ${s.id}: ${label}`);
      return { ok: true };
    }
    if (action === 'live') {
      if (m === 'GET') { const c = activeCall(s.id); return c ? { id: c.id, answer: c.answer } : {}; }
      if (body.end) { if (activeCall(s.id)?.id === body.id) calls.delete(s.id); log('browser call ended', 'student ' + s.id); return { ok: true }; }
      const kind = body.kind === 'video' ? 'video' : 'call';
      const c = { id: crypto.randomUUID(), kind, offer: sdp(body.offer), answer: null, started: Date.now() };
      calls.set(s.id, c);
      ingest({ studentId: s.id, channel: kind, direction: 'out', text: kind === 'video' ? 'Browser video call started' : 'Browser voice call started', by: u.id });
      if (s.stage === 'New') run("UPDATE students SET stage='Contacted' WHERE id=?", s.id);
      log('browser call started', `${kind} to student ${s.id}`);
      return { id: c.id };
    }
    if (m === 'POST' && action === 'simulate') {
      if (!DEMO) throw err(403, 'Demo only');
      const channel = CHANNELS.includes(body.channel) ? body.channel : 'whatsapp';
      ingest({ studentId: s.id, channel, direction: 'in', text: REPLIES[Math.floor(Math.random() * REPLIES.length)], simulated: true });
      return { ok: true };
    }
    if (m === 'POST' && action === 'stage') {
      if (!STAGES.includes(body.stage)) throw err(400, 'Unknown stage');
      run('UPDATE students SET stage=? WHERE id=?', body.stage, s.id);
      log('stage changed', `student ${s.id} to ${body.stage}`);
      return { ok: true };
    }
  }
  if (key === 'GET /api/dashboard') {
    if (u.role !== 'manager' && u.role !== 'lead') throw err(403, 'Managers and team leads only');
    const [w, a] = scope(u);
    const team = u.role === 'lead' ? u.team : null;
    log('viewed dashboard');
    return {
      pipeline: STAGES.map(st => ({ stage: st, n: one(`SELECT COUNT(*) n FROM students s WHERE ${w} AND s.stage=?`, ...a, st).n })),
      team: all("SELECT id,name,team FROM users WHERE role='counsellor' AND (? IS NULL OR team=?) ORDER BY name", team, team).map(performance),
      logs: all(`SELECT at,user,action,detail FROM audit WHERE ? IS NULL OR user IN (SELECT username FROM users WHERE team=?) ORDER BY id DESC LIMIT 40`, team, team),
    };
  }
  if (key === 'GET /api/audit/verify') {
    if (u.role !== 'manager') throw err(403, 'Managers only');
    return verifyAudit();
  }
  if (p.startsWith('/api/devices')) {
    if (u.role !== 'admin') throw err(403, 'Admins only');
    if (m === 'POST') { run('UPDATE devices SET approved=? WHERE id=?', body.approved ? 1 : 0, String(body.id)); log(body.approved ? 'device approved' : 'device revoked', String(body.id)); return { ok: true }; }
    return { devices: all('SELECT id,label,approved,created FROM devices ORDER BY created DESC LIMIT 50') };
  }
  throw err(404, 'Not found');
}

// ---------- http ----------
const PHONE_PAGE = `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Simulated student phone</title><link rel="icon" href="/logo.svg"><link rel="stylesheet" href="/style.css"></head>
<body class="ph"><p class="sim">Simulated student phone. These are not the real apps and nothing leaves this demo.</p><div id="app" class="device"></div><div id="toast" role="status"></div><script src="/options.js"></script><script src="/client.js"></script></body></html>`;
const PAGES = {
  '/': `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>EduCRM</title><link rel="icon" href="/logo.svg"><link rel="stylesheet" href="/style.css"></head>
<body class="office"><div id="splash"><b>EduCRM</b></div><nav id="nav"></nav><main id="app"></main><footer id="demo"></footer><div id="toast" role="status"></div><div id="mark" aria-hidden="true"></div><script src="/options.js"></script><script src="/client.js"></script></body></html>`,
  '/apply': `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Apply</title><link rel="icon" href="/logo.svg"><link rel="stylesheet" href="/style.css"></head>
<body class="apply"><main id="app"></main><div id="toast" role="status"></div><script src="/options.js"></script><script src="/client.js"></script></body></html>`
};
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.png': 'image/png', '.woff2': 'font/woff2' };
// Read once at startup. Restart the server after editing these files.
const STATIC = new Map([
  ['/client.js', fs.readFileSync(path.join(__dirname, 'client.js'))],
  ['/style.css', fs.readFileSync(path.join(__dirname, 'style.css'))],
  ['/logo.svg', LOGO],
  ['/options.js', `const OPTIONS = ${JSON.stringify(OPTIONS)};`],
]);
const server = http.createServer((req, res) => {
  res.setHeader('Content-Security-Policy', "default-src 'self'; font-src 'self' data:; style-src 'self' 'unsafe-inline'; frame-ancestors 'none'");
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'no-referrer');
  let url;
  try { url = new URL(req.url, 'http://x'); } catch { res.writeHead(400); return res.end('Bad request'); }
  if (req.method === 'GET' && url.pathname === '/api/whatsapp') {
    const challenge = whatsapp.verify(url.searchParams);
    res.writeHead(challenge === null ? 403 : 200, { 'Content-Type': 'text/plain' });
    return res.end(challenge ?? 'Refused');
  }
  if (!url.pathname.startsWith('/api/')) {
    if (url.pathname === '/phone' && DEMO) { res.setHeader('Content-Type', TYPES['.html']); return res.end(PHONE_PAGE); }
    if (PAGES[url.pathname]) { res.setHeader('Content-Type', TYPES['.html']); return res.end(PAGES[url.pathname]); }
    const file = STATIC.get(url.pathname);
    if (!file) { res.writeHead(404); return res.end('Not found'); }
    res.setHeader('Content-Type', TYPES[path.extname(url.pathname)]);
    res.setHeader('Cache-Control', 'public, max-age=3600');
    return res.end(file);
  }
  const chunks = []; let size = 0;
  req.on('data', c => { size += c.length; if (size > (req.url === '/api/whatsapp' ? 100000 : req.url.startsWith('/api/call') || /\/live$/.test(req.url) ? 40000 : 10000)) req.destroy(); else chunks.push(c); });
  req.on('end', async () => {
    res.setHeader('Content-Type', 'application/json');
    res.setHeader('Cache-Control', 'no-store');
    try {
      const raw = Buffer.concat(chunks);
      let body = {};
      if (raw.length) { try { body = JSON.parse(raw) || {}; } catch { throw err(400, 'Bad request'); } }
      res.end(JSON.stringify(await api(req, res, url, body, raw)));
    } catch (e) {
      if (!e.status) console.error(e);
      res.statusCode = e.status || 500;
      res.end(JSON.stringify({ error: e.status ? e.message : 'Something went wrong' }));
    }
  });
});
setInterval(() => {
  for (const map of [nonces, solved]) for (const [k, t] of map) if (Date.now() - t > 300000) map.delete(k);
  for (const [k, hits] of buckets) if (Date.now() - hits.at(-1) > 3600e3) buckets.delete(k);
  for (const [k, o] of otps) if (Date.now() > o.expires) otps.delete(k);
}, 60000).unref();

seed({ one, run, createStudent, ingest });
server.listen(PORT, () => console.log(`EduCRM on http://localhost:${PORT}${DEMO ? '  (DEMO MODE: fake data only)' : ''}`));
