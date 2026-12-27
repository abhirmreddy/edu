'use strict';
// All browser code. Calls and artwork are shared; each page runs only its own part.
// Real voice and video between the office page and the student page. Media goes browser to browser;
// the server only passes the connection details. No phone number is involved.
let live = null;
const gathered = pc => new Promise(ok => {
  if (pc.iceGatheringState === 'complete') return ok();
  const done = () => { if (pc.iceGatheringState === 'complete') ok(); };
  pc.addEventListener('icegatheringstatechange', done);
  setTimeout(ok, 3000);
});
function endLive(tell = true) {
  const c = live; if (!c) return;
  live = null;
  clearInterval(c.timer);
  c.stream?.getTracks().forEach(t => t.stop());
  c.pc?.close();
  c.box.remove();
  if (tell) c.onEnd();
}
// Opens the call panel and returns the call, with camera or microphone already running.
async function openLive(kind, onEnd) {
  endLive();
  const box = document.createElement('div');
  box.className = 'live';
  box.innerHTML = `<p class="state" role="status">Connecting…</p><video class="far" autoplay playsinline></video><video class="self" autoplay playsinline muted></video><button type="button">Hang up</button>`;
  document.body.append(box);
  const c = live = { box, onEnd, kind };
  box.querySelector('button').onclick = () => endLive();
  try { c.stream = await navigator.mediaDevices.getUserMedia({ audio: true, video: kind === 'video' }); }
  catch { endLive(false); throw new Error('Allow the microphone and camera. Phones and other computers need HTTPS.'); }
  if (live !== c) { c.stream.getTracks().forEach(t => t.stop()); throw new Error('Call ended'); }
  c.pc = new RTCPeerConnection();
  c.stream.getTracks().forEach(t => c.pc.addTrack(t, c.stream));
  box.querySelector('.self').srcObject = c.stream;
  c.pc.ontrack = e => { box.querySelector('.far').srcObject = e.streams[0]; };
  c.pc.onconnectionstatechange = () => {
    if (live !== c) return;
    if (c.pc.connectionState === 'connected') box.querySelector('.state').textContent = kind === 'video' ? 'Video call connected' : 'Voice call connected';
    if (c.pc.connectionState === 'failed') box.querySelector('.state').textContent = 'Could not connect. Both sides must be on the same network.';
  };
  return c;
}
// A fallen pile of glossy study objects in the corner. Each one bumps only when hovered (see style.css).
function startScene(box) {
  if (!box) return;
  const hues = { red: ['#ff8a80', '#e53935', '#9b1c1c'], gold: ['#fff3a0', '#ffc61a', '#d98200'], blue: ['#9cc4ff', '#3f7cf0', '#1d3fa8'], green: ['#a8efb4', '#35b558', '#167236'], navy: ['#7d86c9', '#343c80', '#151a45'], cream: ['#ffffff', '#fbeccb', '#d3b47c'] };
  const defs = Object.entries(hues).map(([k, [a, b, c]]) => `<radialGradient id="g-${k}" cx=".35" cy=".25" r=".85"><stop stop-color="${a}"/><stop offset=".55" stop-color="${b}"/><stop offset="1" stop-color="${c}"/></radialGradient>`).join('');
  const f = k => `url(#g-${k})`;
  // Puffy shape: a fat rounded outline in the same colour as the fill.
  const puff = (d, k, w = 10) => `<path d="${d}" fill="${f(k)}" stroke="${f(k)}" stroke-width="${w}" stroke-linejoin="round" stroke-linecap="round"/>`;
  const gloss = (x, y, rx, ry, a = -25) => `<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" transform="rotate(${a} ${x} ${y})" fill="#fff" opacity=".6"/>`;
  const rect = (x, y, w, h, k, r = h / 2.5) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="${f(k)}"/>`;
  const item = (x, y, a, art) => `<g transform="translate(${x} ${y}) rotate(${a})"><g class="bit" filter="url(#sh)">${art}</g></g>`;
  const book = k => rect(-62, -17, 124, 34, k, 12) + rect(-52, -7, 112, 17, 'cream', 6) + gloss(-30, -12, 24, 3, 0);
  box.innerHTML = `<svg viewBox="0 0 340 210"><defs>${defs}<filter id="sh" x="-30%" y="-30%" width="160%" height="170%"><feDropShadow dy="5" stdDeviation="4" flood-color="#1c2140" flood-opacity=".28"/></filter></defs>` +
    item(92, 184, -4, book('red')) +
    item(236, 180, 9, book('green')) +
    item(104, 146, 8, book('blue')) +
    // lightbulb, tipped over
    item(288, 134, 38, `<circle r="28" fill="${f('gold')}"/>${rect(-13, 22, 26, 22, 'navy', 6)}${gloss(-10, -12, 9, 6)}`) +
    // rolled degree
    item(205, 147, -17, rect(-54, -17, 108, 34, 'cream', 17) + rect(-9, -20, 18, 40, 'red', 6) + gloss(-30, -8, 16, 4, 0)) +
    // graduation cap on top of the pile
    item(105, 92, -15, puff('M-30 8v18q30 17 60 0V8z', 'navy') + puff('M0-28 58-3 0 22-58-3z', 'navy', 12) + `<path d="M0-3h44v30" fill="none" stroke="${f('gold')}" stroke-width="6" stroke-linecap="round"/><circle cx="44" cy="34" r="10" fill="${f('gold')}"/>` + gloss(-24, -10, 18, 5)) +
    // pencil leaning across
    item(225, 108, 24, rect(-58, -12, 96, 24, 'gold', 6) + puff('M38-9 62 0 38 9z', 'cream', 5) + puff('M55-3 62 0 55 3z', 'navy', 3) + rect(-74, -12, 22, 24, 'red', 9) + gloss(-24, -6, 26, 3, 0)) +
    // apple and star
    item(178, 100, 12, puff('M0-13C16-24 31-9 23 9 17 25 7 22 0 19-7 22-17 25-23 9-31-9-16-24 0-13z', 'red', 8) + puff('M2-22q4-13 16-11-3 12-16 11z', 'green', 4) + gloss(-13, -7, 7, 5)) +
    item(262, 68, 16, puff('M0-25 7-9 25-7 12 5 15 23 0 14-15 23-12 5-25-7-7-9z', 'gold', 12) + gloss(-6, -9, 6, 4)) +
    '</svg>';
}

// ---------- guided tour (demo only): starts on the student page and follows one student into the CRM ----------
// Each step: page, title, what is happening, what to do, why it matters.
const TOUR = [
  ['apply', 'A student enquires', 'This is the public enquiry page, with no login. We have filled in a made-up student and confirmed the number with a 6-digit code (shown on screen, as this demo sends no SMS).', 'Look over the form. Next step sends it.', 'The code stops someone enquiring with a stranger’s number, and consent is saved with the time.'],
  ['apply', 'The enquiry arrives', 'The CRM saves the student, encrypts the number and hands the enquiry to a counsellor automatically.', 'Type a question in the box and press Send. You are the student.', 'Nobody had to copy a number into a spreadsheet or a personal phone.'],
  ['office', 'Now you are the counsellor', 'We have signed in as the counsellor who got your enquiry. Your student is in the work queue.', 'Find “Tour Student” (shown as Tour S.) in the list.', 'Sign-in needed an approved device, a password and a 6-digit code. The office network is simulated here.'],
  ['office', 'The number is hidden', 'This is the student’s own page, with every channel on one timeline.', 'Look at the number beside the call buttons.', 'The counsellor can call and message, but never sees the full number, so it cannot be taken away.'],
  ['office', 'A reply on another channel', 'Web chat, WhatsApp, SMS and email all land in the same place.', 'Press Demo reply to make an SMS arrive from the student.', 'One timeline means nothing gets lost between apps. These channels are simulated.'],
  ['office', 'Try to leak a number', 'The counsellor now tries to move the student to a personal phone. A number is typed in the reply box.', 'Press Send and watch it get refused.', 'The message guard holds it and tells the team lead.'],
  ['office', 'After the call', 'Every call ends with an outcome and a next follow-up.', 'Choose what happened and save it.', 'Due follow-ups jump to the top of the queue, so no student is forgotten.'],
  ['office', 'The boss finds out', 'We have switched to the team lead or manager.', 'Read the blocked message waiting in the alerts.', 'Attempts to take students elsewhere are seen, not silently dropped.'],
  ['office', 'Try to steal the data', 'Back as the counsellor, on the Security test.', 'Press “Attempt all”. Every attempt is a real request to the server.', 'This is the proof: the server answers each one. Cost: about ₹98 per counsellor per month.'],
];
const tourStore = {
  get: k => { try { return localStorage.getItem(k); } catch { return null; } },
  set: (k, v) => { try { localStorage.setItem(k, v); } catch {} },
};
const until = async (test, tries = 150) => { for (let i = 0; i < tries; i++) { const v = test(); if (v) return v; await new Promise(ok => setTimeout(ok, 100)); } throw new Error('That screen did not open. Press the step again.'); };
// runs: for this page's steps, [how to set the screen up, what to light up]. Returns the on/off switch.
function guidedTour(page, runs, toast) {
  const box = document.createElement('aside');
  box.id = 'tour'; box.setAttribute('aria-label', 'Guided tour');
  const sw = document.createElement('button');
  sw.type = 'button'; sw.id = 'tourmode'; sw.setAttribute('role', 'switch'); sw.innerHTML = 'Tour mode <i aria-hidden="true"></i>';
  document.body.append(box, sw);
  let at = -1, open = tourStore.get('tour') !== 'off', busy = false, mini = false;
  const saved = Number(tourStore.get('tourAt') ?? -1);
  const dim = () => document.querySelectorAll('.tour-glow').forEach(e => e.classList.remove('tour-glow'));
  const glow = async find => {
    dim(); if (!find) return;
    const el = await until(() => typeof find === 'string' ? document.querySelector(find) : find(), 50).catch(() => null);
    if (!el || !open) return;
    el.classList.add('tour-glow'); el.scrollIntoView({ block: 'center', behavior: matchMedia('(prefers-reduced-motion:reduce)').matches ? 'auto' : 'smooth' });
  };
  const show = async i => {
    if (busy) return;
    mini = false;
    tourStore.set('tourAt', i);
    if (i < 0) { at = -1; dim(); return draw(); }
    if (TOUR[i][0] !== page) return location.assign(TOUR[i][0] === 'apply' ? '/apply' : '/');
    // Fade out, change the words and the screen behind, then fade both back in.
    busy = true; dim();
    box.querySelectorAll('button').forEach(b => b.disabled = true);
    box.classList.add('swap'); document.body.classList.add('tour-moving');
    await new Promise(ok => setTimeout(ok, 180));
    at = i; draw(); box.classList.add('swap'); box.offsetWidth; box.classList.remove('swap');
    let problem;
    try { await runs[i][0](); } catch (x) { problem = x; }
    busy = false; draw(); document.body.classList.remove('tour-moving');
    if (problem) return toast(problem.message);
    await glow(runs[i][1]);
  };
  const setMode = on => { mini = false; open = on; if (!on) dim(); tourStore.set('tour', on ? 'on' : 'off'); draw(); };
  const draw = () => {
    box.hidden = !open; sw.setAttribute('aria-checked', open);
    box.classList.toggle('mini', mini);
    const button = (cls, to, label) => `<button type="button" class="${cls}" data-t="${to}">${label}</button>`;
    if (mini) box.innerHTML = at < 0 ? `<span><small>Tour</small>Follow one student</span>${button('quiet', 'grow', 'Open')}`
      : `${button('quiet', at - 1, '←')}<span><small>Step ${at + 1} of ${TOUR.length}</small>${TOUR[at][1]}</span>${button('quiet', 'grow', 'Read')}${button('go', at + 1 < TOUR.length ? at + 1 : 'end', at + 1 < TOUR.length ? '→' : 'Finish')}`;
    else if (at < 0) box.innerHTML = `<p class="eyebrow">✦ Tour mode</p><h2>Follow one student</h2><p>You start as a student sending an enquiry, then see it reach the counsellor, the team lead and the security test. ${TOUR.length} steps.</p><div class="tour-acts">${button('go', 'start', 'Start at the enquiry page')}${saved >= 0 && saved < TOUR.length ? button('quiet', saved, `Resume step ${saved + 1}`) : ''}${button('quiet', 'mini', 'Explore on my own')}</div>`;
    else {
      const [, title, what, todo, why] = TOUR[at];
      box.innerHTML = `<div class="tour-top"><p class="eyebrow">✦ Step ${at + 1} of ${TOUR.length}</p><button type="button" class="min" data-t="shut" aria-label="Turn tour mode off">×</button></div><h2>${title}</h2>
        <p>${what}</p><p class="turn"><b>Your turn</b> ${todo}</p><p class="why-it"><b>Why it matters</b> ${why}</p>
        <div class="tour-dots">${TOUR.map((s, i) => `<button type="button" data-t="${i}" aria-label="Step ${i + 1}: ${s[1]}" aria-current="${i === at}"></button>`).join('')}</div>
        <div class="tour-acts">${button('go wide', 'mini', 'Try it now')}${button('quiet', at - 1, at ? '← Previous step' : '← Back')}${button('quiet next', at + 1 < TOUR.length ? at + 1 : 'end', at + 1 < TOUR.length ? 'Next step →' : 'Finish')}</div>`;
    }
    if (busy) box.querySelectorAll('button').forEach(b => b.disabled = true);
    box.querySelectorAll('[data-t]').forEach(b => b.onclick = () => {
      const t = b.dataset.t;
      if (t === 'start') { tourStore.set('tourWho', ''); return show(0); }
      if (t === 'end') { at = -1; tourStore.set('tourAt', -1); return setMode(false); }
      if (t === 'shut') return setMode(false);
      if (t === 'mini' || t === 'grow') { mini = t === 'mini'; return draw(); }
      show(Number(t));
    });
  };
  sw.onclick = () => setMode(!open);
  // Touching the page means exploring: the card steps aside, and the click still goes through.
  document.addEventListener('pointerdown', e => {
    if (open && !mini && !busy && !box.contains(e.target) && !sw.contains(e.target)) { mini = true; draw(); }
  }, true);
  draw();
  if (open && saved >= 0 && TOUR[saved]?.[0] === page) show(saved);
  return sw;
}

// ---------- office ----------
function officePage() {
const $ = s => document.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const NAMES = { call: 'Call', whatsapp: 'WhatsApp', sms: 'SMS', email: 'Email', webchat: 'Web chat', video: 'Video', walkin: 'Walk-in' };
let me = null, demo = false, device = null, lock;

function toast(t) { const e = $('#toast'); e.textContent = t; e.style.display = 'block'; clearTimeout(e.t); e.t = setTimeout(() => e.style.display = 'none', 4500); }

// ---- device key: private half is non-extractable and never leaves this browser ----
function store(mode, fn) {
  return new Promise((ok, no) => {
    const open = indexedDB.open('educrm', 1);
    open.onupgradeneeded = () => open.result.createObjectStore('k');
    open.onerror = () => no(open.error);
    open.onsuccess = () => { const q = fn(open.result.transaction('k', mode).objectStore('k')); q.onsuccess = () => ok(q.result); q.onerror = () => no(q.error); };
  });
}
const b64 = b => btoa(String.fromCharCode(...new Uint8Array(b)));
const hex = b => [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, '0')).join('');
async function signHeaders(method, path, body, key, id) {
  const ts = String(Date.now()), nonce = crypto.randomUUID();
  const hash = hex(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(body)));
  const sig = await crypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, key, new TextEncoder().encode([method, path, ts, nonce, hash].join('\n')));
  return { 'x-device': id, 'x-ts': ts, 'x-nonce': nonce, 'x-sig': b64(sig) };
}
async function api(method, path, data, extra = {}) {
  const body = data ? JSON.stringify(data) : '';
  const headers = { ...(device ? await signHeaders(method, path, body, device.key, device.id) : {}), ...extra };
  const r = await fetch(path, { method, headers, body: body || undefined });
  const j = await r.json();
  if (!r.ok) { const e = new Error(j.error); e.status = r.status; throw e; }
  return j;
}
async function enrol() {
  let pair = await store('readonly', s => s.get('pair'));
  if (!pair) { pair = await crypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, false, ['sign']); await store('readwrite', s => s.put(pair, 'pair')); }
  const jwk = await crypto.subtle.exportKey('jwk', pair.publicKey);
  const r = await fetch('/api/device', { method: 'POST', body: JSON.stringify({ jwk, label: navigator.platform || 'Browser' }) });
  const j = await r.json();
  if (!r.ok) throw new Error(j.error);
  device = { id: j.id, key: pair.privateKey };
  return j.approved;
}

// ---- screens ----
const app = () => $('#app');
const initials = n => esc(n.split(' ').map(w => w[0]).join('').slice(0, 2));
const chip = c => `<span class="chip ch-${c}">${NAMES[c]}</span>`;
let channelView = { id: null, channel: 'all' };
const usedChips = s => ['all', ...new Set([...s.events].reverse().map(e => e.channel))]
  .map(c => `<button type="button" class="chip ${c === 'all' ? 'every' : 'ch-' + c}" data-channel="${c}" aria-pressed="${c === channelView.channel}">${c === 'all' ? 'All channels' : NAMES[c]}</button>`).join('');
// After an action, do not leave its result hidden behind a filter for another channel.
const reveal = channel => { if (channelView.channel !== 'all' && channelView.channel !== channel) $('[data-channel="all"]')?.click(); };
// The two checks behind the sign-in status line. In demo mode, adding ?outside to the address acts as a visitor from outside the office.
async function deviceStatus() {
  const pair = await store('readonly', s => s.get('pair'));
  const jwk = pair && await crypto.subtle.exportKey('jwk', pair.publicKey);
  const headers = demo && location.search.includes('outside') ? { 'x-demo-outside': '1' } : {};
  return (await fetch('/api/status', { method: 'POST', headers, body: JSON.stringify({ jwk }) })).json();
}
const home = () => !me ? 'today' : me.role === 'admin' ? 'admin' : me.role === 'counsellor' ? 'today' : 'team';
// The Tour mode switch sits in the menu when signed in, and in the top corner on the sign-in screen.
let tourSwitch;
const placeSwitch = () => { if (tourSwitch) (me ? $('#nav') : document.body).append(tourSwitch); };
function chrome() {
  document.body.classList.toggle('kiosk', !!me?.kiosk);
  const links = !me || me.kiosk ? '' : me.role === 'admin' ? '<a href="#admin">Devices</a>' :
    (me.role !== 'counsellor' ? '<a href="#team">Team</a>' : '') + '<a href="#today">Today</a><a href="#walkin">Walk-in</a>';
  const security = demo && !me?.kiosk ? '<a href="#break">Security test</a>' : '';
  $('#nav').innerHTML = me && !me.kiosk ? `<b>EduCRM</b>${links}${security}<span class="sess" title="This device is approved and every view is logged">Secured · ${esc(device.id.slice(0, 6))}</span><a href="#out">Sign out ${esc(me.name)}</a>` : '';
  document.querySelectorAll('#nav a').forEach(l => l.classList.toggle('on', l.getAttribute('href') === (/^#m\d+$/.test(location.hash) ? '#team' : location.hash || '#' + home())));
  $('#mark').textContent = '';
  placeSwitch();
}
async function login() {
  endLive(); me = null; chrome();
  // From outside the office the server refuses to register the device; the status line says why.
  await enrol().catch(() => {});
  const got = await deviceStatus().catch(() => ({}));
  const checks = [
    ['Office network', !!got.office, demo ? 'Connected (simulated in this demo)' : 'Connected from the office', 'Connect to the office network, then check again.'],
    ['Authorised device', !!got.device, 'This computer is approved', device ? `Ask your admin to approve device ${device.id}.` : 'Ask your admin to approve this computer.']
  ];
  const passed = checks.filter(c => c[1]).length;
  const [tone, summary] = [['red', 'Both checks failed'], ['orange', 'One of two checks passed'], ['green', 'Both checks passed']][passed];
  const cap = u => u[0].toUpperCase() + u.slice(1);
  const roles = { amit: 'Counsellor', lead: 'Team lead', manager: 'Manager', admin: 'Admin' };
  const off = passed < 2 ? 'disabled' : '';
  app().innerHTML = `<div class="gate"><form class="form ${tone}" id="f">
    <button type="button" id="info" aria-label="Show sign-in checks" aria-expanded="false" aria-controls="checks"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M12 11v5.5M12 7.6v.1"/></svg></button>
    <div id="checks" hidden><ul>${checks.map(([name, ok, yes, no]) => `<li class="${ok ? 'pass' : 'fail'}"><i aria-hidden="true">${ok ? '✓' : '✕'}</i><span><b>${name}: ${ok ? 'passed' : 'not passed'}</b><small>${esc(ok ? yes : no)}</small></span></li>`).join('')}</ul></div>
    <h1 class="lockup"><img src="/logo.svg" alt="">EduCRM</h1><h2>Sign in to your account</h2>
    <p class="light" role="status">${summary}</p>
    <label>Username<input name="username" autocomplete="off" required ${off} value="${demo ? 'Amit' : ''}"></label><label>Password<span class="pwrap"><input name="password" type="password" autocomplete="current-password" required ${off} value="${demo ? 'demo-pass-2026' : ''}"><button type="button" id="eye" aria-label="Show password" aria-pressed="false" ${off}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M2.5 12S6 5.5 12 5.5 21.500 12 21.500 12 18 18.500 12 18.500 2.500 12 2.500 12Z"/><circle cx="12" cy="12" r="3"/><path class="slash" d="M4 4l16 16"/></svg></button></span></label><button class="full" ${off}>Sign in</button>
    ${passed < 2 ? `<button type="button" class="o full" id="ok">${demo && got.office && device ? 'Approve this device (demo)' : 'Check again'}</button>` : ''}</form>
    <p class="foot">For office staff. Every sign in is logged.</p>
    ${demo ? `<div class="accts" role="group" aria-label="Demo accounts"><span>Demo accounts</span>${Object.entries(roles).map(([u, r]) => `<button type="button" data-u="${u}" aria-pressed="${u === 'amit'}">${r}</button>`).join('')}</div>` : ''}
    <p class="student"><a href="/apply" target="_blank" rel="noopener">Open the student page ↗</a></p></div>`;
  $('#info').onclick = () => { const box = $('#checks'); box.hidden = !box.hidden; $('#info').setAttribute('aria-expanded', !box.hidden); };
  const reveal = show => { $('[name=password]').type = show ? 'text' : 'password'; $('#eye').setAttribute('aria-pressed', show); $('#eye').setAttribute('aria-label', show ? 'Hide password' : 'Show password'); };
  $('#eye').onclick = () => reveal($('[name=password]').type === 'password');
  if ($('#ok')) $('#ok').onclick = async () => {
    if (demo && got.office && device) await api('POST', '/api/device/demo-approve', { id: device.id }).catch(x => toast(x.message));
    login();
  };
  document.querySelectorAll('[data-u]').forEach(b => b.onclick = () => {
    $('#step')?.remove();
    reveal(false);
    $('#f').querySelectorAll('label').forEach(l => l.hidden = false);
    $('#f button.full').textContent = 'Sign in';
    document.querySelectorAll('[data-u]').forEach(x => x.setAttribute('aria-pressed', x === b));
    $('[name=username]').value = cap(b.dataset.u);
  });
  $('#f').onsubmit = async e => {
    e.preventDefault();
    try {
      const r = await api('POST', '/api/login', Object.fromEntries(new FormData(e.target)));
      if (r.needCode) return askCode(r);
      me = r; today.total = undefined; location.hash = home(); route();
    } catch (x) { toast(x.message); }
  };
}
// Second step: the password alone does not sign anyone in.
function askCode(r) {
  const form = $('#f');
  form.querySelectorAll('label').forEach(l => l.hidden = true);
  form.querySelector('button.full').textContent = 'Verify';
  $('#step')?.remove();
  form.querySelector('button.full').insertAdjacentHTML('beforebegin', `<div id="step">${r.setup ? `<p class="hint">First sign in: add this key to your authenticator app.<b class="setup">${esc(r.setup.match(/.{1,4}/g).join(' '))}</b></p>` : ''}
    <label>6-digit code<input name="code" inputmode="numeric" autocomplete="one-time-code" maxlength="6" required value="${esc(r.demoCode || '')}"></label>
    <p class="hint">${r.demoCode ? 'Filled in for the demo.' : 'From your authenticator app.'}</p></div>`);
  form.querySelector('[name=code]').focus();
}
const view = { tab: 'all', stage: 'All', q: '', from: 0 };
const TABS = { reply: 'Reply now', due: 'Follow-ups due', new: 'New', all: 'All' };
const when = iso => new Date(iso).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' });
async function today() {
  clearTimeout(today.timer);
  const hour = new Date().getHours();
  app().innerHTML = `<div class="head"><div><p class="k">${new Date().toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long' })}</p><h1 id="live">Good ${hour < 12 ? 'morning' : hour < 17 ? 'afternoon' : 'evening'}, ${esc(me.name)}.</h1></div><a class="btn" href="#walkin">+ Add walk-in</a></div>
    <div class="tabs" id="tabs"></div><div id="up"></div>
    <div class="tile list"><div class="bar"><div class="pills" role="group" aria-label="Filter by stage">${['All', ...STAGE_LIST].map(x => `<button type="button" data-filter="${x}" aria-pressed="${x === view.stage}">${x}</button>`).join('')}</div><input id="q" autocomplete="off" aria-label="Search students by name" placeholder="Search by name" value="${esc(view.q)}"></div>
    <div class="cols" aria-hidden="true"><span>Student</span><span>Latest message</span><span>Channel</span><span>Number</span><span>Stage</span></div><div id="rows"></div></div>`;
  let typing;
  $('#q').oninput = e => { view.q = e.target.value; view.from = 0; clearTimeout(typing); typing = setTimeout(queue, 300); };
  document.querySelectorAll('[data-filter]').forEach(b => b.onclick = () => {
    view.stage = b.dataset.filter; view.from = 0;
    document.querySelectorAll('[data-filter]').forEach(x => x.setAttribute('aria-pressed', x === b));
    queue().catch(x => toast(x.message));
  });
  await queue();
}
// The queue is split by what each student needs, most urgent first.
const GROUPS = ['Follow-up due', 'Waiting for your reply', 'New enquiries', 'Replied, awaiting them', 'Gone quiet', 'Follow-up booked', 'Admitted'];
const groupOf = s => s.action.due ? 0 : s.action.waiting ? (s.stage === 'New' ? 2 : 1) : s.stage === 'Admitted' ? 6 : s.followup ? 5 : s.stage === 'New' ? 2 : s.action.days < 2 ? 3 : 4;
const span = iso => {
  const m = Math.max(1, Math.round((Date.now() - Date.parse(iso)) / 60000));
  const [n, unit] = m < 60 ? [m, 'minute'] : m < 2880 ? [Math.round(m / 60), 'hour'] : [Math.round(m / 1440), 'day'];
  return `${n} ${unit}${n === 1 ? '' : 's'}`;
};
// The last thing said on either side. The counsellor's own words are coloured, so an answered student does not look ignored.
const said = m => m.direction === 'out' ? `<span class="mine">${esc(m.body)}</span>` : esc(m.body);
const brief = iso => span(iso).replace(/ minutes?/, ' min').replace(/ hours?/, ' hr');
// The banner says why this student is first: the most overdue follow-up, otherwise the longest wait.
const startHere = s => {
  const due = s.action.due;
  return `<div class="up ${due ? 'late' : 'wait'}"><span class="av">${initials(s.name)}</span><div><p class="k">Start here</p><h2>${esc(s.name)} <span class="why-first">${due ? brief(s.action.since) + ' overdue' : 'Waiting ' + brief(s.action.since)}</span></h2>
    ${s.last ? `<p class="line ${s.last.direction === 'out' ? 'mine' : 'theirs'}">${esc(s.last.body)}</p>` : ''}</div><a class="btn" href="#s${s.id}">${due ? 'Follow up' : 'Reply'}</a></div>`;
};
async function queue(auto) {
  clearTimeout(today.timer);
  if (!$('#rows')) return;
  const { students, total, counts, from } = await api('GET', `/api/students?tab=${view.tab}&stage=${view.stage}&from=${view.from}&q=${encodeURIComponent(view.q)}`, null, auto === true ? { 'x-poll': '1' } : {});
  if (!$('#rows')) return;
  if (today.total !== undefined && counts.all > today.total) toast('A new enquiry has arrived');
  today.total = counts.all;
  $('#tabs').innerHTML = Object.entries(TABS).map(([k, t]) => `<button data-tab="${k}" class="${k === view.tab ? 'on' : ''}"><span>${t}</span><b>${counts[k]}</b></button>`).join('');
  // The most urgent student, so there is never a question of where to start.
  const first = view.tab !== 'new' && view.stage === 'All' && !view.q && !from ? students.find(s => s.action.waiting || s.action.due) : null;
  $('#up').innerHTML = first ? startHere(first) : '';
  const sorted = [...students].sort((a, b) => groupOf(a) - groupOf(b));
  const heading = (s, i) => i && groupOf(sorted[i - 1]) === groupOf(s) ? '' : `<h3 class="group g${groupOf(s)}">${GROUPS[groupOf(s)]}<span>${sorted.filter(x => groupOf(x) === groupOf(s)).length}</span></h3>`;
  $('#rows').innerHTML = (sorted.map((s, i) => `${heading(s, i)}<a class="row" href="#s${s.id}"><span class="who"><span class="av">${initials(s.name)}</span><span><b>${esc(s.name)}</b><small>${esc(s.course)} · ${esc(s.source)}</small></span></span><span class="said"><span>${s.last ? said(s.last) : 'No messages yet'}</span><small>${s.last ? span(s.last.at) + ' ago' : ''}${s.followup && !s.action.due ? ' · follow-up ' + when(s.followup) : ''}</small></span>${chip(s.action.channel)}<span class="g">${esc(s.contacts[0]?.masked)}</span><span class="kicker">${esc(s.stage)}</span></a>`).join('') || `<p class="g empty">${view.stage === 'All' ? 'Nothing here. You are up to date.' : `No ${view.stage} students in this view.`}</p>`)
    + (total > 20 ? `<div class="pager"><button class="o" id="prev" ${from ? '' : 'disabled'}>Previous</button><span class="g">${from + 1} to ${from + students.length} of ${total}</span><button class="o" id="next" ${from + 20 < total ? '' : 'disabled'}>Next</button></div>` : '');
  view.from = from;
  const turn = by => { view.from = Math.max(0, from + by); queue().catch(x => toast(x.message)); };
  if ($('#prev')) { $('#prev').onclick = () => turn(-20); $('#next').onclick = () => turn(20); }
  document.querySelectorAll('[data-tab]').forEach(b => b.onclick = () => { view.tab = b.dataset.tab; view.from = 0; queue().catch(x => toast(x.message)); });
  today.timer = setTimeout(() => { if (me && $('#rows')) queue(true).catch(x => { if (x.status === 401) login(); }); }, 8000);
}
const PARENTS = ['Mother', 'Father', 'Guardian'];
const STAGE_LIST = ['New', 'Contacted', 'Interested', 'Applied', 'Admitted'];
let undo = null;
const threadHtml = s => s.events.filter(e => channelView.channel === 'all' || e.channel === channelView.channel).reverse().map(e => `<div class="msg ${e.direction} ch-${e.channel}"><small>${e.direction === 'note' ? 'Call note' : e.direction === 'repeat' ? 'Repeat enquiry' : NAMES[e.channel]} · ${when(e.at)}${e.simulated ? ' · simulated' : ''}</small>${esc(e.body)}</div>`).join('');
const fact = (k, v) => v ? `<dt>${k}</dt><dd>${v}</dd>` : '';
const nextHtml = s => `<p class="k">Next step</p><h2>${esc(s.action.reason)}</h2>
  ${s.contacts.map(c => `<div class="num"><span><b>${esc(c.masked)}</b><small>${PARENTS.includes(c.label) ? `${c.label}’s number` : esc(c.label)}</small></span><button class="o" data-call="${c.id}">Headset call (simulated)</button></div>
  ${c.label === 'Primary' ? '' : `<label class="whose">Whose number is this?<select data-relation="${c.id}"><option value="">Not a parent</option>${PARENTS.map(p => `<option ${p === c.label ? 'selected' : ''}>${p}</option>`).join('')}</select></label>`}`).join('')}
  <div class="calls"><button id="voice">Voice call</button><button id="video" class="o">Video call</button></div>
  <dl>${fact('Course', esc(s.course))}${fact('Universities', esc(s.university))}${fact('Best time', esc(s.action.when))}${fact('Language', esc(s.language))}${fact('Messages on', s.preferred && NAMES[s.preferred])}${fact('Email', esc(s.email))}${fact('Source', esc(s.source))}${fact('Consent', s.consent ? `${esc(s.consent.via)}, ${when(s.consent.at)}` : 'None on record')}</dl>`;
async function startCall(id, kind) {
  const url = `/api/students/${id}/live`;
  let callId;
  try {
    const c = await openLive(kind, () => { if (callId) api('POST', url, { end: true, id: callId }).catch(() => {}); });
    await c.pc.setLocalDescription(await c.pc.createOffer());
    await gathered(c.pc);
    if (live !== c) return;
    callId = (await api('POST', url, { kind, offer: c.pc.localDescription.sdp })).id;
    if (live !== c) return api('POST', url, { end: true, id: callId });
    c.box.querySelector('.state').textContent = 'Ringing the student page…';
    let answered = false;
    c.timer = setInterval(async () => {
      const r = await api('GET', url).catch(() => null);
      if (!r || live !== c) return;
      if (r.id !== callId) { toast(answered ? 'Call ended' : 'No answer'); return endLive(false); }
      if (r.answer && !answered) { answered = true; await c.pc.setRemoteDescription({ type: 'answer', sdp: r.answer }); }
    }, 2000);
  } catch (x) { endLive(); toast(x.message); }
}
async function student(id) {
  const s = await api('GET', `/api/students/${id}`);
  if (channelView.id !== id) channelView = { id, channel: 'all' };
  let latest = s;
  const at = STAGE_LIST.indexOf(s.stage);
  // "Tomorrow" opens at the start of the slot the student chose; 10 AM if they chose none.
  const slot = /^(\d+) (AM|PM)/.exec(s.action.when || '');
  const callHour = slot ? Number(slot[1]) % 12 + (slot[2] === 'PM' ? 12 : 0) : 10;
  const drafts = [s.action.when ? `Hello! I am your admission counsellor. I will call you between ${s.action.when.replace(' to ', ' and ')}, the time you chose.` : 'Hello! I am your admission counsellor. How can I help you today?', `Sharing details of the ${s.course} course. Do you have any questions?`, 'A reminder to complete your application this week.'];
  const channels = ['webchat', 'whatsapp', 'sms', 'email'];
  app().innerHTML = `<a class="back" href="#today">‹ Work queue</a>
  <header class="tile shead"><div class="who"><span class="av big-av">${initials(s.name)}</span><div><h1>${esc(s.name)}</h1><div class="chips" id="used">${usedChips(s)}</div></div></div>
    <div class="steps" aria-label="Admission stage">${STAGE_LIST.map((x, i) => `<button data-stage="${x}" class="${i <= at ? 'on' : ''}" ${x === s.stage ? 'aria-current="step"' : ''}>${x}</button>`).join('')}</div></header>
  <div class="ask"><div id="confirm" role="alert"></div>${undo?.id === id && undo.to === s.stage ? `<button class="o" id="undo">Undo: back to ${esc(undo.from)}</button>` : ''}</div>
  <div class="work">
  <section class="tile talk"><div id="thread">${threadHtml(s)}</div>
    <div class="reply"><div class="drafts">${['Say hello', 'Course details', 'Apply reminder'].map((t, i) => `<button type="button" data-draft="${i}">${t}</button>`).join('')}</div>
    <textarea id="text" rows="3" aria-label="Your reply" aria-describedby="why" placeholder="Write your reply"></textarea><div id="why" class="why" role="alert"></div>
    <div class="sendbar"><label>Reply on<select id="ch">${channels.map(c => `<option value="${c}" ${c === s.action.replyOn ? 'selected' : ''}>${NAMES[c]}</option>`).join('')}</select></label>${demo ? '<button class="o" id="sim">Demo reply</button>' : ''}<button id="send">Send</button></div></div></section>
  <aside>
    <div class="tile" id="next">${nextHtml(s)}</div>
    <div class="tile"><p class="k">After the call</p><label>What happened<select id="outcome"><option value="">Choose one</option><option value="connected">Connected</option><option value="no_answer">No answer</option><option value="call_back">Call back</option></select></label>
      <label>Short note<textarea id="note" rows="2" maxlength="300" aria-describedby="whyNote"></textarea></label><div id="whyNote" class="why" role="alert"></div><button id="save">Save outcome</button></div>
    <div class="tile"><p class="k">Follow-up</p>${s.followup ? `<p><b>${when(s.followup)}</b></p>` : ''}<div class="drafts"><button type="button" data-in="1">In 1 hour</button><button type="button" data-in="tomorrow">Tomorrow ${slot ? `${slot[1]} ${slot[2]}` : '10 AM'}</button></div><label>Date and time<input type="datetime-local" id="fu"></label><button id="setfu">Schedule</button>${s.followup ? '<button class="o" id="clearfu">Clear</button>' : ''}</div>
    ${s.counsellors ? `<div class="tile"><p class="k">Assign counsellor</p><label>Counsellor<select id="owner">${s.counsellors.map(c => `<option value="${c.id}" ${c.id === s.owner ? 'selected' : ''}>${esc(c.name)}</option>`).join('')}</select></label><button id="reassign">Reassign</button></div>` : ''}
    <div class="tile"><p class="k">Student chat link</p><p class="hint">Close it if the link may have been shared. It also expires on its own.</p><button class="o" id="closechat">Close chat link</button></div>
  </aside></div>`;
  $('#thread').scrollTop = $('#thread').scrollHeight;
  $('#used').onclick = e => {
    const b = e.target.closest('[data-channel]'); if (!b) return;
    channelView.channel = b.dataset.channel;
    $('#used').querySelectorAll('[data-channel]').forEach(x => x.setAttribute('aria-pressed', x === b));
    $('#thread').innerHTML = threadHtml(latest); $('#thread').scrollTop = $('#thread').scrollHeight;
  };
  $('#closechat').onclick = () => { if (confirm('Close this link? The student will not be able to open the web chat with it again.')) act('closechat', {}, 'Chat link closed'); };
  if ($('#reassign')) $('#reassign').onclick = () => act('reassign', { owner: Number($('#owner').value) }, 'Student reassigned');
  document.querySelectorAll('[data-draft]').forEach(b => b.onclick = () => { $('#text').value = drafts[b.dataset.draft]; $('#why').textContent = ''; $('#text').focus(); });
  // Quick follow-up times fill the box; Schedule still has to be pressed.
  document.querySelectorAll('[data-in]').forEach(b => b.onclick = () => {
    const d = new Date();
    if (b.dataset.in === 'tomorrow') { d.setDate(d.getDate() + 1); d.setHours(callHour, 0); } else d.setHours(d.getHours() + 1);
    $('#fu').value = new Date(d - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
  });
  let chosen = false;
  // Redraw after an action, keeping anything typed but not yet submitted.
  const redraw = async (done = []) => {
    const keep = ['text', 'note', 'outcome', 'fu', ...(chosen ? ['ch'] : [])].filter(k => !done.includes(k));
    const held = keep.map(k => [k, $('#' + k)?.value]);
    const picked = chosen;
    const set = await student(id);
    held.forEach(([k, v]) => { if (v && $('#' + k)) $('#' + k).value = v; });
    if (picked) set();
  };
  const act = async (path, data, ok, { why, done } = {}) => {
    try { await api('POST', `/api/students/${id}/${path}`, data); if (ok) toast(ok); await redraw(done); return true; }
    catch (x) { if (why && $(why)) $(why).textContent = x.message; else toast(x.message); return false; }
  };
  const bindNext = () => {
    document.querySelectorAll('[data-call]').forEach(b => b.onclick = async () => { if (await act('call', { contact: b.dataset.call }, 'Headset call started (simulated). Record the outcome when you finish.')) reveal('call'); });
    document.querySelectorAll('[data-relation]').forEach(b => b.onchange = async () => {
      const relation = b.value, before = [...b.options].findIndex(o => o.defaultSelected);
      if (relation && !confirm(`Save this as the ${relation.toLowerCase()}’s number? Do this only if the student said it is, and that you may call it.`)) return void (b.selectedIndex = Math.max(0, before));
      await act('relation', { contact: b.dataset.relation, relation }, relation ? `Saved as ${relation.toLowerCase()}’s number` : 'Saved');
    });
    $('#voice').onclick = () => startCall(id, 'call');
    $('#video').onclick = () => startCall(id, 'video');
  };
  // New activity: replace only the timeline and next step, so typing and the cursor are untouched.
  const refresh = async () => {
    const fresh = await api('GET', `/api/students/${id}`, null, { 'x-poll': '1' });
    if (location.hash !== '#s' + id) return;
    latest = fresh;
    const box = $('#thread'), atEnd = box.scrollHeight - box.scrollTop - box.clientHeight < 60;
    $('#used').innerHTML = usedChips(fresh);
    box.innerHTML = threadHtml(fresh); if (atEnd) box.scrollTop = box.scrollHeight;
    $('#next').innerHTML = nextHtml(fresh); bindNext();
    if (!chosen && !$('#text').value) $('#ch').value = fresh.action.replyOn;
    else if ($('#ch').value !== fresh.action.replyOn) toast(`The student's latest message is on ${NAMES[fresh.action.replyOn]}`);
    return fresh.events.length;
  };
  const move = async (from, to) => { undo = { id, from, to }; if (!await act('stage', { stage: to }, `Stage is now ${to}`)) undo = null; };
  const iso = () => $('#fu').value ? new Date($('#fu').value).toISOString() : null;
  document.querySelectorAll('[data-stage]').forEach(b => b.onclick = () => {
    const to = b.dataset.stage;
    if (to === s.stage) return;
    $('#confirm').innerHTML = `<p>Move from <b>${esc(s.stage)}</b> to <b>${esc(to)}</b>?</p><button id="yes">Move</button><button class="o" id="no">Cancel</button>`;
    $('#yes').onclick = () => move(s.stage, to);
    $('#no').onclick = () => { $('#confirm').innerHTML = ''; };
  });
  if ($('#undo')) $('#undo').onclick = async () => { const back = undo.from; undo = null; await act('stage', { stage: back }, `Back to ${back}`); };
  bindNext();
  if (demo) $('#sim').onclick = async () => { const channel = $('#ch').value; if (await act('simulate', { channel }, 'A simulated reply arrived')) reveal(channel); };
  $('#ch').onchange = () => { chosen = true; };
  $('#text').oninput = () => { $('#why').textContent = ''; };
  $('#note').oninput = () => { $('#whyNote').textContent = ''; };
  $('#send').onclick = async () => { const channel = $('#ch').value; if (await act('send', { channel, text: $('#text').value }, 'Sent', { why: '#why', done: ['text'] })) reveal(channel); };
  $('#save').onclick = async () => { if (await act('outcome', { outcome: $('#outcome').value, note: $('#note').value, followup: $('#outcome').value === 'call_back' ? iso() : null }, 'Outcome saved', { why: '#whyNote', done: ['note', 'outcome', 'fu'] })) reveal('call'); };
  $('#outcome').onchange = e => { $('#whyNote').textContent = e.target.value === 'call_back' ? 'Pick the time under Follow-up, then save.' : ''; };
  $('#setfu').onclick = () => iso() ? act('followup', { followup: iso() }, 'Follow-up scheduled', { done: ['fu'] }) : toast('Pick a date and time');
  if ($('#clearfu')) $('#clearfu').onclick = () => act('followup', { followup: null }, 'Follow-up cleared');
  watch(id, s.events.length, refresh);
  return () => { chosen = true; };
}
function watch(id, count, refresh) {
  clearTimeout(watch.timer);
  watch.timer = setTimeout(async () => {
    if (!me || location.hash !== '#s' + id) return;
    const r = await api('GET', `/api/students/${id}/pulse`).catch(x => { if (x.status === 401) login(); return null; });
    if (!r || r.n === count) return watch(id, count, refresh);
    const n = await refresh().catch(() => undefined);
    if (n !== undefined) toast('New activity from this student');
    watch(id, n ?? count, refresh);
  }, 3000);
}
// Scrambled keypad: digit positions change for every new student.
function walkin() {
  if (!me.kiosk) {
    app().innerHTML = `<div class="form"><a class="back" href="#today">‹ Back</a><h2>Walk-in mode</h2><p class="g">Locks this screen to the visitor form. You need your password to leave.</p><button class="full" id="start">Start walk-in mode</button></div>`;
    $('#start').onclick = async () => {
      try { await api('POST', '/api/kiosk'); } catch (x) { return toast(x.message); }
      endLive(); clearTimeout(today.timer); clearTimeout(watch.timer); me.kiosk = true; $('#alerts')?.remove(); chrome(); walkin();
    };
    return;
  }
  const keys = [...'0123456789'];
  for (let i = 9; i > 0; i--) { const j = crypto.getRandomValues(new Uint32Array(1))[0] % (i + 1); [keys[i], keys[j]] = [keys[j], keys[i]]; }
  let num = '', first = null;
  app().innerHTML = `<button type="button" class="kback" id="back">‹ Back</button><div class="form walk"><h2>Welcome. Please enter your details.</h2><div class="split"><div><label>Your full name<input id="n" autocomplete="off"></label><fieldset><legend>Programme</legend><div class="picks">${OPTIONS.courses.map(v => `<label class="pick"><input type="checkbox" name="wc" value="${v}"><span>${v}</span></label>`).join('')}</div></fieldset></div>
    <div><p class="g" id="ask">Mobile number</p><div class="dots" id="d"></div><div class="pad">${keys.map(k => `<button type="button" data-k="${k}">${k}</button>`).join('')}<button type="button" data-k="del">⌫</button></div></div></div><label style="font-weight:400"><input type="checkbox" id="ok" style="width:auto"> I agree to be contacted by call, WhatsApp, SMS and email about my enquiry.</label><button id="go">Next</button></div><div class="form"><label>Staff password<input id="pw" type="password" autocomplete="off"></label><button class="o full" id="leave">Leave walk-in mode</button></div>`;
  // Back never skips the password: it takes the staff member to the box that asks for it.
  $('#back').onclick = () => { $('#pw').scrollIntoView({ behavior: 'smooth', block: 'center' }); $('#pw').focus({ preventScroll: true }); toast('Staff password needed to go back'); };
  $('#pw').onkeydown = e => { if (e.key === 'Enter') $('#leave').click(); };
  $('#leave').onclick = async () => {
    try { await api('POST', '/api/kiosk/exit', { password: $('#pw').value }); me.kiosk = false; location.hash = 'today'; route(); }
    catch (x) { if (x.status === 401) return login(); toast(x.message); }
  };
  const dots = () => $('#d').textContent = '•'.repeat(num.length);
  document.querySelectorAll('[data-k]').forEach(b => b.onclick = () => { num = b.dataset.k === 'del' ? num.slice(0, -1) : (num + b.dataset.k).slice(0, 10); dots(); });
  $('#go').onclick = async () => {
    if (!$('#n').value.trim() || num.length !== 10) return toast('Enter your name and all 10 digits');
    if (!$('#ok').checked) return toast('Please tick the box to agree to be contacted');
    if (first === null) { first = num; num = ''; dots(); $('#ask').textContent = 'Enter the number once more'; $('#go').textContent = 'Submit'; return; }
    if (first !== num) { first = null; num = ''; dots(); $('#ask').textContent = 'Numbers did not match. Mobile number'; $('#go').textContent = 'Next'; return; }
    try { const r = await api('POST', '/api/walkin', { name: $('#n').value, course: [...document.querySelectorAll('[name=wc]:checked')].map(x => x.value), phone: num, consent: true }); toast(r.duplicate ? 'Welcome back. Your visit is recorded.' : 'Thank you. A counsellor will meet you.'); walkin(); }
    catch (x) { if (x.status === 401) return login(); toast(x.message); }
  };
}
const bars = rows => { const max = Math.max(1, ...rows.map(r => r[1])); return rows.map(([name, n]) => `<div class="hbar"><span>${esc(name)}</span><i><b style="width:${n / max * 100}%"></b></i><strong>${n}</strong></div>`).join(''); };
const STAGE_NAMES = ['New', 'Contacted', 'Interested', 'Applied', 'Admitted'];
const total = (list, f) => list.reduce((n, x) => n + f(x), 0);
const flags = t => [[t.overdue, 'overdue', 'red'], [t.waiting, 'waiting', 'amber'], [t.blocked, 'blocked', 'red']].filter(f => f[0]).map(f => `<em class="${f[2]}">${f[0]} ${f[1]}</em>`).join('') || '<em class="ok">All clear</em>';
const sentRows = list => Object.keys(NAMES).map(k => [NAMES[k], total(list, t => t.sent[k] || 0)]).filter(r => r[1]);
// One colour in five strengths, so the stages read as a progression.
const SHADES = ['#d9dae4', '#b2b5c9', '#888ca9', '#555a80', '#1c2140'];
const split = (values, names) => `<span class="split-bar" role="img" aria-label="${names.map((n, i) => `${n} ${values[i]}`).join(', ')}">${values.map((v, i) => v ? `<i style="flex:${v};background:${SHADES[names === STAGE_NAMES ? i : 4 - i % 5]}" title="${names[i]}: ${v}"></i>` : '').join('')}</span>`;
// The first screen for a team lead or manager: four figures, two charts, then one line per counsellor.
async function team() {
  const d = await api('GET', '/api/dashboard');
  const sent = sentRows(d.team), students = total(d.pipeline, p => p.n), admitted = d.pipeline[4].n;
  const top = Math.max(1, ...d.pipeline.map(p => p.n)), messages = total(sent, r => r[1]);
  const figure = (label, n, note, alarm) => `<div><p>${label}</p><b class="${alarm && n ? 'alarm' : ''}">${n}</b><small>${note}</small></div>`;
  const num = (n, label, alarm) => `<span class="num ${alarm && n ? 'alarm' : n ? '' : 'nil'}"><small>${label}</small>${n}</span>`;
  app().innerHTML = `<div class="dash"><header><h1>${me.role === 'manager' ? 'All teams' : 'My team'}</h1><p>${d.team.length} counsellors · ${students} students</p></header>
  <section class="panel figures">${figure('Students', students, 'in the pipeline')}${figure('Admitted', admitted, `${students ? Math.round(admitted / students * 100) : 0}% of all students`)}${figure('Waiting', total(d.team, t => t.waiting), 'need a reply')}${figure('Overdue', total(d.team, t => t.overdue), 'follow-ups', true)}</section>
  <div class="charts"><section class="panel"><h2>Admission pipeline</h2><div class="columns">${d.pipeline.map((p, i) => `<div><b>${p.n}</b><span><i style="height:${p.n / top * 100}%;background:${SHADES[i]}"></i></span><small>${p.stage}</small></div>`).join('')}</div></section>
  <section class="panel"><h2>Replies and calls</h2>${messages ? `<p class="lead-figure"><b>${messages}</b> sent by channel</p>${split(sent.map(r => r[1]), sent.map(r => r[0]))}<ul class="legend">${sent.map(([name, n], i) => `<li><i style="background:${SHADES[4 - i % 5]}"></i>${esc(name)}<span>${Math.round(n / messages * 100)}%</span><b>${n}</b></li>`).join('')}</ul>` : '<p class="g">None yet</p>'}</section></div>
  <section class="panel roster"><h2>Counsellors</h2><div class="r head"><span>Name</span><span>Pipeline</span><span class="num">Students</span><span class="num">Waiting</span><span class="num">Overdue</span><span class="num">Blocked</span></div>
  ${d.team.map(t => `<a class="r member" href="#m${t.id}"><span class="who"><span class="av">${initials(t.name)}</span><b>${esc(t.name)}</b></span>${split(t.stages, STAGE_NAMES)}${num(t.students, 'Students')}${num(t.waiting, 'Waiting')}${num(t.overdue, 'Overdue', true)}${num(t.blocked, 'Blocked', true)}</a>`).join('')}
  <p class="key">${STAGE_NAMES.map((s, i) => `<span><i style="background:${SHADES[i]}"></i>${s}</span>`).join('')}</p></section>
  <details class="panel logs"><summary>Access log <small>latest 40</small></summary>${me.role === 'manager' ? '<button class="o" id="v">Verify logs</button>' : ''}<div class="scroll"><table>${d.logs.map(l => `<tr><td>${when(l.at)}</td><td>${esc(l.user)}</td><td>${esc(l.action)}</td><td>${esc(l.detail)}</td></tr>`).join('')}</table></div></details></div>`;
  if ($('#v')) $('#v').onclick = async () => { const r = await api('GET', '/api/audit/verify'); toast(r.ok ? `Log chain intact: ${r.count} entries` : `Tampering found at entry ${r.brokenAt}`); };
  if (!$('#alerts')) watchAlerts();
}
async function member(id) {
  const t = (await api('GET', '/api/dashboard')).team.find(x => x.id === id);
  if (!t) { location.hash = 'team'; return; }
  const sent = sentRows([t]);
  app().innerHTML = `<p><a href="#team">‹ Team</a></p><div class="member head"><span class="av big-av">${initials(t.name)}</span><span><h1>${esc(t.name)}</h1></span><span class="flags">${flags(t)}</span></div>
  <div class="grid">${[['Students', t.students], ['Admitted', t.stages[4]], ['Replies and calls', total(sent, r => r[1])]].map(([k, n]) => `<div class="tile"><p class="k">${k}</p><div class="big">${n}</div></div>`).join('')}
  <div class="tile w3"><p class="k">Their pipeline</p>${bars(STAGE_NAMES.map((s, i) => [s, t.stages[i]]))}</div>
  <div class="tile w3"><p class="k">Replies and calls by channel</p>${sent.length ? bars(sent) : '<p class="g">None yet</p>'}</div>
  <div class="tile w6"><p class="k">Students to chase</p>${t.attention.map(s => `<a class="row" href="#s${s.id}"><b>${esc(s.name)}</b><span class="g">${esc(s.stage)}</span><span class="g">${esc(s.reason.replace('your reply', 'a reply'))}</span></a>`).join('') || '<p class="g">Nothing overdue or waiting.</p>'}</div></div>`;
}
async function admin() {
  const { devices } = await api('GET', '/api/devices');
  app().innerHTML = `<h1>Office devices</h1><div class="grid"><div class="tile w6">${devices.map(d => `<div class="row"><span><b>${esc(d.label)}</b><small>${esc(d.id)}${d.id === device.id ? ' · this device' : ''}</small></span><button class="${d.approved ? 'o' : ''}" data-id="${esc(d.id)}" data-a="${d.approved ? 0 : 1}">${d.approved ? 'Revoke' : 'Approve'}</button></div>`).join('')}</div></div>`;
  document.querySelectorAll('[data-id]').forEach(b => b.onclick = async () => { await api('POST', '/api/devices', { id: b.dataset.id, approved: b.dataset.a === '1' }); admin(); });
}
// The vault: three heists, each made of real requests to the server. Every one has to be refused.
async function breakIt() {
  const students = me.role === 'admin' ? [] : (await api('GET', '/api/students')).students;
  const id = students[0]?.id;
  const send = text => api('POST', `/api/students/${id}/send`, { channel: 'whatsapp', text });
  const laptop = async () => {
    const p = await crypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, false, ['sign']);
    const r = await fetch('/api/students', { headers: await signHeaders('GET', '/api/students', '', p.privateKey, 'stolen-laptop') });
    if (!r.ok) throw Object.assign(new Error((await r.json()).error), { status: r.status });
  };
  const heists = [
    ['Break in', 'From home, or on your own laptop', [
      ['From home', () => api('GET', '/api/students', null, { 'x-demo-outside': '1' })],
      ['Own laptop', laptop]]],
    ['Grab the list', 'Download it, or let a script copy it', [
      ['Download all', () => api('GET', '/api/export')],
      ...(id ? [['Copy script', () => Promise.all(Array.from({ length: 40 }, () => api('GET', `/api/students/${id}`, null, { 'x-demo-robot': '1' })))]] : [])]],
    ...(id ? [['Smuggle a number', 'Slip your contact to a student', [
      ['Disguised number', () => send('nine@eight@1@2@3@four@5@6@7@0')],
      ['Personal email', () => send('mail me at rakesh@gmail.com')]]]] : []),
  ];
  const turn = (count, fn) => Array.from({ length: count }, (_, n) => `<g transform="rotate(${n * 360 / count} 200 200)">${fn(n)}</g>`).join('');
  const art = `<svg viewBox="0 0 400 400" aria-hidden="true"><defs>
      <linearGradient id="v-gold" x1="0" y1="0" x2="1" y2="1" gradientUnits="objectBoundingBox"><stop stop-color="#f6e3b4"/><stop offset=".45" stop-color="#c9a15a"/><stop offset=".75" stop-color="#8d6a2f"/><stop offset="1" stop-color="#d9b877"/></linearGradient>
      <radialGradient id="v-knob" cx=".35" cy=".3" r=".8"><stop stop-color="#fff6dc"/><stop offset=".5" stop-color="#c9a15a"/><stop offset="1" stop-color="#6e5022"/></radialGradient></defs>
    <circle cx="200" cy="200" r="186" fill="none" stroke="#c9a15a" stroke-width="1.2"/>
    ${turn(60, n => `<path d="M200 22v${n % 5 ? 4 : 9}" stroke="#6b7088" stroke-width="1" opacity=".55"/>`)}
    <circle cx="200" cy="200" r="158" fill="none" stroke="#fff" stroke-width="2"/><circle cx="200" cy="200" r="156" fill="none" stroke="#878ca3" stroke-width=".8"/>
    ${turn(12, () => '<circle cx="200" cy="56" r="3.2" fill="url(#v-knob)"/>')}
    <circle cx="200" cy="200" r="126" fill="none" stroke="#878ca3" stroke-width=".8"/><circle cx="200" cy="200" r="122" fill="none" stroke="url(#v-gold)" stroke-width="2.5"/>
    <g class="wheel">${turn(3, () => '<path d="M200 200V104" stroke="url(#v-gold)" stroke-width="7" stroke-linecap="round"/><circle cx="200" cy="100" r="11" fill="url(#v-knob)"/>')}
      <circle cx="200" cy="200" r="58" fill="none" stroke="url(#v-gold)" stroke-width="5"/></g>
    <circle cx="200" cy="200" r="36" fill="#1c2140"/><circle cx="200" cy="200" r="36" fill="none" stroke="url(#v-gold)" stroke-width="3"/>
    <g class="dial">${turn(36, n => `<path d="M200 169v${n % 9 ? 3 : 6}" stroke="#e8d5a5" stroke-width=".9"/>`)}<path d="M200 200v-20" stroke="#f6e3b4" stroke-width="2" stroke-linecap="round"/><circle cx="200" cy="200" r="7" fill="url(#v-knob)"/></g></svg>`;
  const inside = students.slice(0, 4).map(s => `<li><b>${esc(s.name)}</b><span>${esc(s.contacts[0]?.masked || '')}</span></li>`).join('') || '<li><b>Nothing</b><span>no students for this role</span></li>';
  // One arc of the outer ring for each heist; it turns green when that heist is refused.
  const arc = i => { const size = 360 / heists.length, p = d => { const a = (d - 90) * Math.PI / 180; return `${200 + 196 * Math.cos(a)} ${200 + 196 * Math.sin(a)}`; }; return `<path class="arc" d="M${p(i * size + 4)}A196 196 0 0 1 ${p((i + 1) * size - 4)}"/>`; };
  const bolts = Array.from({ length: 8 }, (_, n) => `<i class="bolt" style="--n:${n}"></i>`).join('');
  app().innerHTML = `<div class="vault"><section class="v-left" id="stage">
      <div class="v-frame"><svg class="v-ring" viewBox="0 0 400 400" aria-hidden="true">${heists.map((h, i) => arc(i)).join('')}</svg>
        <div class="v-bezel"></div><div class="v-inside"><p>All there is to take</p><ul>${inside}</ul></div>
        <div class="v-bolts">${bolts}</div><div class="v-door"><div class="v-metal"></div>${art}</div><p class="v-stamp" aria-hidden="true">Refused</p></div>
      <p class="v-say" id="say" role="status">Sealed. Your students’ numbers are inside.</p><div class="v-replies" id="replies"></div></section>
    <section class="v-right"><p class="v-kicker">Security test</p><h1>Try the vault.</h1><p class="v-lead">A counsellor is leaving, and a rival college is buying numbers. Choose how to steal them.</p>
      <div class="v-list">${heists.map((h, i) => `<button type="button" class="v-heist" data-heist="${i}"><i>${i + 1}</i><b>${h[0]}</b><span>${h[1]}</span><em>→</em></button>`).join('')}</div>
      <button type="button" id="all">Attempt all ${heists.length === 3 ? 'three' : 'heists'}</button></section></div>`;
  const stage = $('#stage'), say = t => { $('#say').textContent = t; }, buttons = [...document.querySelectorAll('[data-heist]')], arcs = [...document.querySelectorAll('.v-ring .arc')];
  const still = matchMedia('(prefers-reduced-motion:reduce)').matches;
  const pause = ms => new Promise(ok => setTimeout(ok, still ? 0 : ms));
  const held = new Set();
  let busy = false;
  const lock = on => { busy = on; [...buttons, $('#all')].forEach(b => b.disabled = on); };
  const attempt = async i => {
    const [name, , moves] = heists[i];
    stage.className = 'v-left spin'; say(`${name}. Turning the dial…`); $('#replies').innerHTML = '';
    buttons.forEach((b, k) => b.classList.toggle('active', k === i));
    // The requests run while the door is working, and the door waits for the server's answer.
    const running = Promise.all(moves.map(async ([label, run]) => {
      try { await run(); return { label, ok: false, said: 'The server allowed it.' }; }
      catch (x) { return { label, ok: [403, 422, 429].includes(x.status), said: x.message }; }
    }));
    await pause(1100); stage.className = 'v-left spin unbolt'; say('Drawing back the bolts…');
    await pause(800); stage.className = 'v-left spin unbolt crack';
    await pause(700);
    const results = await running, ok = results.every(r => r.ok);
    if (!stage.isConnected) return false;
    stage.className = `v-left ${ok ? 'slam' : 'breach'}`;
    ok ? held.add(i) : held.delete(i);
    arcs[i].setAttribute('class', `arc ${ok ? 'held' : 'broken'}`);
    $('.v-stamp').textContent = ok ? 'Refused' : 'Breached';
    buttons[i].className = `v-heist ${ok ? 'held' : 'broken'}`;
    buttons[i].querySelector('em').textContent = ok ? '✓' : '✕';
    buttons[i].querySelector('span').textContent = results.map(r => r.label).join(' and ') + (ok ? ': refused' : ': check the reply');
    $('#replies').innerHTML = results.map(r => `<p><b>${r.label}</b>${esc(r.said.replace(/^Not sent\. Your message contains (.*?)\. Your team lead has been told\.$/, 'Message held: it contains $1. Team lead told.'))}</p>`).join('');
    say(ok ? `Sealed again. ${held.size} of ${heists.length} stopped.` : 'Something got through.');
    await pause(1000);
    return ok;
  };
  const finish = () => {
    if (held.size < heists.length) return;
    stage.className = 'v-left open';
    say('Door wide open. This is all a counsellor ever sees.');
    $('#replies').innerHTML = '';
  };
  buttons.forEach((b, i) => b.onclick = async () => { if (busy) return; lock(true); await attempt(i); finish(); lock(false); });
  $('#all').onclick = async () => {
    if (busy) return;
    lock(true); held.clear();
    for (let i = 0; i < heists.length && stage.isConnected; i++) await attempt(i);
    finish(); lock(false);
  };
}
async function route() {
  const h = location.hash.slice(1);
  if (h === 'out' && me) { endLive(); await api('POST', '/api/logout').catch(() => {}); location.hash = ''; return; }
  if (!me) return login();
  chrome();
  if ($('#alerts')) $('#alerts').open = h === 'team';
  if (me.kiosk) return walkin();
  try {
    if (/^s\d+$/.test(h)) await student(h.slice(1));
    else if (/^m\d+$/.test(h) && home() === 'team') await member(Number(h.slice(1)));
    else await ({ today, walkin, team, admin, break: breakIt }[h] || { today, team, admin }[home()])();
  } catch (e) { if (e.status === 401) return login(); toast(e.message); }
}
function idle() { clearTimeout(lock); lock = setTimeout(async () => { if (me) { await api('POST', '/api/logout').catch(() => {}); login(); toast('Locked after 10 minutes without activity'); } }, 600000); }
['click', 'keydown'].forEach(e => addEventListener(e, idle));
// A new screen starts at the top and fades in. Redraws of the same screen keep the reader's place.
addEventListener('hashchange', () => {
  const screen = $('#app');
  screen.classList.remove('enter');
  // Starts the fade the moment the new screen replaces the old one, before it is painted.
  const swap = new MutationObserver(() => { swap.disconnect(); screen.classList.add('enter'); });
  swap.observe(screen, { childList: true });
  route().then(() => { swap.disconnect(); scrollTo(0, 0); });
});
// Urgent reports for leads and managers. The check is passive, so it does not keep a session alive.
async function watchAlerts() {
  let box = $('#alerts');
  if (!me || me.kiosk || !['lead', 'manager'].includes(me.role)) return box?.remove();
  const r = await api('GET', '/api/alerts', null, { 'x-poll': '1' }).catch(() => null);
  box = $('#alerts');
  if (!r || !r.total) return box?.remove();
  if (!box) { box = document.createElement('details'); box.id = 'alerts'; box.setAttribute('role', 'alert'); $('#nav').after(box); box.open = location.hash === '#team'; }
  const seen = r.alerts.map(x => x.id).join();
  if (box.dataset.seen === seen) return;
  box.dataset.seen = seen;
  box.innerHTML = `<summary><b>Urgent</b> ${r.total} blocked message${r.total === 1 ? '' : 's'} to review</summary><ul>${r.alerts.map(x => `<li><div><b>${esc(x.counsellor)}</b> to ${esc(x.student)} · ${when(x.at)}<small>Contains ${esc(x.reason)}</small><code>${esc(x.text)}</code></div><button class="o" data-ok="${x.id}">Mark reviewed</button></li>`).join('')}</ul>`;
  box.querySelectorAll('[data-ok]').forEach(b => b.onclick = async () => { try { await api('POST', `/api/alerts/${b.dataset.ok}/reviewed`, {}); watchAlerts(); } catch (x) { toast(x.message); } });
}
setInterval(watchAlerts, 3000);
// The tour's staff steps. The student enquiry from the first steps is followed here.
function tour() {
  const who = () => { try { return JSON.parse(tourStore.get('tourWho')) || {}; } catch { return {}; } };
  const owner = () => who().counsellor || 'amit';
  const go = async hash => { if (location.hash !== '#' + hash) history.pushState(null, '', '#' + hash); scrollTo(0, 0); await route(); };
  // Signs in as a demo account through the same checks as the form: device, password, then the 6-digit code.
  const as = async username => {
    if (me && !me.kiosk && me.name.toLowerCase() === ({ lead: 'sana', manager: 'vikram' }[username] || username)) return;
    endLive(); if (me) await api('POST', '/api/logout').catch(() => {}); me = null;
    await enrol(); if (!(await deviceStatus()).device) await api('POST', '/api/device/demo-approve', { id: device.id });
    const login = { username, password: 'demo-pass-2026' };
    let r = await api('POST', '/api/login', login);
    if (r.needCode) r = await api('POST', '/api/login', { ...login, code: r.demoCode });
    me = r; today.total = undefined;
  };
  const student = async () => {
    await as(owner());
    const found = (await api('GET', '/api/students?q=Tour')).students[0];
    return (found || (await api('GET', '/api/students')).students[0]).id;
  };
  const open = async () => go('s' + await student());
  const input = sel => until(() => $(sel));
  const LEAK = 'Call me on 98123 45670';
  const runs = {
    2: [async () => { await as(owner()); await go('today'); }, () => [...document.querySelectorAll('#rows .row')].find(r => r.textContent.includes('Tour S.')) || $('#rows')],
    3: [open, '[data-call]'],
    4: [async () => { await open(); const ch = await input('#ch'); ch.value = 'sms'; ch.dispatchEvent(new Event('change')); }, '#sim'],
    5: [async () => { await open(); (await input('#text')).value = LEAK; }, '#send'],
    6: [open, '.tile:has(> label #outcome)'],
    7: [async () => {
      // Make sure there is something to see, even if Send was not pressed.
      const id = await student();
      await api('POST', `/api/students/${id}/send`, { channel: 'sms', text: LEAK }).catch(() => {});
      await as(owner() === 'ravi' ? 'manager' : 'lead'); await go('team');
    }, '#alerts'],
    8: [async () => { await as(owner()); await go('break'); }, '#all'],
  };
  tourSwitch = guidedTour('office', runs, toast);
  placeSwitch();
}
(async () => {
  if (Number(tourStore.get('tourAt') ?? -1) >= 0 && tourStore.get('tour') !== 'off') $('#splash')?.remove();
  demo = (await (await fetch('/api/config')).json()).demo;
  if (demo) $('#demo').innerHTML = 'Demonstration with fictional data. Office network, phone calls, WhatsApp, SMS and email are simulated. <a href="/apply" target="_blank" rel="noopener">Student page ↗</a> <a href="/phone" target="_blank" rel="noopener">Student inbox (simulated) ↗</a>';
  await enrol().catch(() => {}); if (device) me = await api('GET', '/api/me').catch(() => null);
  idle(); await route();
  if (demo) tour();
  setTimeout(() => $('#splash')?.remove(), 2200);
})();
}

