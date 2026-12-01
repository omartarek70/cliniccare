'use client';
import { useState } from 'react';
import Link from 'next/link';
import SceneClient from '../../components/SceneClient';
import { api, saveSession, type User } from '@/lib/api';

export default function Login() {
  const [email, setEmail] = useState('admin@cliniccare.demo');
  const [password, setPassword] = useState('Demo@12345');
  const [err, setErr] = useState(''); const [busy, setBusy] = useState(false);
  async function submit(e: React.FormEvent) {
    e.preventDefault(); setBusy(true); setErr('');
    try { const r = await api<{ token: string; user: User }>('auth/login', { body: { email, password } }); saveSession(r.token, r.user); location.href = '/dashboard'; }
    catch (x: any) { setErr(x.message === 'Failed to fetch' ? 'Cannot reach the API. It may be waking up, try again in a minute.' : x.message); setBusy(false); }
  }
  return (
    <div className="login-wrap"><SceneClient kind="clinic" accent="#0d9488" />
    <div className="center">
      <div className="logo" style={{ color: 'var(--ink)' }}><span className="mark">CC</span> ClinicCare</div>
      <form className="card pad stack" onSubmit={submit}>
        <h2 style={{ margin: 0 }}>Staff sign in</h2>
        <p className="muted small" style={{ margin: 0 }}>Demo accounts, password <b>Demo@12345</b>. Live demo with demo data: runs on an in-browser mock of the API, resets when the tab closes.</p>
        <div className="field"><label>Email</label><input className="input" value={email} onChange={e => setEmail(e.target.value)} /></div>
        <div className="field"><label>Password</label><input className="input" type="password" value={password} onChange={e => setPassword(e.target.value)} /></div>
        {err && <div className="error">{err}</div>}
        <button className="btn" disabled={busy}>{busy ? 'Signing in...' : 'Sign in'}</button>
        <div className="row">{['admin', 'reception', 'doctor'].map(r => <button type="button" key={r} className="btn ghost small" onClick={() => setEmail(`${r}@cliniccare.demo`)}>{r[0].toUpperCase() + r.slice(1)}</button>)}</div>
      </form>
      <Link className="small muted" href="/">Public site &rarr;</Link>
    </div></div>
  );
}
