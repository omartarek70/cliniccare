'use client';
import { useCallback, useEffect, useState } from 'react';
import Shell from '@/components/Shell';
import { api, type User } from '@/lib/api';

const cls = (s: string) => ({ Booked: 'blue', CheckedIn: 'amber', Completed: 'green', Cancelled: '', NoShow: 'red' } as Record<string, string>)[s] ?? '';
const iso = (d: Date) => d.toISOString().slice(0, 10);
const hhmm = (s: string) => new Date(s + (s.endsWith('Z') ? '' : 'Z')).toISOString().slice(11, 16);

function Book({ onDone, onClose }: { onDone: () => void; onClose: () => void }) {
  const [docs, setDocs] = useState<any[]>([]); const [pts, setPts] = useState<any[]>([]);
  const [doc, setDoc] = useState(''); const [pt, setPt] = useState(''); const [date, setDate] = useState(iso(new Date(Date.now() + 86400000)));
  const [slots, setSlots] = useState<any[]>([]); const [slot, setSlot] = useState(''); const [reason, setReason] = useState(''); const [err, setErr] = useState('');
  useEffect(() => { api<any[]>('doctors').then(setDocs); api<any[]>('patients').then(setPts); }, []);
  useEffect(() => { setSlot(''); if (doc) api<any[]>(`doctors/${doc}/slots?date=${date}`).then(setSlots); }, [doc, date]);
  async function submit() { setErr(''); try { await api('appointments', { body: { patientId: +pt, doctorId: +doc, start: slot, reason } }); onDone(); onClose(); } catch (e: any) { setErr(e.message); } }
  return (<div className="modal-bg" onClick={onClose}><div className="modal" onClick={e => e.stopPropagation()}>
    <header><b>Book appointment</b></header>
    <div className="body">
      {err && <div className="error">{err}</div>}
      <div className="field"><label>Patient</label><select className="input" value={pt} onChange={e => setPt(e.target.value)}><option value="">Choose patient</option>{pts.map(p => <option key={p.id} value={p.id}>{p.name} ({p.phone})</option>)}</select></div>
      <div className="row"><div className="field" style={{ flex: 1 }}><label>Doctor</label><select className="input" value={doc} onChange={e => setDoc(e.target.value)}><option value="">Choose doctor</option>{docs.map(d => <option key={d.id} value={d.id}>{d.name}, {d.specialty}</option>)}</select></div>
        <div className="field"><label>Date</label><input className="input" type="date" value={date} onChange={e => setDate(e.target.value)} /></div></div>
      {doc && <div className="row">{slots.map(s => <button key={s.start} disabled={!s.free} className={`btn small ${slot === s.start ? '' : 'ghost'}`} onClick={() => setSlot(s.start)}>{hhmm(s.start)}</button>)}</div>}
      <div className="field"><label>Reason</label><input className="input" value={reason} onChange={e => setReason(e.target.value)} /></div>
    </div>
    <footer><button className="btn ghost" onClick={onClose}>Cancel</button><button className="btn" disabled={!pt || !doc || !slot} onClick={submit}>Book</button></footer>
  </div></div>);
}

