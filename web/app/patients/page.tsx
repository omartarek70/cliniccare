'use client';
import { useCallback, useEffect, useState } from 'react';
import Shell from '@/components/Shell';
import { api, type User } from '@/lib/api';

const age = (b?: string) => b ? Math.floor((Date.now() - new Date(b).getTime()) / 31557600000) : '';
const d = (s: string) => new Date(s).toLocaleDateString([], { month: 'short', day: 'numeric', year: 'numeric' });

function Inner({ user }: { user: User }) {
  const [rows, setRows] = useState<any[]>([]); const [q, setQ] = useState(''); const [sel, setSel] = useState<any>(null);
  const [add, setAdd] = useState(false); const [f, setF] = useState({ name: '', phone: '', gender: 'F', allergies: '' }); const [err, setErr] = useState('');
  const load = useCallback(() => api<any[]>(`patients?q=${encodeURIComponent(q)}`).then(setRows), [q]);
  useEffect(() => { load(); }, [load]);
  async function open(id: number) { setErr(''); try { setSel(await api('patients/' + id)); } catch (e: any) { setErr(e.message); } }
  async function create() { setErr(''); try { await api('patients', { body: f }); setAdd(false); setF({ name: '', phone: '', gender: 'F', allergies: '' }); load(); } catch (e: any) { setErr(e.message); } }
  return (<>
    <div className="page-head"><div><h1>Patients</h1><p className="muted small" style={{ margin: '4px 0 0' }}>{rows.length} shown{user.role === 'Doctor' ? ' (your patients only)' : ''}</p></div>
      {user.role !== 'Doctor' && <button className="btn" onClick={() => setAdd(true)}>New patient</button>}</div>
    <input className="input" style={{ maxWidth: 280, marginBottom: 14 }} placeholder="Search name or phone" value={q} onChange={e => setQ(e.target.value)} />
    {err && !add && <div className="error" style={{ marginBottom: 12 }}>{err}</div>}
    <div className="card table-wrap"><table className="grid"><thead><tr><th>Name</th><th>Phone</th><th>Age</th><th>Allergies</th><th /></tr></thead>
      <tbody>{rows.map(p => <tr key={p.id}><td>{p.name}</td><td>{p.phone}</td><td>{age(p.birthDate)}</td><td>{p.allergies ? <span className="badge red">{p.allergies}</span> : <span className="muted">None</span>}</td><td><button className="btn ghost small" onClick={() => open(p.id)}>File</button></td></tr>)}</tbody></table></div>
    {sel && <div className="modal-bg" onClick={() => setSel(null)}><div className="modal" onClick={e => e.stopPropagation()}>
      <header><div><b>{sel.patient.name}</b><div className="small muted">{sel.patient.phone} &middot; {age(sel.patient.birthDate)} y &middot; {sel.patient.allergies ? 'Allergy: ' + sel.patient.allergies : 'No known allergies'}</div></div></header>
      <div className="body">
        {sel.visits ? <><b>Visits</b>{sel.visits.length === 0 && <span className="muted">No visits yet.</span>}
          <ul className="timeline">{sel.visits.map((v: any) => <li key={v.id}><b>{v.diagnosis}</b> <span className="small muted">{d(v.at)} &middot; {v.doctor}</span><div className="small">{v.prescription}</div></li>)}</ul></>
          : <div className="small muted">Clinical notes are visible to doctors and admin only.</div>}
        <b>Appointments</b>
        <table className="grid"><tbody>{sel.appointments.slice(0, 6).map((a: any) => <tr key={a.id}><td>{d(a.start)}</td><td>{a.doctor}</td><td>{a.status}</td></tr>)}</tbody></table>
        {sel.invoices && <><b>Invoices</b><table className="grid"><tbody>{sel.invoices.slice(0, 5).map((i: any) => <tr key={i.id}><td className="mono">{i.number}</td><td>{i.total} EGP</td><td>{i.paid >= i.total ? <span className="badge green">Paid</span> : <span className="badge amber">Due {i.total - i.paid}</span>}</td></tr>)}</tbody></table></>}
      </div><footer><button className="btn ghost" onClick={() => setSel(null)}>Close</button></footer></div></div>}
    {add && <div className="modal-bg" onClick={() => setAdd(false)}><div className="modal" onClick={e => e.stopPropagation()}>
      <header><b>New patient</b></header><div className="body">{err && <div className="error">{err}</div>}
        <div className="field"><label>Name</label><input className="input" value={f.name} onChange={e => setF({ ...f, name: e.target.value })} /></div>
        <div className="field"><label>Phone</label><input className="input" value={f.phone} onChange={e => setF({ ...f, phone: e.target.value })} /></div>
        <div className="field"><label>Allergies</label><input className="input" value={f.allergies} onChange={e => setF({ ...f, allergies: e.target.value })} /></div></div>
      <footer><button className="btn ghost" onClick={() => setAdd(false)}>Cancel</button><button className="btn" onClick={create}>Save</button></footer></div></div>}
  </>);
}
export default function Page() { return <Shell>{u => <Inner user={u} />}</Shell>; }
