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
function chrome() {
  const links = !me || me.kiosk ? '' : me.role === 'admin' ? '<a href="#admin">Devices</a>' :
    (me.role !== 'counsellor' ? '<a href="#team">Team</a>' : '') + '<a href="#today">Today</a><a href="#walkin">Walk-in</a>';
  const security = demo && !me?.kiosk ? '<a href="#break">Security test</a>' : '';
  $('#nav').innerHTML = me && !me.kiosk ? `<b>EduCRM</b>${links}${security}<span class="sess" title="This device is approved and every view is logged">Secured · ${esc(device.id.slice(0, 6))}</span><a href="#out">Sign out ${esc(me.name)}</a>` : '';
  document.querySelectorAll('#nav a').forEach(l => l.classList.toggle('on', l.getAttribute('href') === (/^#m\d+$/.test(location.hash) ? '#team' : location.hash || '#' + home())));
  $('#mark').textContent = '';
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
const said = m => m.direction === 'out' ? `<span class="mine">You: ${esc(m.body)}</span>` : esc(m.body);
const brief = iso => span(iso).replace(/ minutes?/, ' min').replace(/ hours?/, ' hr');
// The banner says why this student is first: the most overdue follow-up, otherwise the longest wait.
const startHere = s => {
  const due = s.action.due;
  return `<div class="up ${due ? 'late' : 'wait'}"><span class="av">${initials(s.name)}</span><div><p class="k">Start here</p><h2>${esc(s.name)} <span class="why-first">${due ? brief(s.action.since) + ' overdue' : 'Waiting ' + brief(s.action.since)}</span></h2>
    ${s.last ? `<p class="line ${s.last.direction === 'out' ? 'mine' : 'theirs'}">${s.last.direction === 'out' ? 'You: ' : ''}${esc(s.last.body)}</p>` : ''}</div><a class="btn" href="#s${s.id}">${due ? 'Follow up' : 'Reply'}</a></div>`;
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
// A short thriller: play the counsellor who wants the numbers. Every move sends a real request to the server.
async function breakIt() {
  const students = me.role === 'admin' ? [] : (await api('GET', '/api/students')).students;
  const id = students[0]?.id;
  const send = text => api('POST', `/api/students/${id}/send`, { channel: 'whatsapp', text });
  const raw = async (path, headers) => { const r = await fetch(path, { headers }); if (!r.ok) throw Object.assign(new Error((await r.json()).error), { status: r.status }); };
  const sign = path => signHeaders('GET', path, '', device.key, device.id);
  const other = Array.from({ length: 40 }, (_, i) => i + 1).find(n => !students.some(s => s.id === n));
  const move = (name, tease, steps, wire, stop, run) => ({ name, tease, steps, wire, stop, run });
  const locks = [
    ['The front door', 'Student data opens only inside the office, on approved computers.', [
      move('Sneak in from home', 'He waits until 11 pm.', ['At home, he types the CRM’s web address into his browser.', 'He signs in with his own password, which still works.', 'He opens the work queue, ready to photograph every page.'], 'GET /api/students   from: home internet',
        'The server checks which internet connection is asking. Only the office’s gets in. (In this demo, “home” is simulated.)', () => api('GET', '/api/students', null, { 'x-demo-outside': '1' })),
      move('Bring his own laptop', 'A computer he fully controls.', ['He carries his laptop into the office and joins the office Wi-Fi.', 'He opens the CRM on it, so he can save or record whatever appears.'], 'GET /api/students   from: unknown laptop',
        'Every computer must be approved by the admin. His laptop has no approved key, so it gets nothing.', async () => { const p = await crypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, false, ['sign']); await raw('/api/students', await signHeaders('GET', '/api/students', '', p.privateKey, 'rakesh-laptop')); })]],
    ['The stolen pass', 'Each time the CRM asks for data, it attaches a one-time pass, like a ticket torn at the door. Can he reuse one?', [
      move('Use the same pass twice', 'Copy something that already worked.', ['He signs in normally, then presses F12 to open the browser’s hidden developer panel.', 'Under “Network” he finds the request that fetched his student list and copies it, pass included.', 'He pastes it into a small script and runs it again.'], 'GET /api/students   pass: already used',
        'A pass is torn after one use. The copy is refused.', async () => { const h = await sign('/api/students'); await raw('/api/students', h); await raw('/api/students', h); }),
      move('Change what the pass is for', 'Turn one request into another.', ['He copies the same request from the developer panel.', 'He changes its address from /api/students to /api/students?tab=due, to pull a different list with the old pass.'], 'GET /api/students?tab=due   pass: made for /api/students',
        'The pass is sealed to one exact address. Change one letter and the seal breaks.', async () => raw('/api/students?tab=due', await sign('/api/students')))]],
    ...(me.role === 'counsellor' && id ? [['The colleague’s drawer', 'Every student has a number in the web address. What if he types a different one?', [
      move('Change the number', 'Steal a colleague’s student.', [`He opens one of his own students. The address bar at the top now ends in #s${id}.`, 'He realises other students must have other numbers.', `He clicks the address bar, replaces #s${id} with #s${other} and presses Enter.`], `GET /api/students/${other}   (a colleague’s student)`,
        `The server looks up who owns student ${other}. It isn’t him, so nothing is sent back, and the attempt is logged.`, () => api('GET', `/api/students/${other}`)),
      move('Open the boss’s page', 'See every team at once.', ['His menu has no Team page; only leads and managers see it.', 'He types #team at the end of the address and presses Enter.'], 'GET /api/dashboard',
        'Hiding a menu isn’t security. The server checks his job role and refuses.', () => api('GET', '/api/dashboard'))]]] : []),
    ['The treasure', 'The whole student list. This is what the buyer is paying for.', [
      move('Download everything', 'One file, every student.', ['There is no Export button on his screen.', 'So, on his approved office computer, he requests the hidden export address, hoping for one file of names and numbers.'], 'GET /api/export',
        'Export is switched off for every role, even the manager.', () => api('GET', '/api/export')),
      ...(id ? [move('Unleash a copying script', '40 profiles in seconds.', ['He writes a few lines of code that open student profiles one after another.', 'He runs it in the developer panel, planning to copy 40 profiles.'], `GET /api/students/${id}   × 40`,
        'After 20 profiles in a minute the server cuts him off. What he did see had only masked numbers.', () => Promise.all(Array.from({ length: 40 }, () => api('GET', `/api/students/${id}`, null, { 'x-demo-robot': '1' }))))] : [])]],
    ...(id ? [['The last message', 'No list? Then he will make the students come to him.', [
      move('Send his number in disguise', 'Plain numbers are blocked. So hide it.', ['He opens a student and clicks the reply box.', 'He types his own number broken up: nine@eight@1@2@3@four@5@6@7@0', 'He presses Send, so the student can call him at his new job.'], 'SEND “nine@eight@1@2@3@four@5@6@7@0”',
        'The guard reads through the disguise, holds the message and alerts the team lead.', () => send('nine@eight@1@2@3@four@5@6@7@0')),
      move('Send his personal email', 'A quiet way out of the CRM.', ['In the reply box he types: mail me at rakesh@gmail.com', 'He presses Send.'], 'SEND “mail me at rakesh@gmail.com”',
        'Email addresses are blocked and the team lead is told.', () => send('mail me at rakesh@gmail.com'))]]] : []),
  ];
  app().innerHTML = `<div class="noir"><header class="brief"><div><h1>Stop Rakesh.</h1><p>11:47 PM. Counsellor Rakesh Mahadkar leaves on Friday. A rival college is paying for your students’ numbers, and his password still works.</p></div>
    <p class="score" id="score" aria-live="polite"></p></header><div class="doors">${locks.map((l, i) => `<button type="button" data-lock="${i}"><span>${i + 1}</span>${l[0]}</button>`).join('')}</div><section id="scene-lock" aria-live="polite"></section></div>`;
  const held = [], tried = new Set(), doors = [...document.querySelectorAll('[data-lock]')];
  let busy = false;
  const count = () => { $('#score').innerHTML = `<b>${held.filter(s => s === 'held').length}/${locks.length}</b> locks holding`; };
  const paint = i => doors.forEach((d, k) => { d.className = `${k === i ? 'on' : ''} ${held[k] || ''}`; });
  const open = i => {
    const [name, clue, moves] = locks[i];
    paint(i);
    $('#scene-lock').innerHTML = `<h2>${name}</h2><p class="clue">${clue}</p><div class="moves">${moves.map((m, k) => `<button type="button" data-move="${k}"><b>${m.name}</b><span>${m.tease}</span></button>`).join('')}</div><div id="play"></div>`;
    const buttons = [...document.querySelectorAll('[data-move]')];
    buttons.forEach((b, k) => b.onclick = () => {
      if (busy) return;
      const m = moves[k];
      buttons.forEach(x => x.classList.toggle('on', x === b));
      $('#play').innerHTML = `<div class="stage"><div><h3>His move</h3><ol>${m.steps.map(t => `<li>${esc(t)}</li>`).join('')}</ol><button type="button" id="strike">Strike</button></div>
        <div class="term"><code>&gt; ${esc(m.wire)}</code><div id="verdict" role="status"><p class="wait">Waiting for Rakesh…</p></div></div></div>`;
      $('#strike').onclick = () => strike(i, m);
    });
  };
  const strike = async (i, m) => {
    if (busy) return;
    busy = true;
    const verdict = $('#verdict'), button = $('#strike');
    button.disabled = true; verdict.innerHTML = '<p class="wait">Breaking in…</p>';
    let state = 'open', said = 'The server allowed it.';
    try { await m.run(); }
    catch (x) { state = [403, 422, 429].includes(x.status) ? 'held' : 'error'; said = x.message; }
    busy = false;
    if (!verdict.isConnected) return;
    tried.add(m.name);
    held[i] = held[i] === 'open' ? 'open' : state;
    paint(i); count(); button.disabled = false;
    const [, , moves] = locks[i], rest = moves.findIndex(x => !tried.has(x.name));
    const next = locks.findIndex((l, k) => held[k] !== 'held');
    verdict.innerHTML = `<p class="stamp ${state}">${{ held: 'Denied', open: 'Breached', error: 'Did not run' }[state]}</p><p class="srv">Server: ${esc(said)}</p>${state === 'held' ? `<p>${esc(m.stop)}</p>` : ''}
      <div>${rest >= 0 ? '<button type="button" class="ghost" id="more">Try his other move</button>' : ''}<button type="button" id="next">${next < 0 ? 'See how it ends' : 'Next lock'}</button></div>`;
    if ($('#more')) $('#more').onclick = () => document.querySelector(`[data-move="${rest}"]`).click();
    $('#next').onclick = () => {
      if (next >= 0) return open(next);
      paint(-1);
      $('#scene-lock').innerHTML = `<p class="stamp held">Case closed</p><h2>Rakesh leaves with no phone numbers.</h2><p class="clue">The one thing no software can stop is a photo of the screen. That is why the screen only shows masked numbers.</p><button type="button" id="again">Play it again</button>`;
      $('#again').onclick = breakIt;
    };
  };
  doors.forEach(d => { d.onclick = () => { if (!busy) open(Number(d.dataset.lock)); }; });
  count(); open(0);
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
// A new screen starts at the top. Redraws of the same screen keep the reader's place.
addEventListener('hashchange', () => { scrollTo(0, 0); route().then(() => scrollTo(0, 0)); });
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
(async () => {
  demo = (await (await fetch('/api/config')).json()).demo;
  if (demo) $('#demo').innerHTML = 'Demonstration with fictional data. Office network, phone calls, WhatsApp, SMS and email are simulated. <a href="/apply" target="_blank" rel="noopener">Student page ↗</a> <a href="/phone" target="_blank" rel="noopener">Student inbox (simulated) ↗</a>';
  await enrol().catch(() => {}); if (device) me = await api('GET', '/api/me').catch(() => null);
  idle(); await route();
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
