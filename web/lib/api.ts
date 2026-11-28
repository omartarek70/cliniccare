import { MOCK, mockCall } from './mock';
export const API =
  process.env.NEXT_PUBLIC_API_URL ??
  (typeof window !== 'undefined' && ['localhost', '127.0.0.1'].includes(location.hostname)
    ? 'http://127.0.0.1:5054'
    : '');

export type User = { id: number; email: string; fullName: string; role: 'Admin' | 'Receptionist' | 'Doctor'; doctorId?: number | null };

export function session(): { token: string; user: User } | null {
  if (typeof window === 'undefined') return null;
  const t = localStorage.getItem('cc.token'), u = localStorage.getItem('cc.user');
  return t && u ? { token: t, user: JSON.parse(u) } : null;
}
export function saveSession(token: string, user: User) { localStorage.setItem('cc.token', token); localStorage.setItem('cc.user', JSON.stringify(user)); }
export function logout() { localStorage.removeItem('cc.token'); localStorage.removeItem('cc.user'); location.href = '/login'; }

export async function api<T = any>(path: string, opts: { method?: string; body?: unknown } = {}): Promise<T> {
  const s = session();
  if (MOCK) {
    const m = await mockCall(opts.method ?? (opts.body ? 'POST' : 'GET'), path, opts.body as any, s?.token ?? null);
    if (!m.ok) { if (m.status === 401 && s) logout(); throw new Error(m.message); }
    return m.data as T;
  }
  const res = await fetch(`${API}/api/${path}`, {
    method: opts.method ?? (opts.body ? 'POST' : 'GET'),
    headers: { 'content-type': 'application/json', ...(s ? { Authorization: `Bearer ${s.token}` } : {}) },
    body: opts.body !== undefined ? JSON.stringify(opts.body) : undefined
  });
  if (res.status === 401 && s) logout();
  const text = await res.text();
  const data = text ? JSON.parse(text) : null;
  if (!res.ok) throw new Error(data?.message ?? (res.status === 403 ? 'Not allowed for your role.' : `Request failed (${res.status})`));
  return data as T;
}
