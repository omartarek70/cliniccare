'use client';
import { useEffect, useState } from 'react';
import Shell from '@/components/Shell';
import { api } from '@/lib/api';

function Inner() {
  const [d, setD] = useState<any>(null);
  useEffect(() => { api('dashboard').then(setD); }, []);
  if (!d) return <div className="card pad muted">Loading...</div>;
  const max = Math.max(1, ...d.visitsPerDay.map((x: any) => x.count));
  return (<>
    <div className="page-head"><div><h1>Dashboard</h1><p className="muted small" style={{ margin: '4px 0 0' }}>Today at the clinic</p></div></div>
    <section className="kpis">
      <div className="card pad kpi"><span className="kpi-label">Today's appointments</span><div className="kpi-value">{d.today.total}</div><span className="small muted">{d.today.booked} booked, {d.today.checkedIn} waiting</span></div>
      <div className="card pad kpi"><span className="kpi-label">Completed today</span><div className="kpi-value">{d.today.completed}</div><span className="small muted">{d.today.cancelled} cancelled, {d.today.noShow} no-show</span></div>
      <div className="card pad kpi"><span className="kpi-label">Patients</span><div className="kpi-value">{d.patients}</div><span className="small muted">on file</span></div>
      {d.money ? <div className="card pad kpi"><span className="kpi-label">Collected / billed</span><div className="kpi-value">{Math.round(d.money.collected).toLocaleString()}<span className="small muted"> / {Math.round(d.money.billed).toLocaleString()} EGP</span></div><span className="small muted">{d.money.unpaidInvoices} invoices not fully paid</span></div>
        : <div className="card pad kpi"><span className="kpi-label">Your visits (7d)</span><div className="kpi-value">{d.visitsPerDay.reduce((a: number, x: any) => a + x.count, 0)}</div><span className="small muted">completed visits</span></div>}
    </section>
    <div className="card pad"><h3 style={{ margin: 0 }}>Completed visits, last 7 days</h3>
      <div style={{ display: 'flex', alignItems: 'flex-end', gap: 12, height: 190, marginTop: 24 }}>
        {d.visitsPerDay.map((x: any) => <div key={x.day} style={{ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'flex-end', height: '100%', gap: 6 }}>
          <div style={{ width: '100%', maxWidth: 46, height: `${(x.count / max) * 85}%`, minHeight: 4, background: 'linear-gradient(180deg,var(--brand-2),var(--brand))', borderRadius: '8px 8px 3px 3px', position: 'relative' }}><span style={{ position: 'absolute', top: -18, width: '100%', textAlign: 'center', fontSize: 11.5, fontWeight: 700, color: 'var(--slate)' }}>{x.count}</span></div>
          <span className="small muted">{x.day}</span></div>)}
      </div></div>
  </>);
}
export default function Page() { return <Shell>{() => <Inner />}</Shell>; }
