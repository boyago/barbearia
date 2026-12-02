'use client';

import { useActionState, useEffect, useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { ChevronLeft, ChevronRight, Plus, Phone, MessageCircle, Loader2, Ban } from 'lucide-react';
import { addDays, fmtBRL, fmtDateLong, fmtMin, fmtPhone } from '@/lib/time';
import { btn, cx, Label, PageHeader, StatusBadge, STATUS } from '@/components/ui';
import Modal from '@/components/admin/Modal';
import { createAppointment, setAppointmentStatus } from '@/app/admin/actions';

type Appt = {
  id: number; barberId: number; startMin: number; endMin: number; status: string; source: string;
  priceCents: number; notes: string; service: string; client: { id: number; name: string; phone: string };
};
type Props = {
  date: string; today: string; nowMin: number; dayStart: number; dayEnd: number;
  hours: { closed: boolean; openMin: number; closeMin: number; breakStart: number | null; breakEnd: number | null } | null;
  barbers: { id: number; name: string }[];
  services: { id: number; name: string; durationMin: number; priceCents: number }[];
  blocks: { id: number; barberId: number | null; startMin: number; endMin: number; reason: string }[];
  appts: Appt[];
};

const PX = 1.6; // pixels por minuto

const TONE: Record<string, string> = {
  confirmed: 'border-gold-500/70 bg-gold-400/12 hover:bg-gold-400/20',
  completed: 'border-ok/50 bg-ok/10 hover:bg-ok/15',
  no_show: 'border-bad/50 bg-bad/10 hover:bg-bad/15',
  cancelled: 'border-line bg-surface-2/60 opacity-60 hover:opacity-90',
};

export default function AgendaBoard(p: Props) {
  const router = useRouter();
  const [selected, setSelected] = useState<Appt | null>(null);
  const [creating, setCreating] = useState<{ barberId?: number; time?: string } | null>(null);
  const [showCancelled, setShowCancelled] = useState(false);

  const go = (d: string) => router.push(`/admin/agenda?d=${d}`);
  const total = p.appts.filter((a) => a.status !== 'cancelled').length;
  const revenue = p.appts.filter((a) => a.status === 'completed').reduce((s, a) => s + a.priceCents, 0);
  const visible = p.appts.filter((a) => showCancelled || a.status !== 'cancelled');
  const height = (p.dayEnd - p.dayStart) * PX;
  const y = (m: number) => (m - p.dayStart) * PX;
  const hourMarks = Array.from({ length: (p.dayEnd - p.dayStart) / 60 + 1 }, (_, i) => p.dayStart + i * 60);

  return (
    <>
      <PageHeader
        title="Agenda"
        subtitle={`${fmtDateLong(p.date)} · ${total} agendamento${total === 1 ? '' : 's'} · ${fmtBRL(revenue)} concluído`}
        actions={<button className={btn.gold} onClick={() => setCreating({})}><Plus size={16} /> Novo agendamento</button>}
      />

      <div className="mb-4 flex flex-wrap items-center gap-2">
        <button className={btn.icon} onClick={() => go(addDays(p.date, -1))} aria-label="Dia anterior"><ChevronLeft size={18} /></button>
        <button className={cx(btn.ghost, 'py-2', p.date === p.today && 'border-gold-500 text-gold-200')} onClick={() => go(p.today)}>Hoje</button>
        <button className={btn.icon} onClick={() => go(addDays(p.date, 1))} aria-label="Próximo dia"><ChevronRight size={18} /></button>
        <input type="date" className="field w-auto py-2" value={p.date} onChange={(e) => e.target.value && go(e.target.value)} />
        <label className="ml-auto flex items-center gap-2 text-sm text-text-2">
          <input type="checkbox" checked={showCancelled} onChange={(e) => setShowCancelled(e.target.checked)} className="accent-[#c9a24a]" />
          Mostrar cancelados
        </label>
      </div>

      {p.hours?.closed && (
        <div className="mb-4 rounded-xl border border-warn/30 bg-warn/10 px-4 py-3 text-sm text-warn">
          A barbearia está fechada neste dia da semana. Você ainda pode encaixar um atendimento manualmente.
        </div>
      )}

      {!p.barbers.length ? (
        <p className="rounded-xl border border-dashed border-line p-10 text-center text-text-3">Cadastre um profissional para usar a agenda.</p>
      ) : (
        <div className="scrollbar-thin overflow-x-auto rounded-2xl border border-line bg-surface">
          <div className="grid" style={{ gridTemplateColumns: `56px repeat(${p.barbers.length}, minmax(180px, 1fr))` }}>
            {/* Cabeçalho */}
            <div className="sticky left-0 z-20 border-b border-line bg-surface" />
            {p.barbers.map((b) => (
              <div key={b.id} className="border-b border-l border-line px-3 py-3 text-center">
                <div className="font-display text-gold-200">{b.name}</div>
                <div className="text-xs text-text-3">{p.appts.filter((a) => a.barberId === b.id && a.status !== 'cancelled').length} horários</div>
              </div>
            ))}

            {/* Régua de horas */}
            <div className="sticky left-0 z-10 bg-surface" style={{ height }}>
              {hourMarks.slice(0, -1).map((m) => (
                <div key={m} className="absolute pl-2 pt-0.5 text-[11px] tabular-nums text-text-3" style={{ top: y(m) }}>
                  {fmtMin(m)}
                </div>
              ))}
            </div>

            {/* Colunas */}
            {p.barbers.map((b) => (
              <div key={b.id} className="relative border-l border-line" style={{ height }}>
                {hourMarks.map((m) => (
                  <div key={m} className="absolute inset-x-0 border-t border-line/50" style={{ top: y(m) }} />
                ))}
                {/* fora do expediente */}
                {p.hours && !p.hours.closed && (
                  <>
                    <div className="absolute inset-x-0 top-0 bg-ink/60" style={{ height: Math.max(0, y(p.hours.openMin)) }} />
                    <div className="absolute inset-x-0 bottom-0 bg-ink/60" style={{ top: y(p.hours.closeMin) }} />
                    {p.hours.breakStart != null && p.hours.breakEnd != null && (
                      <div className="absolute inset-x-0 flex items-center justify-center bg-[repeating-linear-gradient(135deg,transparent_0_6px,rgba(201,162,74,0.06)_6px_12px)] text-[11px] text-text-3"
                        style={{ top: y(p.hours.breakStart), height: (p.hours.breakEnd - p.hours.breakStart) * PX }}>
                        Intervalo
                      </div>
                    )}
                  </>
                )}
                {/* clique em área vazia cria agendamento */}
                <button
                  type="button"
                  aria-label={`Novo horário com ${b.name}`}
                  className="absolute inset-0 cursor-copy"
                  onClick={(e) => {
                    const rect = e.currentTarget.getBoundingClientRect();
                    const min = p.dayStart + Math.floor((e.clientY - rect.top) / PX / 15) * 15;
                    setCreating({ barberId: b.id, time: fmtMin(min) });
                  }}
                />
                {p.blocks.filter((bl) => bl.barberId == null || bl.barberId === b.id).map((bl) => (
                  <div key={bl.id} className="absolute inset-x-1 flex items-center justify-center gap-1 rounded-lg border border-line bg-surface-3/90 text-xs text-text-3"
                    style={{ top: y(Math.max(bl.startMin, p.dayStart)), height: (Math.min(bl.endMin, p.dayEnd) - Math.max(bl.startMin, p.dayStart)) * PX }}>
                    <Ban size={12} /> {bl.reason || 'Bloqueado'}
                  </div>
                ))}
                {visible.filter((a) => a.barberId === b.id).map((a) => (
                  <button
                    key={a.id}
                    type="button"
                    onClick={() => setSelected(a)}
                    className={cx('absolute inset-x-1 overflow-hidden rounded-lg border-l-[3px] border px-2 py-1 text-left transition', TONE[a.status])}
                    style={{ top: y(a.startMin) + 1, height: Math.max(22, (a.endMin - a.startMin) * PX - 2) }}
                  >
                    <div className="flex items-center justify-between gap-1 text-[11px] tabular-nums text-text-2">
                      <span>{fmtMin(a.startMin)}–{fmtMin(a.endMin)}</span>
                      {a.source === 'online' && <span className="text-gold-400">online</span>}
                    </div>
                    <div className={cx('truncate text-sm font-medium', a.status === 'cancelled' && 'line-through')}>{a.client.name}</div>
                    <div className="truncate text-xs text-text-3">{a.service}</div>
                  </button>
                ))}
                {p.date === p.today && p.nowMin >= p.dayStart && p.nowMin <= p.dayEnd && (
                  <div className="pointer-events-none absolute inset-x-0 z-10 h-0.5 bg-bad" style={{ top: y(p.nowMin) }}>
                    <span className="absolute -left-1 -top-1 h-2.5 w-2.5 rounded-full bg-bad" />
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      <div className="mt-3 flex flex-wrap gap-3 text-xs text-text-3">
        {Object.entries(STATUS).map(([k, v]) => (
          <span key={k} className="flex items-center gap-1.5">
            <i className={cx('inline-block h-3 w-3 rounded-sm border', TONE[k])} /> {v.label}
          </span>
        ))}
        <span>· Clique num espaço vazio para encaixar um cliente.</span>
      </div>

      {selected && <ApptModal appt={selected} date={p.date} barber={p.barbers.find((b) => b.id === selected.barberId)?.name ?? ''} onClose={() => setSelected(null)} />}
      {creating && <NewApptModal {...p} initial={creating} onClose={() => setCreating(null)} />}
    </>
  );
}

function ApptModal({ appt: a, barber, date, onClose }: { appt: Appt; barber: string; date: string; onClose: () => void }) {
  const [pending, start] = useTransition();
  const [error, setError] = useState('');
  const set = (s: 'confirmed' | 'completed' | 'cancelled' | 'no_show') => start(async () => {
    const r = await setAppointmentStatus(a.id, s);
    if (r.ok) onClose(); else setError(r.error);
  });
  const wa = `https://wa.me/55${a.client.phone.replace(/^55/, '')}?text=${encodeURIComponent(`Olá ${a.client.name.split(' ')[0]}! Passando para lembrar do seu horário: ${a.service}, ${fmtDateLong(date)} às ${fmtMin(a.startMin)}.`)}`;

  return (
    <Modal title={a.client.name} onClose={onClose}>
      <div className="flex items-center gap-2"><StatusBadge status={a.status} /><span className="text-xs text-text-3">via {a.source === 'online' ? 'agendamento online' : 'balcão'}</span></div>
      <dl className="mt-4 grid grid-cols-2 gap-3 text-sm">
        <div><dt className="text-text-3">Serviço</dt><dd>{a.service}</dd></div>
        <div><dt className="text-text-3">Valor</dt><dd className="text-gold-300">{fmtBRL(a.priceCents)}</dd></div>
        <div><dt className="text-text-3">Horário</dt><dd>{fmtMin(a.startMin)} – {fmtMin(a.endMin)}</dd></div>
        <div><dt className="text-text-3">Profissional</dt><dd>{barber}</dd></div>
        <div className="col-span-2"><dt className="text-text-3">Telefone</dt><dd>{fmtPhone(a.client.phone)}</dd></div>
        {a.notes && <div className="col-span-2"><dt className="text-text-3">Observações</dt><dd className="whitespace-pre-wrap">{a.notes}</dd></div>}
      </dl>
      <div className="mt-4 flex gap-2">
        <a className={cx(btn.ghost, 'flex-1 py-2')} href={wa} target="_blank" rel="noreferrer"><MessageCircle size={16} /> WhatsApp</a>
        <a className={cx(btn.ghost, 'flex-1 py-2')} href={`tel:${a.client.phone}`}><Phone size={16} /> Ligar</a>
      </div>
      <div className="divider-gold my-5" />
      {error && <p className="mb-3 text-sm text-bad">{error}</p>}
      <div className="grid grid-cols-2 gap-2">
        {a.status !== 'completed' && <button disabled={pending} className={cx(btn.gold, 'col-span-2')} onClick={() => set('completed')}>{pending && <Loader2 size={16} className="animate-spin" />} Concluir atendimento</button>}
        {a.status !== 'confirmed' && <button disabled={pending} className={btn.ghost} onClick={() => set('confirmed')}>Voltar p/ confirmado</button>}
        {a.status !== 'no_show' && <button disabled={pending} className={btn.ghost} onClick={() => set('no_show')}>Não compareceu</button>}
        {a.status !== 'cancelled' && <button disabled={pending} className={btn.danger} onClick={() => set('cancelled')}>Cancelar</button>}
      </div>
    </Modal>
  );
}

function NewApptModal(p: Props & { initial: { barberId?: number; time?: string }; onClose: () => void }) {
  const [state, action, pending] = useActionState(createAppointment, null);
  const [serviceId, setServiceId] = useState(p.services[0]?.id ?? 0);
  const svc = p.services.find((s) => s.id === serviceId);
  useEffect(() => { if (state?.ok) p.onClose(); }, [state, p]);

  return (
    <Modal title="Novo agendamento" onClose={p.onClose}>
      <form action={action} className="grid gap-4">
        <div className="grid grid-cols-2 gap-3">
          <label><Label>Data</Label><input name="date" type="date" defaultValue={p.date} required className="field" /></label>
          <label><Label>Horário</Label><input name="time" type="time" step={300} defaultValue={p.initial.time ?? ''} required className="field" /></label>
        </div>
        <label>
          <Label>Serviço</Label>
          <select name="serviceId" className="field" value={serviceId} onChange={(e) => setServiceId(Number(e.target.value))}>
            {p.services.map((s) => <option key={s.id} value={s.id}>{s.name} · {s.durationMin} min · {fmtBRL(s.priceCents)}</option>)}
          </select>
        </label>
        <label>
          <Label>Profissional</Label>
          <select name="barberId" className="field" defaultValue={p.initial.barberId ?? p.barbers[0]?.id}>
            {p.barbers.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
          </select>
        </label>
        <div className="grid gap-3 sm:grid-cols-2">
          <label><Label>Cliente</Label><input name="name" required minLength={2} className="field" placeholder="Nome" /></label>
          <label><Label>Telefone</Label><input name="phone" required inputMode="tel" className="field" placeholder="(11) 99999-9999" /></label>
        </div>
        <label><Label hint="opcional">Observações</Label><input name="notes" className="field" /></label>
        {svc && <p className="text-xs text-text-3">Duração {svc.durationMin} min · {fmtBRL(svc.priceCents)}</p>}
        {state && !state.ok && <p className="rounded-lg border border-bad/40 bg-bad/10 px-3 py-2 text-sm text-bad">{state.error}</p>}
        <button className={cx(btn.gold, 'py-3')} disabled={pending}>{pending && <Loader2 size={16} className="animate-spin" />} Salvar agendamento</button>
      </form>
    </Modal>
  );
}
