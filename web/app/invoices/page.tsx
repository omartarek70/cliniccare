'use client';
import { useCallback, useEffect, useState } from 'react';
import Shell from '@/components/Shell';
import { api } from '@/lib/api';

function Inner() {
  const [rows, setRows] = useState<any[]>([]); const [status, setStatus] = useState(''); const [pay, setPay] = useState<any>(null); const [amt, setAmt] = useState(0); const [method, setMethod] = useState('Cash'); const [err, setErr] = useState('');
  const load = useCallback(() => api<any[]>('invoices?status=' + status).then(setRows), [status]);
  useEffect(() => { load(); }, [load]);
  async function submit() { setErr(''); try { await api(`invoices/${pay.id}/pay`, { body: { amount: amt, method } }); setPay(null); load(); } catch (e: any) { setErr(e.message); } }
  return (<>
    <div className="page-head"><div><h1>Billing</h1><p className="muted small" style={{ margin: '4px 0 0' }}>Invoices are created when a doctor finishes a visit</p></div>
      <select className="input" style={{ width: 170 }} value={status} onChange={e => setStatus(e.target.value)}><option value="">All</option><option>Unpaid</option><option>Partial</option><option>Paid</option></select></div>
    <div className="card table-wrap"><table className="grid"><thead><tr><th>Invoice</th><th>Patient</th><th>Items</th><th>Total</th><th>Balance</th><th>Status</th><th /></tr></thead>
      <tbody>{rows.map(i => <tr key={i.id}><td className="mono">{i.number}</td><td>{i.patient}</td><td className="small">{i.items.map((x: any) => x.description).join(', ')}</td><td>{i.total} EGP</td><td>{i.balance} EGP</td>
        <td><span className={`badge ${i.status === 'Paid' ? 'green' : i.status === 'Partial' ? 'amber' : 'red'}`}>{i.status}</span></td>
        <td>{i.balance > 0 && <button className="btn ghost small" onClick={() => { setPay(i); setAmt(i.balance); setErr(''); }}>Take payment</button>}</td></tr>)}</tbody></table></div>
    {pay && <div className="modal-bg" onClick={() => setPay(null)}><div className="modal" onClick={e => e.stopPropagation()}>
      <header><b>Payment for {pay.number}</b></header><div className="body">{err && <div className="error">{err}</div>}
        <div className="muted">Balance {pay.balance} EGP</div>
        <div className="row"><div className="field" style={{ flex: 1 }}><label>Amount</label><input className="input" type="number" value={amt} onChange={e => setAmt(+e.target.value)} /></div>
          <div className="field"><label>Method</label><select className="input" value={method} onChange={e => setMethod(e.target.value)}><option>Cash</option><option>Card</option><option>Transfer</option></select></div></div></div>
      <footer><button className="btn ghost" onClick={() => setPay(null)}>Cancel</button><button className="btn" onClick={submit}>Record payment</button></footer></div></div>}
  </>);
}
export default function Page() { return <Shell>{() => <Inner />}</Shell>; }
