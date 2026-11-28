// In-browser demo API. Mirrors the rules of the ASP.NET Core backend in /backend so the live demo
// works without a server. Data is seeded on load and kept in sessionStorage (resets when the tab closes).
type Dict = Record<string, any>;
const DAY = 86400000, HOUR = 3600000, MIN = 60000;
const utcDay = (d: Date) => { const x = new Date(d); x.setUTCHours(0, 0, 0, 0); return x; };
const r2 = (n: number) => Math.round((n + Number.EPSILON) * 100) / 100;
const sum = (a: number[]) => a.reduce((x, y) => x + y, 0);
class HttpError extends Error { constructor(public status: number, msg: string) { super(msg); } }
const bad = (m: string) => new HttpError(400, m), forbid = () => new HttpError(403, 'Not allowed for your role.'), nf = (m = 'Not found.') => new HttpError(404, m), conflict = (m: string) => new HttpError(409, m);
const USERS = [
  { id: 1, email: 'admin@cliniccare.demo', fullName: 'Reem Khalil (Admin)', role: 'Admin', doctorId: null },
  { id: 2, email: 'reception@cliniccare.demo', fullName: 'Sara Nabil (Reception)', role: 'Receptionist', doctorId: null },
  { id: 3, email: 'doctor@cliniccare.demo', fullName: 'Dr. Laila Mansour', role: 'Doctor', doctorId: 1 },
];
function rng(seed: number) { return () => (seed = (seed * 1664525 + 1013904223) % 4294967296) / 4294967296; }
function seed(): Dict {
  const r = rng(5), ri = (a: number, b: number) => a + Math.floor(r() * (b - a)), today = utcDay(new Date()), now = Date.now();
  const doctors = [{ id: 1, name: 'Dr. Laila Mansour', specialty: 'General Practice', fee: 300, startHour: 9, endHour: 17, active: true }, { id: 2, name: 'Dr. Karim Zaki', specialty: 'Dentistry', fee: 450, startHour: 9, endHour: 17, active: true }, { id: 3, name: 'Dr. Hala Younis', specialty: 'Physiotherapy', fee: 350, startHour: 10, endHour: 18, active: true }];
  const names = ['Mona Adel', 'Hossam Fouad', 'Salma Reda', 'Tamer Gamal', 'Nour El-Din', 'Rania Samy', 'Yassin Khaled', 'Dalia Mostafa', 'Amr Shawky', 'Heba Lotfy', 'Waleed Anwar', 'Ola Sherif'];
  const patients = names.map((n, i) => ({ id: i + 1, name: n, phone: `+20 10${i % 10} 444 ${1000 + i * 37}`, gender: i % 2 === 0 ? 'F' : 'M', birthDate: `${1965 + ri(0, 40)}-${String(ri(1, 13)).padStart(2, '0')}-${String(ri(1, 28)).padStart(2, '0')}`, allergies: i % 5 === 0 ? 'Penicillin' : '', createdAt: new Date(now - 90 * DAY).toISOString() }));
  const diag: [string, string][] = [['Seasonal flu', 'Rest, fluids, paracetamol 500mg every 8h'], ['Hypertension follow-up', 'Continue amlodipine 5mg daily'], ['Dental caries', 'Filling done, avoid hot drinks for 2h'], ['Lower back strain', 'Physio plan 6 sessions, heat packs'], ['Allergic rhinitis', 'Cetirizine 10mg at night']];
  const appointments: Dict[] = [], visits: Dict[] = [], invoices: Dict[] = []; let invNo = 1000;
  for (let day = -10; day <= 4; day++) for (const d of doctors) {
    const n = ri(2, 5), slotsAll = Array.from({ length: (d.endHour - d.startHour) * 2 }, (_, i) => i).sort(() => r() - 0.5).slice(0, n).sort((a, b) => a - b);
    for (const s of slotsAll) {
      const start = new Date(today.getTime() + day * DAY + d.startHour * HOUR + s * 30 * MIN);
      if (start.getUTCDay() === 5) continue;
      const p = patients[ri(0, patients.length)];
      if (appointments.some(a => a.patientId === p.id && a.start === start.toISOString())) continue;
      const a: Dict = { id: appointments.length + 1, patientId: p.id, doctorId: d.id, start: start.toISOString(), durationMin: 30, status: 'Booked', reason: day < 0 ? 'Check-up' : 'Consultation', reminderSentAt: null };
      if (start.getTime() < now - HOUR) a.status = ri(0, 10) === 0 ? 'NoShow' : ri(0, 12) === 0 ? 'Cancelled' : 'Completed';
      appointments.push(a);
      if (a.status === 'Completed') {
        const dg = diag[ri(0, diag.length)]; const v = { id: visits.length + 1, appointmentId: a.id, patientId: p.id, doctorId: d.id, at: a.start, diagnosis: dg[0], prescription: dg[1], notes: '' }; visits.push(v);
        const i: Dict = { id: invoices.length + 1, number: `INV-${++invNo}`, patientId: p.id, visitId: v.id, total: d.fee, paid: 0, createdAt: a.start, items: [{ description: `Consultation, ${d.specialty}`, amount: d.fee }], payments: [] };
        const k = ri(0, 10);
        if (k < 6) { i.paid = i.total; i.payments.push({ amount: i.total, method: ri(0, 2) === 0 ? 'Cash' : 'Card', at: new Date(start.getTime() + 40 * MIN).toISOString() }); }
        else if (k < 8) { i.paid = Math.round(i.total / 2); i.payments.push({ amount: i.paid, method: 'Cash', at: new Date(start.getTime() + 40 * MIN).toISOString() }); }
        invoices.push(i);
      }
    }
  }
  return { doctors, patients, appointments, visits, invoices };
}
const KEY = 'cc.mockdb.v1';
let db: Dict | null = null;
const load = (): Dict => { if (db) return db; try { const s = sessionStorage.getItem(KEY); if (s) return (db = JSON.parse(s)); } catch {} return (db = seed()); };
const save = () => { try { sessionStorage.setItem(KEY, JSON.stringify(db)); } catch {} };
const nextId = (arr: Dict[]) => arr.reduce((a, x) => Math.max(a, x.id), 0) + 1;