// ---------- student ----------
function studentPage() {
// Student side. A separate page with no access to anything except the student's own chat.
const $ = s => document.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
let timer;
const saved = {
  get: () => { try { return JSON.parse(localStorage.getItem('enquiry')); } catch { return null; } },
  set: v => { try { v ? localStorage.setItem('enquiry', JSON.stringify(v)) : localStorage.removeItem('enquiry'); } catch {} },
};
let mine = saved.get();
function toast(t) { const e = $('#toast'); e.textContent = t; e.style.display = 'block'; clearTimeout(e.t); e.t = setTimeout(() => e.style.display = 'none', 4500); }
async function api(method, path, data) {
  const r = await fetch(path, { method, body: data ? JSON.stringify(data) : undefined });
  const j = await r.json();
  if (!r.ok) { const e = new Error(j.error); e.status = r.status; throw e; }
  return j;
}
// SHA-256 written out, because the built-in one is unavailable on plain http over a local network.
const primes = n => { const out = []; for (let i = 2; out.length < n; i++) if (out.every(p => i % p)) out.push(i); return out; };
const frac = x => ((x - Math.floor(x)) * 2 ** 32) >>> 0;
const H = primes(8).map(p => frac(Math.sqrt(p))), K = primes(64).map(p => frac(Math.cbrt(p)));
function firstWord(text) { // ASCII only, which the challenge is
  const len = text.length, words = new Uint32Array(((len + 8) >> 6) * 16 + 16), w = new Uint32Array(64), h = H.slice();
  for (let i = 0; i < len; i++) words[i >> 2] |= text.charCodeAt(i) << (24 - (i % 4) * 8);
  words[len >> 2] |= 0x80 << (24 - (len % 4) * 8);
  words[words.length - 1] = len * 8;
  const rot = (x, n) => (x >>> n) | (x << (32 - n));
  for (let at = 0; at < words.length; at += 16) {
    let [a, b, c, d, e, f, g, z] = h;
    for (let i = 0; i < 64; i++) {
      w[i] = i < 16 ? words[at + i] : (rot(w[i - 2], 17) ^ rot(w[i - 2], 19) ^ (w[i - 2] >>> 10)) + w[i - 7] + (rot(w[i - 15], 7) ^ rot(w[i - 15], 18) ^ (w[i - 15] >>> 3)) + w[i - 16];
      const t = (z + (rot(e, 6) ^ rot(e, 11) ^ rot(e, 25)) + ((e & f) ^ (~e & g)) + K[i] + w[i]) >>> 0;
      const u = ((rot(a, 2) ^ rot(a, 13) ^ rot(a, 22)) + ((a & b) ^ (a & c) ^ (b & c))) >>> 0;
      z = g; g = f; f = e; e = (d + t) >>> 0; d = c; c = b; b = a; a = (t + u) >>> 0;
    }
    [a, b, c, d, e, f, g, z].forEach((v, i) => h[i] = (h[i] + v) >>> 0);
  }
  return h[0];
}
async function work() {
  const { c, bits } = await api('GET', '/api/challenge');
  for (let n = 0; ; n++) {
    if (firstWord(`${c}.${n}`) >>> (32 - bits) === 0) return { c, n };
    if (n % 4000 === 3999) await new Promise(ok => setTimeout(ok)); // keep the page responsive
  }
}
// Every choice is on screen; one tap selects it.
const chips = (name, list, type = 'checkbox', first) => list.map(v => `<label class="pick"><input type="${type}" name="${name}" value="${esc(v)}" ${v === first ? 'checked' : ''}><span>${esc(v)}</span></label>`).join('');
const group = (title, hint, html, kind = '') => `<fieldset><legend>${title}</legend><p class="hint">${hint}</p><div class="picks ${kind}">${html}</div></fieldset>`;
const VIA = { whatsapp: 'WhatsApp', sms: 'SMS', email: 'Email', webchat: 'Web chat' };
function form() {
  clearInterval(timer);
  $('#app').innerHTML = `<div class="brand"><img src="/logo.svg" alt="">EduCRM Admissions</div>
    <section class="hero"><h1>Let's find the right course for you.</h1><p>Choosing a degree is a big decision, and you don't have to make it alone. Tell us a little about yourself and a counsellor will help you compare your options.</p>
    <div class="steps3"><div><b>1</b><span>Tell us<small>About two minutes</small></span></div><div><b>2</b><span>Talk it through<small>Ask anything you like</small></span></div><div><b>3</b><span>Apply<small>When you feel ready</small></span></div></div><div id="scene" aria-hidden="true"></div></section>
    <form class="form" id="f" novalidate>
    <h2>First, a little about you</h2><p class="hint">So we know who we're speaking to and how to reach you. Your counsellor sees only part of your mobile number.</p>
    <div class="fields"><label class="wide">Your full name<input name="name" autocomplete="name" required></label>
    <div class="send wide"><label>Mobile number<input name="phone" type="tel" inputmode="numeric" autocomplete="tel-national" maxlength="10" placeholder="10 digits" required></label><button type="button" class="o" id="getcode">Send code</button>
    <label class="code">6-digit code<input name="otp" id="otp" inputmode="numeric" autocomplete="one-time-code" maxlength="6" required></label></div>
    <p class="hint wide" id="otpnote" role="status">We text a code to confirm your number.</p>
    <label class="wide">Email, if you'd like<input name="email" type="email"></label></div>
    ${group('What would you like to study?', 'Pick as many as you are curious about. Not sure yet? Choose the closest and we can talk it over.', chips('course', OPTIONS.courses), 'five')}
    ${group('Any universities on your mind?', 'This is optional. Select any you would like to hear about, or leave it blank and your counsellor will suggest some.', chips('university', OPTIONS.universities), 'unis')}
    <div class="two">${group('Which language is easier for you?', 'We will try to speak with you in it.', chips('language', ['English', 'Hindi'], 'radio', 'English'), 'two-up')}${group('When is a good time to call?', 'Pick the slot that suits your day.', chips('best', ['9 AM to 12 PM', '12 PM to 3 PM', '3 PM to 5 PM', '5 PM to 7 PM', '7 PM to 9 PM'], 'radio', '5 PM to 7 PM'), 'three')}</div>
    ${group('How should your counsellor message you?', 'Pick one. For email, add your address above.', Object.entries(VIA).map(([v, n]) => `<label class="pick"><input type="radio" name="preferred" value="${v}" ${v === 'whatsapp' ? 'checked' : ''}><span>${n}</span></label>`).join(''), 'three')}
    <fieldset><legend>Anything you'd like to ask?</legend><p class="hint">Fees, eligibility, recognition, studying while working: no question is too small.</p><textarea name="message" rows="3" aria-label="Your question"></textarea></fieldset>
    <label class="agree"><input type="checkbox" name="consent" required> I agree to be contacted by call, WhatsApp, SMS and email about my enquiry.</label><button class="full">Talk to a counsellor</button></form>`;
  startScene($('#scene'));
  const phone = $('[name=phone]'), code = $('#otp'), note = $('#otpnote'), who = $('[name=name]'), email = $('[name=email]');
  const HINT = 'We text a code to confirm your number.';
  const say = (text, bad) => { note.textContent = text; note.classList.toggle('bad', !!bad); };
  const rules = [
    [who, v => /^\p{L}[\p{L}\p{M} .'-]+$/u.test(v.trim()) ? '' : 'Enter your name using letters only.'],
    [phone, v => /^[6-9]\d{9}$/.test(v) ? '' : 'Enter a 10-digit mobile number starting with 6, 7, 8 or 9.'],
    [code, v => /^\d{6}$/.test(v) ? '' : 'Enter the 6-digit code.'],
    [email, v => !v || /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v) ? '' : 'Enter a full email address, like name@example.com.']
  ];
  // Returns true when the box is fine; otherwise marks it and says why, next to it.
  const check = el => {
    const bad = rules.find(r => r[0] === el)[1](el.value);
    el.setAttribute('aria-invalid', !!bad);
    if (el === phone || el === code) { if (bad) say(bad, true); else if (note.classList.contains('bad')) say(HINT); }
    else {
      let m = el.parentNode.querySelector('.err');
      if (!m) { m = document.createElement('small'); m.className = 'err'; el.after(m); }
      m.textContent = bad;
    }
    return !bad;
  };
  const clear = el => { if (el.getAttribute('aria-invalid') === 'true') check(el); };
  rules.forEach(([el]) => { el.onblur = () => { if (el.value) check(el); }; el.oninput = () => clear(el); });
  phone.oninput = () => { phone.value = phone.value.replace(/\D/g, ''); code.value = ''; say(HINT); clear(phone); };
  code.oninput = () => { code.value = code.value.replace(/\D/g, ''); clear(code); };
  $('#getcode').onclick = async () => {
    if (!check(phone)) return phone.focus();
    const button = $('#getcode');
    try {
      button.disabled = true; say('Checking your browser…');
      const r = await api('POST', '/api/otp', { phone: phone.value, ...await work() });
      say(`Demo code: ${r.demoCode} (no SMS is sent)`);
      code.focus();
    } catch (x) { say(x.message, true); }
    finally { button.disabled = false; }
  };
  $('#f').onsubmit = async e => {
    e.preventDefault();
    try {
      const wrong = rules.map(r => r[0]).filter(el => !check(el));
      if (wrong.length) { check(wrong[0]); return wrong[0].focus(); }
      const data = new FormData(e.target);
      if (!data.get('consent')) return toast('Please tick the box so we can contact you.');
      if (!data.getAll('course').length) return toast('Please pick at least one course, so we know where to start.');
      const r = await api('POST', '/api/enquiry', { ...Object.fromEntries(data), course: data.getAll('course'), university: data.getAll('university') });
      if (!r.chat) return toast('Lovely to hear from you again. We already have your details and will be in touch.');
      mine = { t: r.chat, counsellor: r.counsellor, preferred: data.get('preferred') }; saved.set(mine); chat();
    } catch (x) { toast(x.message); }
  };
}
// Shows a Join button when the counsellor is calling. The microphone is asked for only after the student agrees.
async function watchCall() {
  if (!mine) return;
  const r = await api('GET', '/api/call?t=' + encodeURIComponent(mine.t)).catch(() => null);
  if (!r) return;
  if (live && live.id && r.id !== live.id) endLive(false);
  let ring = $('#ring');
  if (!r.offer || live) return ring?.remove();
  if (ring?.dataset.id === r.id) return;
  ring?.remove();
  ring = document.createElement('div');
  ring.id = 'ring'; ring.dataset.id = r.id; ring.setAttribute('role', 'alert');
  ring.innerHTML = `<p><b>${esc(mine.counsellor)} is starting a ${r.kind === 'video' ? 'video' : 'voice'} call</b></p><button class="full" type="button">Join call</button>`;
  $('#c').before(ring);
  ring.querySelector('button').onclick = () => join(r);
}
async function join(r) {
  $('#ring')?.remove();
  const t = mine.t;
  try {
    const c = await openLive(r.kind, () => api('POST', '/api/call', { t, id: r.id, end: true }).catch(() => {}));
    c.id = r.id;
    await c.pc.setRemoteDescription({ type: 'offer', sdp: r.offer });
    await c.pc.setLocalDescription(await c.pc.createAnswer());
    await gathered(c.pc);
    if (live === c) await api('POST', '/api/call', { t, id: r.id, answer: c.pc.localDescription.sdp });
  } catch (x) { endLive(false); toast(x.message); }
}
function chat() {
  clearInterval(timer);
  const via = mine.preferred || 'webchat';
  $('#app').innerHTML = `<div class="form"><div class="brand"><img src="/logo.svg" alt="">EduCRM Admissions</div><h2>${esc(mine.counsellor)} is your counsellor</h2><p class="g">Thank you for reaching out. ${via === 'webchat' ? 'Ask anything here, and the reply will appear in this window.' : `${esc(mine.counsellor)} will message you on ${VIA[via]}.`}</p><div id="phone"></div><div id="m" aria-live="polite"></div>
    <form id="c"><label>Your message<input id="t" autocomplete="off" maxlength="500"></label><button class="full">Send</button></form><p style="margin-top:12px"><a href="#" id="new">Start a fresh enquiry</a> · <a href="#" id="shut">Close this chat link</a></p></div>`;
  let last = '';
  const draw = r => {
    const html = r.messages.map(m => `<div class="bubble ${m.direction === 'in' ? 'me' : ''}">${esc(m.body)}</div>`).join('') || '<p class="g">Say hello whenever you are ready.</p>';
    if (html !== last && $('#m')) { $('#m').innerHTML = last = html; $('#m').scrollTop = $('#m').scrollHeight; }
  };
  const load = () => api('GET', '/api/chat?t=' + encodeURIComponent(mine.t)).then(draw).catch(x => { if (x.status === 403) { saved.set(null); form(); toast(x.message); } });
  $('#c').onsubmit = async e => {
    e.preventDefault();
    const text = $('#t').value.trim(); if (!text) return;
    try { draw(await api('POST', '/api/chat', { t: mine.t, text })); $('#t').value = ''; } catch (x) { toast(x.message); }
  };
  $('#new').onclick = e => { e.preventDefault(); endLive(); saved.set(null); form(); };
  $('#shut').onclick = async e => {
    e.preventDefault();
    if (!confirm('Close this link? You will not be able to open this chat again. Your counsellor can still reach you.')) return;
    try { await api('POST', '/api/chat/close', { t: mine.t }); endLive(); saved.set(null); form(); toast('Your chat link is closed.'); }
    catch (x) { toast(x.message); }
  };
  if (via !== 'webchat') {
    $('#m').hidden = $('#c').hidden = true;
    api('GET', '/api/config').then(c => { if (c.demo && $('#phone')) $('#phone').innerHTML = `<p><a class="btn" href="/phone" target="_blank">Open simulated ${VIA[via]}</a></p><p class="hint">Demo: no real message is sent.</p>`; }).catch(() => {});
  }
  load(); watchCall(); timer = setInterval(() => { load(); watchCall(); }, 3000);
}
mine ? chat() : form();
// The tour's first steps: fill the form, confirm the number, send the enquiry.
const who = () => { try { return JSON.parse(tourStore.get('tourWho')) || {}; } catch { return {}; } };
const sent = () => who().counsellor && mine;
const fill = async () => {
  if (!$('#f')) { endLive(); saved.set(null); mine = null; form(); }
  const name = $('[name=name]');
  if (name.value === 'Tour Student') return;
  name.value = 'Tour Student';
  $('[name=phone]').value = '98' + String(Math.floor(Math.random() * 1e8)).padStart(8, '0');
  $('[name=course]').checked = true;
  $('[name=preferred][value=webchat]').checked = true;
  $('[name=message]').value = 'What are the fees, and can I study while working?';
  $('[name=consent]').checked = true;
};
const confirmNumber = async () => {
  await fill();
  if ($('#otp').value.length === 6) return;
  $('#getcode').click();
  const note = await until(() => /Demo code: \d{6}/.exec($('#otpnote')?.textContent || ''));
  $('#otp').value = note[0].slice(-6);
};
const submit = async () => {
  if (sent()) { if (!$('#c')) chat(); return; }
  await confirmNumber();
  $('#f').requestSubmit();
  await until(() => $('#c'));
  tourStore.set('tourWho', JSON.stringify({ counsellor: mine.counsellor.toLowerCase() }));
};
api('GET', '/api/config').then(c => {
  if (!c.demo) return;
  // Going back shows the filled form again; the enquiry already sent stays in the CRM.
  const again = async () => { tourStore.set('tourWho', ''); await fill(); };
  guidedTour('apply', {
    0: [async () => { if (sent()) await again(); await confirmNumber(); }, '#f button.full'],
    1: [submit, '#c'],
  }, toast);
});
}

// ---------- phone ----------
function phonePage() {
// Demo only: stands in for the student's WhatsApp, SMS and email so every channel can be shown arriving in one timeline.
const $ = s => document.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const APPS = { whatsapp: 'WhatsApp', sms: 'SMS', email: 'Email' };
let tab = 'whatsapp', data = { messages: [] };
const mine = () => { try { return JSON.parse(localStorage.getItem('enquiry')); } catch { return null; } };
const time = iso => new Date(iso).toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' });
function toast(t) { const e = $('#toast'); e.textContent = t; e.style.display = 'block'; clearTimeout(e.t); e.t = setTimeout(() => e.style.display = 'none', 4500); }
async function api(method, path, body) {
  const r = await fetch(path, { method, body: body ? JSON.stringify(body) : undefined });
  const j = await r.json();
  if (!r.ok) throw new Error(j.error);
  return j;
}
function frame(me) {
  const who = esc(me.counsellor);
  $('#app').innerHTML = `<header class="top ${tab}"><span class="face">${tab === 'email' ? '✉' : who[0]}</span><b>${tab === 'email' ? 'Inbox' : who + ' · Admissions'}</b></header>
    <div id="feed" class="feed ${tab}" aria-live="polite"></div>
    <form id="f" class="compose ${tab}">${tab === 'email' ? `<input id="subject" aria-label="Subject" placeholder="Subject" maxlength="100">` : ''}
    <div><input id="t" aria-label="Message" placeholder="${tab === 'email' ? 'Write your email' : tab === 'sms' ? 'Text message' : 'Type a message'}" autocomplete="off" maxlength="500"><button>Send</button></div></form>
    <nav class="apps">${Object.entries(APPS).map(([k, n]) => `<button type="button" data-tab="${k}" class="${k === tab ? 'on' : ''}">${n}</button>`).join('')}</nav>`;
  document.querySelectorAll('[data-tab]').forEach(b => b.onclick = () => { tab = b.dataset.tab; frame(me); });
  $('#f').onsubmit = async e => {
    e.preventDefault();
    const text = $('#t').value.trim(), subject = $('#subject')?.value.trim();
    if (!text) return;
    try { data = await api('POST', '/api/phone', { t: me.t, channel: tab, text: subject ? `${subject}: ${text}` : text }); e.target.reset(); draw(me); }
    catch (x) { toast(x.message); }
  };
  draw(me, true);
}
function draw(me, force) {
  const list = data.messages.filter(m => m.channel === tab);
  const html = list.map(m => tab === 'email'
    ? `<article class="mail"><b>${m.direction === 'in' ? 'You' : esc(me.counsellor) + ', Admissions'}</b><time>${time(m.at)}</time><p>${esc(m.body)}</p></article>`
    : `<div class="bub ${m.direction === 'in' ? 'me' : ''}">${esc(m.body)}<time>${time(m.at)}</time></div>`).join('') || '<p class="g">No messages yet.</p>';
  const feed = $('#feed');
  if (force || feed.dataset.n !== String(list.length)) { feed.innerHTML = html; feed.dataset.n = list.length; feed.scrollTop = feed.scrollHeight; }
}
const me = mine();
if (APPS[me?.preferred]) tab = me.preferred;
if (!me) $('#app').innerHTML = '<div class="feed"><p>Send an enquiry first, then come back to this page.</p><p><a href="/apply">Go to the enquiry form</a></p></div>';
else {
  frame(me);
  const load = () => api('GET', '/api/phone?t=' + encodeURIComponent(me.t)).then(r => { data = r; draw(me); }).catch(x => toast(x.message));
  load(); setInterval(load, 3000);
}
}

({ office: officePage, apply: studentPage, ph: phonePage })[document.body.className]();
