'use strict';
// Synthetic data only. Names and numbers are invented.
const crypto = require('node:crypto');
module.exports = ({ one, run, createStudent, ingest }) => {
  if (one('SELECT 1 FROM users')) return;
  const password = process.env.DEMO_PASSWORD || 'demo-pass-2026';
  for (const [username, name, role, team] of [['amit', 'Amit', 'counsellor', 'north'], ['neha', 'Neha', 'counsellor', 'north'],
    ['ravi', 'Ravi', 'counsellor', 'south'], ['lead', 'Sana', 'lead', 'north'], ['manager', 'Vikram', 'manager', ''], ['admin', 'Admin', 'admin', '']]) {
    const salt = crypto.randomBytes(16).toString('hex');
    run('INSERT INTO users(username,name,role,team,salt,pass) VALUES(?,?,?,?,?,?)', username, name, role, team, salt,
      crypto.scryptSync(password, salt, 32).toString('hex'));
  }
  const names = ['Riya Sharma', 'Aarav Singh', 'Meera Kulkarni', 'Kabir Nair', 'Diya Patel', 'Ishaan Rao', 'Ananya Das', 'Vivaan Gupta', 'Sara Khan', 'Arjun Menon', 'Tara Joshi', 'Reyansh Jain', 'Zoya Ali', 'Dev Malhotra', 'Nisha Reddy'];
  const courses = ['MBA', 'BBA', 'MCA', 'BCA', 'B.Com'];
  const asks = ['What are the fees?', 'Is there a scholarship?', 'What is the last date to apply?', 'Is this degree UGC-DEB recognised?'];
  names.forEach((name, i) => {
    const { id } = createStudent({ name, phone: String(9000000101 + i * 7919), email: name.split(' ')[0].toLowerCase() + '@example.com', course: courses[i % 5], best: ['9 AM to 12 PM', '12 PM to 3 PM', '3 PM to 5 PM', '5 PM to 7 PM', '7 PM to 9 PM'][i % 5], source: ['Website', 'Walk-in', 'Website'][i % 3] });
    // Each counsellor gets one of each situation, so the queue looks like a real working day.
    const kind = Math.floor(i / 3) % 5; // 0 asked a question, 1 follow-up due, 2 new enquiry, 3 gone quiet, 4 call booked
    const stage = ['Interested', 'Contacted', 'New', 'Contacted', i % 3 ? 'Admitted' : 'Applied'][kind];
    const ago = minutes => new Date(Date.now() - minutes * 6e4).toISOString();
    const HOUR = 60, DAY = 1440;
    run('UPDATE students SET stage=?, consent_at=?, consent_via=? WHERE id=?', stage, ago(0), 'demo data', id);
    // Enquiries are answered within minutes, the way a counsellor at the desk would answer them.
    const walkedIn = i % 3 === 1, channel = walkedIn ? 'walkin' : 'webchat';
    const asked = [DAY, 20 * HOUR, 2, 3 * DAY, 5 * HOUR][kind];
    ingest({ studentId: id, channel, direction: 'in', text: walkedIn ? 'Visited with a parent' : 'Can you tell me about the ' + courses[i % 5] + '?', at: ago(asked) });
    if (kind !== 2) ingest({ studentId: id, channel: walkedIn ? 'whatsapp' : 'webchat', direction: 'out', text: `Happy to help. I have shared the ${courses[i % 5]} details with you.`, simulated: true, at: ago(asked - 4) });
    if (kind === 0) ingest({ studentId: id, channel: 'whatsapp', direction: 'in', text: asks[i % 4], simulated: true, at: ago(6) });
    if (kind === 1 || kind === 4) run('UPDATE students SET followup_at=? WHERE id=?', ago(kind === 1 ? 15 : -DAY), id);
  });
};