export function mockLogin(email: string, password: string) {
  const u = USERS.find(x => x.email === (email ?? '').trim().toLowerCase());
  if (!u || password !== 'Demo@12345') throw new HttpError(401, 'Wrong email or password.');
  return { token: 'mock.' + u.id, user: u };
}
export function mockHandle(method: string, path: string, body: Dict | undefined, token: string | null): any {
  body = body ?? {};
  const [p, qs] = path.split('?'); const q = new URLSearchParams(qs ?? ''); const seg = p.split('/');
  if (p === 'auth/login') return mockLogin(body.email, body.password);
  const user = USERS.find(u => 'mock.' + u.id === token); if (!user) throw new HttpError(401, 'Sign in again.');
  const D = load(), role = user.role, front = role !== 'Doctor', now = new Date(), today = utcDay(now);
  const doc = (id: number) => D.doctors.find((d: Dict) => d.id === id), pat = (id: number) => D.patients.find((x: Dict) => x.id === id);
  const apptRow = (a: Dict) => ({ id: a.id, start: a.start, durationMin: a.durationMin, status: a.status, patient: pat(a.patientId)?.name, patientId: a.patientId, patientPhone: pat(a.patientId)?.phone, doctor: doc(a.doctorId)?.name, doctorId: a.doctorId, reason: a.reason, reminderSentAt: a.reminderSentAt });
  const invStatus = (i: Dict) => (i.paid >= i.total ? 'Paid' : i.paid > 0 ? 'Partial' : 'Unpaid');
  const invRow = (i: Dict) => ({ id: i.id, number: i.number, patient: pat(i.patientId)?.name, patientId: i.patientId, total: i.total, paid: i.paid, balance: i.total - i.paid, status: invStatus(i), createdAt: i.createdAt, items: i.items, payments: i.payments });
  const seesPatient = (id: number) => role !== 'Doctor' || D.appointments.some((a: Dict) => a.patientId === id && a.doctorId === user.doctorId);
  if (p === 'doctors') return D.doctors.filter((d: Dict) => d.active);
  if (seg[0] === 'doctors' && seg[2] === 'slots') {
    const d = doc(Number(seg[1])); if (!d) throw nf(); const day = new Date(q.get('date') + 'T00:00:00Z'); const out: Dict[] = [];
    const taken = D.appointments.filter((a: Dict) => a.doctorId === d.id && a.status !== 'Cancelled').map((a: Dict) => a.start);
    for (let t = day.getTime() + d.startHour * HOUR; t < day.getTime() + d.endHour * HOUR; t += 30 * MIN) { const iso = new Date(t).toISOString(); out.push({ start: iso, free: !taken.includes(iso) && t > now.getTime() }); }
    return out;
  }
  if (p === 'patients' && method === 'GET') {
    const s = (q.get('q') ?? '').trim().toLowerCase();
    return D.patients.filter((x: Dict) => seesPatient(x.id) && (!s || x.name.toLowerCase().includes(s) || x.phone.includes(s))).sort((a: Dict, b: Dict) => a.name.localeCompare(b.name));
  }
  if (p === 'patients' && method === 'POST') {
    if (!front) throw forbid(); if (!body.name?.trim() || !body.phone?.trim()) throw bad('Name and phone are required.');
    if (D.patients.some((x: Dict) => x.phone === body.phone.trim())) throw conflict('A patient with this phone number already exists.');
    const x = { id: nextId(D.patients), name: body.name.trim(), phone: body.phone.trim(), birthDate: body.birthDate ?? null, gender: body.gender ?? '', allergies: body.allergies ?? '', createdAt: now.toISOString() };
    D.patients.push(x); save(); return x;
  }
  if (seg[0] === 'patients' && seg.length === 2) {
    const id = Number(seg[1]), x = pat(id); if (!x) throw nf(); if (!seesPatient(id)) throw forbid();
    const appts = D.appointments.filter((a: Dict) => a.patientId === id).sort((a: Dict, b: Dict) => b.start.localeCompare(a.start)).slice(0, 30).map((a: Dict) => ({ id: a.id, start: a.start, status: a.status, doctor: doc(a.doctorId).name, reason: a.reason }));
    const visits = role === 'Doctor' || role === 'Admin' ? D.visits.filter((v: Dict) => v.patientId === id).sort((a: Dict, b: Dict) => b.at.localeCompare(a.at)).map((v: Dict) => ({ id: v.id, at: v.at, doctor: doc(v.doctorId).name, diagnosis: v.diagnosis, prescription: v.prescription, notes: v.notes })) : null;
    const inv = role === 'Doctor' ? null : D.invoices.filter((i: Dict) => i.patientId === id).sort((a: Dict, b: Dict) => b.createdAt.localeCompare(a.createdAt)).map((i: Dict) => ({ id: i.id, number: i.number, total: i.total, paid: i.paid, createdAt: i.createdAt }));
    return { patient: x, appointments: appts, visits, invoices: inv };
  }
  if (p === 'appointments' && method === 'GET') {
    let doctorId = q.get('doctorId') ? Number(q.get('doctorId')) : null; if (role === 'Doctor') doctorId = user.doctorId;
    let rows: Dict[] = D.appointments; if (doctorId) rows = rows.filter(a => a.doctorId === doctorId);
    if (q.get('date')) { const d = new Date(q.get('date') + 'T00:00:00Z').getTime(); rows = rows.filter(a => new Date(a.start).getTime() >= d && new Date(a.start).getTime() < d + DAY); }
    return rows.sort((a, b) => a.start.localeCompare(b.start)).map(apptRow);
  }
  if (p === 'appointments' && method === 'POST') {
    if (!front) throw forbid();
    const d = doc(body.doctorId), x = pat(body.patientId); if (!d || !d.active || !x) throw bad('Unknown doctor or patient.');
    const st = new Date(body.start); if (st.getTime() <= now.getTime()) throw bad('Cannot book a time in the past.');
    if (st.getUTCMinutes() % 30 !== 0 || st.getUTCSeconds() !== 0) throw bad('Appointments start on the hour or half hour.');
    if (st.getUTCHours() < d.startHour || st.getUTCHours() >= d.endHour) throw bad(`${d.name} works ${d.startHour}:00 to ${d.endHour}:00.`);
    if (st.getUTCDay() === 5) throw bad('The clinic is closed on Fridays.');
    const iso = st.toISOString();
    if (D.appointments.some((a: Dict) => a.doctorId === d.id && a.start === iso && a.status !== 'Cancelled')) throw conflict('That slot is already taken.');
    if (D.appointments.some((a: Dict) => a.patientId === x.id && a.start === iso && a.status !== 'Cancelled')) throw conflict('This patient already has an appointment at that time.');
    const a = { id: nextId(D.appointments), patientId: x.id, doctorId: d.id, start: iso, durationMin: 30, status: 'Booked', reason: body.reason ?? '', reminderSentAt: null };
    D.appointments.push(a); save(); return apptRow(a);
  }
  if (seg[0] === 'appointments' && seg.length === 3) {
    const a = D.appointments.find((x: Dict) => x.id === Number(seg[1])); if (!a) throw nf(); const verb = seg[2];
    if (verb === 'complete') {
      if (role !== 'Doctor') throw forbid(); if (a.doctorId !== user.doctorId) throw forbid();
      if (a.status !== 'CheckedIn') throw bad('The patient must be checked in first.');
      if (!body.diagnosis?.trim()) throw bad('Diagnosis is required.');
      const extras: Dict[] = body.extras ?? []; if (extras.some(e => e.amount < 0 || !e.description?.trim())) throw bad('Invalid extra item.');
      const v = { id: nextId(D.visits), appointmentId: a.id, patientId: a.patientId, doctorId: a.doctorId, at: now.toISOString(), diagnosis: body.diagnosis.trim(), notes: body.notes ?? '', prescription: body.prescription ?? '' };
      D.visits.push(v); a.status = 'Completed'; const d = doc(a.doctorId);
      const inv: Dict = { id: nextId(D.invoices), number: `INV-${1000 + D.invoices.length + 1}`, patientId: a.patientId, visitId: v.id, total: 0, paid: 0, createdAt: now.toISOString(), items: [{ description: `Consultation, ${d.specialty}`, amount: d.fee }], payments: [] };
      extras.forEach(e => inv.items.push({ description: e.description.trim(), amount: e.amount })); inv.total = sum(inv.items.map((i: Dict) => i.amount)); D.invoices.push(inv); save();
      return { visitId: v.id, invoice: inv.number, total: inv.total };
    }
    if (!front) throw forbid();
    const to = ({ 'check-in': 'CheckedIn', cancel: 'Cancelled', 'no-show': 'NoShow' } as Dict)[verb]; if (!to) throw nf();
    const ok = to === 'CheckedIn' ? a.status === 'Booked' : to === 'Cancelled' ? ['Booked', 'CheckedIn'].includes(a.status) : a.status === 'Booked';
    if (!ok) throw bad(`Cannot ${verb} an appointment that is ${a.status}.`);
    a.status = to; save(); return apptRow(a);
  }
  if (p === 'invoices' && method === 'GET') {
    if (!front) throw forbid(); const st = q.get('status');
    return D.invoices.slice().sort((a: Dict, b: Dict) => b.createdAt.localeCompare(a.createdAt)).slice(0, 200).filter((i: Dict) => !st || invStatus(i).toLowerCase() === st.toLowerCase()).map(invRow);
  }
  if (seg[0] === 'invoices' && seg[2] === 'pay') {
    if (!front) throw forbid(); const i = D.invoices.find((x: Dict) => x.id === Number(seg[1])); if (!i) throw nf();
    if (!(body.amount > 0)) throw bad('Amount must be positive.');
    if (body.amount > i.total - i.paid) throw bad(`Amount exceeds the balance (${i.total - i.paid}).`);
    if (!['Cash', 'Card', 'Transfer'].includes(body.method)) throw bad('Unknown payment method.');
    i.payments.push({ amount: body.amount, method: body.method, at: now.toISOString() }); i.paid += body.amount; save(); return invRow(i);
  }
  if (p === 'reminders/due' || p === 'reminders/send') {
    if (!front) throw forbid();
    const list = D.appointments.filter((a: Dict) => a.status === 'Booked' && new Date(a.start).getTime() > now.getTime() && new Date(a.start).getTime() <= now.getTime() + DAY && !a.reminderSentAt).sort((a: Dict, b: Dict) => a.start.localeCompare(b.start));
    if (p === 'reminders/send') { list.forEach((a: Dict) => (a.reminderSentAt = now.toISOString())); save(); return { marked: list.length, simulated: true }; }
    const fmt = (iso: string) => { const d = new Date(iso); return `${d.toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'UTC' })} at ${d.toISOString().slice(11, 16)}`; };
    return list.map((a: Dict) => ({ id: a.id, start: a.start, patient: pat(a.patientId).name, phone: pat(a.patientId).phone, doctor: doc(a.doctorId).name, message: `Hello ${pat(a.patientId).name}, reminder of your appointment with ${doc(a.doctorId).name} on ${fmt(a.start)}.` }));
  }
  if (p === 'dashboard') {
    let aq: Dict[] = D.appointments; if (role === 'Doctor') aq = aq.filter(a => a.doctorId === user.doctorId);
    const ta = aq.filter(a => new Date(a.start).getTime() >= today.getTime() && new Date(a.start).getTime() < today.getTime() + DAY), N = (s: string) => ta.filter(a => a.status === s).length;
    const days = Array.from({ length: 7 }, (_, i) => new Date(today.getTime() + (-6 + i) * DAY));
    const visits: Dict[] = D.visits.filter((v: Dict) => role !== 'Doctor' || v.doctorId === user.doctorId);
    const money = role === 'Doctor' ? null : { billed: sum(D.invoices.map((i: Dict) => i.total)), collected: sum(D.invoices.map((i: Dict) => i.paid)), unpaidInvoices: D.invoices.filter((i: Dict) => i.paid < i.total).length };
    return {
      today: { total: ta.length, booked: N('Booked'), checkedIn: N('CheckedIn'), completed: N('Completed'), cancelled: N('Cancelled'), noShow: N('NoShow') },
      patients: role === 'Doctor' ? D.patients.filter((x: Dict) => seesPatient(x.id)).length : D.patients.length,
      visitsPerDay: days.map(d => ({ day: d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' }), count: visits.filter(v => utcDay(new Date(v.at)).getTime() === d.getTime()).length })), money,
    };
  }
  throw nf();
}
export const MOCK = typeof window !== 'undefined' && !process.env.NEXT_PUBLIC_API_URL && !['localhost', '127.0.0.1'].includes(location.hostname);
export const mockCall = async (method: string, path: string, body: Dict | undefined, token: string | null) => {
  await new Promise(r => setTimeout(r, 60));
  try { return { ok: true, data: mockHandle(method, path, body, token) }; }
  catch (e: any) { return { ok: false, status: e.status ?? 500, message: e.message }; }
};
