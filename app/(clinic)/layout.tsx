'use client';

import Link from '@/components/nav-link';
import { usePathname, useRouter } from 'next/navigation';
import { Suspense, useEffect, useState } from 'react';
import { UsersRound, CalendarDays, Files, UserRound, House, ChartNoAxesColumnIncreasing, Bell } from 'lucide-react';
import { Brand } from '@/components/brand';
import { Spinner } from '@/components/ui';
import './panel.css';

const links = [
  ['/inicio', 'Início', House], ['/agenda', 'Agenda', CalendarDays],
  ['/patients', 'Pacientes', UsersRound], ['/finance', 'Finanças', ChartNoAxesColumnIncreasing],
  ['/documents', 'Documentos', Files], ['/profile', 'Perfil', UserRound],
] as const;

export default function ClinicLayout({ children }: { children: React.ReactNode }) {
  const path = usePathname(), router = useRouter();
  const [user, setUser] = useState<{ id: string; name: string; email: string } | null>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => { let active = true; fetch('/api/auth/me', { cache: 'no-store' }).then(async response => { if (response.status === 401) { router.replace('/login'); return; } if (!response.ok) throw new Error(); const result = await response.json(); if (active) setUser(result.user); }).catch(() => { if (active) setFailed(true); }); return () => { active = false; }; }, [router]);
  useEffect(() => { const theme = localStorage.getItem('endodelivery-theme') || 'system'; document.documentElement.setAttribute('data-theme', theme); }, []);
  if (failed) return <div className="auth-wait"><p>Não foi possível conectar. Verifique sua conexão.</p><button className="button button-primary" onClick={() => window.location.reload()}>Tentar novamente</button></div>;
  if (!user) return <div className="auth-wait"><Brand /><Spinner /></div>;
  const names = user.name.replace(/^dr[aª]?\.?\s+/i, '').trim().split(/\s+/);
  const initials = (names[0][0] + (names.length > 1 ? names[names.length-1][0] : '')).toUpperCase();
  return <div className="ed-shell">
    <header className="ed-header">
      <div className="ed-wrap ed-bar">
        <Link href="/inicio" aria-label="EndoDelivery início" className="ed-brand">endo<span>delivery<b>.</b></span></Link>
        <nav aria-label="Navegação principal">
          {links.map(([href, label, Icon]) => <Link key={href} href={href} aria-current={path.startsWith(href) ? 'page' : undefined}>
            <Icon size={20} strokeWidth={1.8} /><span>{label}</span>
          </Link>)}
        </nav>
        <div className="ed-account">
          <Link href="/agenda" aria-label="Compromissos de hoje"><Bell size={22} strokeWidth={1.8} /></Link>
          <Link className="avatar" href="/profile" aria-label="Abrir meu perfil">{initials}</Link>
        </div>
      </div>
    </header>
    <main className="ed-wrap ed-main"><Suspense fallback={<Spinner />}>{children}</Suspense></main>
  </div>;
}
