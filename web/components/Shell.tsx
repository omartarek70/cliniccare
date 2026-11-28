'use client';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useEffect, useState, type ReactNode } from 'react';
import { logout, session, type User } from '@/lib/api';

const NAV = [
  { href: '/dashboard', label: 'Dashboard', roles: ['Admin', 'Receptionist', 'Doctor'] },
  { href: '/appointments', label: 'Appointments', roles: ['Admin', 'Receptionist', 'Doctor'] },
  { href: '/patients', label: 'Patients', roles: ['Admin', 'Receptionist', 'Doctor'] },
  { href: '/invoices', label: 'Billing', roles: ['Admin', 'Receptionist'] },
  { href: '/reminders', label: 'Reminders', roles: ['Admin', 'Receptionist'] }
];

export default function Shell({ children }: { children: (u: User) => ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const path = usePathname(); const router = useRouter();
  useEffect(() => { const s = session(); if (!s) router.replace('/login'); else setUser(s.user); }, [router]);
  if (!user) return null;
  return (
    <div className="shell">
      <aside className="side">
        <div className="logo"><span className="mark">CC</span> ClinicCare</div>
        <nav className="nav">{NAV.filter(n => n.roles.includes(user.role)).map(n => <Link key={n.href} href={n.href} className={path.startsWith(n.href) ? 'active' : ''}>{n.label}</Link>)}</nav>
        <div className="side-foot"><div><b style={{ color: '#fff' }}>{user.fullName}</b><div className="small" style={{ color: '#7f8aa0' }}>{user.role}</div></div><button className="btn small" onClick={logout}>Sign out</button></div>
      </aside>
      <main className="main">{children(user)}</main>
    </div>
  );
}
