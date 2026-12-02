'use client';

import { useActionState, useEffect, useState, useTransition } from 'react';
import { Plus, LogIn, Power, Loader2, ExternalLink, Building2, CalendarCheck, Crown } from 'lucide-react';
import { btn, Card, cx, Label, PageHeader } from '@/components/ui';
import Modal from '@/components/admin/Modal';
import { createShopAction, enterShop, setShopPlan, toggleShopActive } from '@/app/admin/actions';

type Shop = {
  id: number; name: string; slug: string; plan: string; active: boolean; createdAt: string;
  owner: { name: string; email: string } | null; barbers: number; clients: number; appts30: number;
};

const PLANS = [
  { v: 'trial', l: 'Teste' },
  { v: 'basico', l: 'Básico' },
  { v: 'pro', l: 'Pro' },
];

export default function PlatformView({ shops }: { shops: Shop[] }) {
  const [creating, setCreating] = useState(false);
  const [pending, start] = useTransition();
  const active = shops.filter((s) => s.active);
  const paying = active.filter((s) => s.plan !== 'trial').length;

  return (
    <>
      <PageHeader
        title="Barbearias"
        subtitle="Gerencie os clientes da sua plataforma"
        actions={<button className={btn.gold} onClick={() => setCreating(true)}><Plus size={16} /> Nova barbearia</button>}
      />

      <div className="mb-6 grid gap-4 sm:grid-cols-3">
        {[
          { l: 'Barbearias ativas', v: active.length, i: Building2 },
          { l: 'Em plano pago', v: paying, i: Crown },
          { l: 'Agendamentos (30 dias)', v: shops.reduce((s, x) => s + x.appts30, 0), i: CalendarCheck },
        ].map(({ l, v, i: Icon }) => (
          <Card key={l} className="p-5">
            <div className="flex items-center justify-between text-sm text-text-2">{l}<Icon size={18} className="text-gold-500" /></div>
            <div className="mt-2 font-display text-3xl">{v.toLocaleString('pt-BR')}</div>
          </Card>
        ))}
      </div>

      <Card className="overflow-hidden">
        <div className="scrollbar-thin overflow-x-auto">
          <table className="w-full min-w-[860px] text-sm">
            <thead className="border-b border-line text-left text-xs uppercase tracking-wider text-text-3">
              <tr>
                <th className="px-4 py-3 font-medium">Barbearia</th>
                <th className="px-4 py-3 font-medium">Responsável</th>
                <th className="px-4 py-3 font-medium">Plano</th>
                <th className="px-4 py-3 text-right font-medium">Profiss.</th>
                <th className="px-4 py-3 text-right font-medium">Clientes</th>
                <th className="px-4 py-3 text-right font-medium">Agend. 30d</th>
                <th className="px-4 py-3" />
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {shops.map((s) => (
                <tr key={s.id} className={cx('hover:bg-surface-2/60', !s.active && 'opacity-50')}>
                  <td className="px-4 py-3">
                    <div className="font-medium">{s.name}</div>
                    <a href={`/b/${s.slug}`} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-xs text-gold-400 hover:text-gold-200">
                      /b/{s.slug} <ExternalLink size={11} />
                    </a>
                  </td>
                  <td className="px-4 py-3 text-text-2">
                    {s.owner ? <><div>{s.owner.name}</div><div className="text-xs text-text-3">{s.owner.email}</div></> : '—'}
                  </td>
                  <td className="px-4 py-3">
                    <select className="field w-auto py-1 text-xs" defaultValue={s.plan} disabled={pending}
                      onChange={(e) => { const v = e.target.value; start(async () => { await setShopPlan(s.id, v); }); }} aria-label="Plano">
                      {PLANS.map((p) => <option key={p.v} value={p.v}>{p.l}</option>)}
                    </select>
                  </td>
                  <td className="px-4 py-3 text-right tabular-nums">{s.barbers}</td>
                  <td className="px-4 py-3 text-right tabular-nums">{s.clients}</td>
                  <td className="px-4 py-3 text-right tabular-nums">{s.appts30}</td>
                  <td className="px-4 py-3">
                    <div className="flex justify-end gap-1.5">
                      <form action={enterShop.bind(null, s.id)}>
                        <button className={cx(btn.ghost, 'px-3 py-1.5')} title="Abrir o painel desta barbearia"><LogIn size={15} /> Entrar</button>
                      </form>
                      <button className={btn.icon} disabled={pending} title={s.active ? 'Desativar' : 'Ativar'}
                        onClick={() => {
                          if (s.active && !confirm(`Desativar "${s.name}"? A página de agendamento sai do ar e o dono não consegue entrar.`)) return;
                          start(async () => { await toggleShopActive(s.id); });
                        }}>
                        <Power size={15} className={s.active ? 'text-ok' : 'text-text-3'} />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>

      {creating && <NewShopModal onClose={() => setCreating(false)} />}
    </>
  );
}

function NewShopModal({ onClose }: { onClose: () => void }) {
  const [state, action, pending] = useActionState(createShopAction, null);
  const [slug, setSlug] = useState('');
  const [touched, setTouched] = useState(false);
  useEffect(() => { if (state?.ok) onClose(); }, [state, onClose]);
  const slugify = (v: string) => v.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40);

  return (
    <Modal title="Nova barbearia" onClose={onClose}>
      <form action={action} className="grid gap-4">
        <label><Label>Nome da barbearia</Label>
          <input name="name" required className="field" onChange={(e) => !touched && setSlug(slugify(e.target.value))} />
        </label>
        <label><Label hint="endereço da página">Link</Label>
          <div className="flex items-center gap-2"><span className="text-sm text-text-3">/b/</span>
            <input name="slug" required className="field" value={slug} onChange={(e) => { setTouched(true); setSlug(slugify(e.target.value)); }} />
          </div>
        </label>
        <label><Label>Plano</Label>
          <select name="plan" className="field" defaultValue="trial">{PLANS.map((p) => <option key={p.v} value={p.v}>{p.l}</option>)}</select>
        </label>
        <div className="divider-gold" />
        <p className="text-sm text-text-2">Acesso do dono da barbearia</p>
        <label><Label>Nome</Label><input name="ownerName" required className="field" /></label>
        <label><Label>E-mail</Label><input name="ownerEmail" type="email" required className="field" autoComplete="off" /></label>
        <label><Label hint="mín. 8 caracteres">Senha inicial</Label><input name="ownerPassword" type="text" required minLength={8} className="field" autoComplete="off" /></label>
        {state && !state.ok && <p className="text-sm text-bad">{state.error}</p>}
        <button className={cx(btn.gold, 'py-3')} disabled={pending}>{pending && <Loader2 size={16} className="animate-spin" />} Criar barbearia</button>
      </form>
    </Modal>
  );
}