function Visit({ a, onDone, onClose }: { a: any; onDone: () => void; onClose: () => void }) {
  const [dx, setDx] = useState(''); const [rx, setRx] = useState(''); const [notes, setNotes] = useState(''); const [xd, setXd] = useState(''); const [xa, setXa] = useState(0); const [err, setErr] = useState('');
  async function submit() { setErr(''); try { await api(`appointments/${a.id}/complete`, { body: { diagnosis: dx, prescription: rx, notes, extras: xd ? [{ description: xd, amount: xa }] : [] } }); onDone(); onClose(); } catch (e: any) { setErr(e.message); } }
  return (<div className="modal-bg" onClick={onClose}><div className="modal" onClick={e => e.stopPropagation()}>
    <header><div><b>Visit: {a.patient}</b><div className="small muted">{a.reason}</div></div></header>
    <div className="body">{err && <div className="error">{err}</div>}
      <div className="field"><label>Diagnosis</label><input className="input" value={dx} onChange={e => setDx(e.target.value)} /></div>
      <div className="field"><label>Prescription</label><textarea className="input" rows={2} value={rx} onChange={e => setRx(e.target.value)} /></div>
      <div className="field"><label>Notes</label><textarea className="input" rows={2} value={notes} onChange={e => setNotes(e.target.value)} /></div>
      <div className="row"><div className="field" style={{ flex: 1 }}><label>Extra charge (optional)</label><input className="input" placeholder="e.g. Blood test" value={xd} onChange={e => setXd(e.target.value)} /></div>
        <div className="field" style={{ width: 110 }}><label>EGP</label><input className="input" type="number" value={xa} onChange={e => setXa(+e.target.value)} /></div></div>
      <div className="small muted">The consultation fee is added to the invoice automatically.</div></div>
    <footer><button className="btn ghost" onClick={onClose}>Cancel</button><button className="btn" onClick={submit}>Finish visit and create invoice</button></footer>
  </div></div>);
}

function Inner({ user }: { user: User }) {
  const [date, setDate] = useState(iso(new Date())); const [rows, setRows] = useState<any[]>([]); const [book, setBook] = useState(false); const [visit, setVisit] = useState<any>(null); const [err, setErr] = useState('');
  const load = useCallback(() => api<any[]>(`appointments?date=${date}`).then(setRows), [date]);
  useEffect(() => { load(); }, [load]);
  async function act(id: number, verb: string) { setErr(''); try { await api(`appointments/${id}/${verb}`, { method: 'POST', body: {} }); load(); } catch (e: any) { setErr(e.message); } }
  const staff = user.role !== 'Doctor';
  return (<>
    <div className="page-head"><div><h1>Appointments</h1><p className="muted small" style={{ margin: '4px 0 0' }}>{rows.length} on {date}</p></div>
      <div className="row"><input className="input" type="date" value={date} onChange={e => setDate(e.target.value)} />{staff && <button className="btn" onClick={() => setBook(true)}>Book appointment</button>}</div></div>
    {err && <div className="error" style={{ marginBottom: 12 }}>{err}</div>}
    <div className="card table-wrap"><table className="grid"><thead><tr><th>Time</th><th>Patient</th><th>Doctor</th><th>Reason</th><th>Status</th><th /></tr></thead>
      <tbody>{rows.map(a => <tr key={a.id}><td className="mono">{hhmm(a.start)}</td><td>{a.patient}<div className="small muted">{a.patientPhone}</div></td><td>{a.doctor}</td><td>{a.reason}</td>
        <td><span className={`badge ${cls(a.status)}`}>{a.status}</span></td>
        <td><div className="row">
          {staff && a.status === 'Booked' && <><button className="btn small" onClick={() => act(a.id, 'check-in')}>Check in</button><button className="btn ghost small" onClick={() => act(a.id, 'cancel')}>Cancel</button><button className="btn ghost small" onClick={() => act(a.id, 'no-show')}>No-show</button></>}
          {staff && a.status === 'CheckedIn' && <button className="btn ghost small" onClick={() => act(a.id, 'cancel')}>Cancel</button>}
          {!staff && a.status === 'CheckedIn' && <button className="btn small" onClick={() => setVisit(a)}>Start visit</button>}
        </div></td></tr>)}
        {rows.length === 0 && <tr><td colSpan={6} className="muted">No appointments on this day.</td></tr>}</tbody></table></div>
    {book && <Book onDone={load} onClose={() => setBook(false)} />}
    {visit && <Visit a={visit} onDone={load} onClose={() => setVisit(null)} />}
  </>);
}
export default function Page() { return <Shell>{u => <Inner user={u} />}</Shell>; }
