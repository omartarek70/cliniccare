'use client';
import { useCallback, useEffect, useState } from 'react';
import Shell from '@/components/Shell';
import { api } from '@/lib/api';

function Inner() {
  const [rows, setRows] = useState<any[]>([]); const [msg, setMsg] = useState('');
  const load = useCallback(() => api<any[]>('reminders/due').then(setRows), []);
  useEffect(() => { load(); }, [load]);
  async function send() { const r = await api<any>('reminders/send', { method: 'POST', body: {} }); setMsg(`${r.marked} reminders marked as sent.`); load(); }
  return (<>
    <div className="page-head"><div><h1>Reminders</h1><p className="muted small" style={{ margin: '4px 0 0' }}>Appointments in the next 24 hours that have not been reminded</p></div>
      <button className="btn" disabled={!rows.length} onClick={send}>Send all reminders</button></div>
    <div className="ok" style={{ marginBottom: 12, background: 'var(--amber-soft)', color: 'var(--amber)' }}>Demo mode: sending is simulated. The message text is generated and the appointment is marked as reminded, but no SMS or WhatsApp is sent. A real gateway is a planned integration.</div>
    {msg && <div className="ok" style={{ marginBottom: 12 }}>{msg}</div>}
    <div className="stack">{rows.map(r => <div className="card pad" key={r.id}><div className="spread"><b>{r.patient}</b><span className="small muted">{r.phone}</span></div><div className="small" style={{ marginTop: 6 }}>{r.message}</div></div>)}
      {rows.length === 0 && <div className="card pad muted">No reminders due.</div>}</div>
  </>);
}
export default function Page() { return <Shell>{() => <Inner />}</Shell>; }
