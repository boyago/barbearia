'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useState } from 'react';
import {
  LayoutDashboard, CalendarDays, Users, Scissors, UserRound, Clock, Settings, Building2, LogOut, Menu, X, ExternalLink, ArrowLeft,
} from 'lucide-react';
import { cx, Logo } from '@/components/ui';
import { exitShop, logout } from '@/app/admin/actions';

const NAV = [
  { href: '/admin', label: 'Dashboard', icon: LayoutDashboard },
  { href: '/admin/agenda', label: 'Agenda', icon: CalendarDays },
  { href: '/admin/clientes', label: 'Clientes', icon: Users },
  { href: '/admin/servicos', label: 'Serviços', icon: Scissors },
  { href: '/admin/profissionais', label: 'Profissionais', icon: UserRound },
  { href: '/admin/horarios', label: 'Horários e folgas', icon: Clock },
  { href: '/admin/configuracoes', label: 'Configurações', icon: Settings },
];

type Props = { shopName?: string; shopSlug?: string; userName: string; isSuper: boolean; mode: 'shop' | 'platform' };

export default function Sidebar({ shopName, shopSlug, userName, isSuper, mode }: Props) {
  const path = usePathname();
  const [open, setOpen] = useState(false);
  const items = mode === 'shop' ? NAV : [];

  const content = (
    <div className="flex h-full flex-col">
      <div className="flex items-center gap-3 px-5 py-6">
        <Logo />
        <div className="min-w-0">
          <div className="text-gold-gradient truncate font-display text-lg font-semibold leading-tight">
            {mode === 'shop' ? shopName : 'Navalha de Ouro'}
          </div>
          <div className="text-[11px] uppercase tracking-[0.2em] text-text-3">{mode === 'shop' ? 'Painel' : 'Plataforma'}</div>
        </div>
      </div>
      <div className="divider-gold mx-5" />

      <nav className="flex-1 space-y-1 overflow-y-auto px-3 py-4">
        {items.map(({ href, label, icon: Icon }) => {
          const active = href === '/admin' ? path === '/admin' : path.startsWith(href);
          return (
            <Link
              key={href}
              href={href}
              onClick={() => setOpen(false)}
              className={cx(
                'group flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm transition',
                active ? 'bg-gold-400/10 text-gold-200 shadow-[inset_2px_0_0_var(--color-gold-400)]' : 'text-text-2 hover:bg-surface-2 hover:text-text',
              )}
            >
              <Icon size={18} className={active ? 'text-gold-300' : 'text-text-3 group-hover:text-gold-400'} />
              {label}
            </Link>
          );
        })}

        {mode === 'shop' && shopSlug && (
          <a href={`/b/${shopSlug}`} target="_blank" rel="noreferrer"
            className="mt-4 flex items-center gap-3 rounded-xl border border-dashed border-gold-700 px-3 py-2.5 text-sm text-gold-300 hover:bg-gold-400/5">
            <ExternalLink size={18} /> Página de agendamento
          </a>
        )}

        {isSuper && (
          <div className="pt-4">
            <div className="px-3 pb-2 text-[11px] uppercase tracking-[0.2em] text-text-3">Plataforma</div>
            {mode === 'shop' ? (
              <form action={exitShop}>
                <button className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-sm text-text-2 hover:bg-surface-2 hover:text-text">
                  <ArrowLeft size={18} className="text-text-3" /> Voltar às barbearias
                </button>
              </form>
            ) : (
              <Link href="/admin/plataforma" className="flex items-center gap-3 rounded-xl bg-gold-400/10 px-3 py-2.5 text-sm text-gold-200">
                <Building2 size={18} className="text-gold-300" /> Barbearias
              </Link>
            )}
          </div>
        )}
      </nav>

      <div className="border-t border-line p-4">
        <div className="mb-3 truncate text-sm text-text-2">{userName}</div>
        <form action={logout}>
          <button className="flex items-center gap-2 text-sm text-text-3 hover:text-bad"><LogOut size={16} /> Sair</button>
        </form>
      </div>
    </div>
  );

  return (
    <>
      <div className="sticky top-0 z-30 flex items-center justify-between border-b border-line bg-ink/90 px-4 py-3 backdrop-blur lg:hidden">
        <div className="flex items-center gap-2"><Logo size="sm" /><span className="font-display text-gold-200">{mode === 'shop' ? shopName : 'Plataforma'}</span></div>
        <button aria-label="Abrir menu" onClick={() => setOpen(true)} className="rounded-lg p-2 text-text-2"><Menu /></button>
      </div>

      <aside className="fixed inset-y-0 left-0 z-40 hidden w-64 border-r border-line bg-surface lg:block">{content}</aside>

      {open && (
        <div className="fixed inset-0 z-50 lg:hidden">
          <div className="absolute inset-0 bg-black/70" onClick={() => setOpen(false)} />
          <aside className="absolute inset-y-0 left-0 w-72 border-r border-line bg-surface">
            <button aria-label="Fechar menu" onClick={() => setOpen(false)} className="absolute right-3 top-6 p-1 text-text-3"><X size={20} /></button>
            {content}
          </aside>
        </div>
      )}
    </>
  );
}
