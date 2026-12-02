'use client';

import { useActionState, useState, useTransition } from 'react';
import { Loader2, Trash2, Plus } from 'lucide-react';
import { fmtDateLong, fmtMin, WEEKDAYS } from '@/lib/time';
import { btn, Card, cx, Label, PageHeader } from '@/components/ui';
import { addBlock, deleteBlock, saveHours } from '@/app/admin/actions';

type Hour = { weekday: number; closed: boolean; open: string; close: string; breakStart: string; breakEnd: string };
type Block = { id: number; date: string; startMin: number; endMin: number; reason: string; barber: string | null };

export default function HoursEditor(p: { hours: Hour[]; blocks: Block[]; barbers: { id: number; name: string }[]; today: string }) {
  const [hours, setHours] = useState(p.hours);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [saving, startSave] = useTransition();
  const [delPending, startDel] = useTransition();
  const [blockState, blockAction, blockPending] = useActionState(addBlock, null);
  const [allDay, setAllDay] = useState(true);

  const upd = (wd: number, patch: Partial<Hour>) => setHours((hs) => hs.map((h) => (h.weekday === wd ? { ...h, ...patch } : h)));
  const order = [1, 2, 3, 4, 5, 6, 0];

  return (
    <>
      <PageHeader title="Horários e folgas" subtitle="Defina quando os clientes podem agendar" />

      <div className="grid gap-6 xl:grid-cols-5">
        <Card className="p-5 xl:col-span-3">
          <h2 className="mb-4 font-display text-lg text-gold-100">Expediente semanal</h2>
          <div className="space-y-2">
            <div className="hidden grid-cols-[110px_80px_1fr_1fr] gap-3 px-1 text-xs uppercase tracking-wider text-text-3 sm:grid">
              <span>Dia</span><span>Aberto</span><span>Horário</span><span>Intervalo (opcional)</span>
            </div>
            {order.map((wd) => {
              const h = hours[wd];
              return (
                <div key={wd} className={cx('grid grid-cols-2 items-center gap-3 rounded-xl border border-line bg-surface-2 p-3 sm:grid-cols-[110px_80px_1fr_1fr]', h.closed && 'opacity-60')}>
                  <span className="font-medium">{WEEKDAYS[wd]}</span>
                  <label className="flex items-center justify-end gap-2 text-sm sm:justify-start">
                    <input type="checkbox" className="h-4 w-4 accent-[#c9a24a]" checked={!h.closed} onChange={(e) => upd(wd, { closed: !e.target.checked })} />
                    <span className="sm:hidden">Aberto</span>
                  </label>
                  <div className="col-span-2 flex items-center gap-2 sm:col-span-1">
                    <input type="time" className="field py-1.5" disabled={h.closed} value={h.open} onChange={(e) => upd(wd, { open: e.target.value })} aria-label="Abre" />
                    <span className="text-text-3">às</span>
                    <input type="time" className="field py-1.5" disabled={h.closed} value={h.close} onChange={(e) => upd(wd, { close: e.target.value })} aria-label="Fecha" />
                  </div>
                  <div className="col-span-2 flex items-center gap-2 sm:col-span-1">
                    <input type="time" className="field py-1.5" disabled={h.closed} value={h.breakStart} onChange={(e) => upd(wd, { breakStart: e.target.value })} aria-label="Início do intervalo" />
                    <span className="text-text-3">às</span>
                    <input type="time" className="field py-1.5" disabled={h.closed} value={h.breakEnd} onChange={(e) => upd(wd, { breakEnd: e.target.value })} aria-label="Fim do intervalo" />
                  </div>
                </div>
              );
            })}
          </div>
          <div className="mt-4 flex items-center gap-3">
            <button className={btn.gold} disabled={saving}
              onClick={() => startSave(async () => {
                const r = await saveHours(hours);
                setMsg(r.ok ? { ok: true, text: r.message ?? 'Salvo.' } : { ok: false, text: r.error });
              })}>
              {saving && <Loader2 size={16} className="animate-spin" />} Salvar horários
            </button>
            {msg && <span className={cx('text-sm', msg.ok ? 'text-ok' : 'text-bad')}>{msg.text}</span>}
          </div>
        </Card>

        <div className="space-y-6 xl:col-span-2">
          <Card className="p-5">
            <h2 className="mb-1 font-display text-lg text-gold-100">Bloquear agenda</h2>
            <p className="mb-4 text-sm text-text-3">Feriados, folgas, médico… o período some do agendamento online.</p>
            <form action={blockAction} className="grid gap-3">
              <div className="grid grid-cols-2 gap-3">
                <label><Label>Data</Label><input type="date" name="date" min={p.today} defaultValue={p.today} required className="field" /></label>
                <label>
                  <Label>Quem</Label>
                  <select name="barberId" className="field">
                    <option value="0">Toda a barbearia</option>
                    {p.barbers.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
                  </select>
                </label>
              </div>
              <label className="flex items-center gap-2 text-sm">
                <input type="checkbox" name="allDay" className="h-4 w-4 accent-[#c9a24a]" checked={allDay} onChange={(e) => setAllDay(e.target.checked)} /> Dia inteiro
              </label>
              {!allDay && (
                <div className="grid grid-cols-2 gap-3">
                  <label><Label>De</Label><input type="time" name="start" required className="field" /></label>
                  <label><Label>Até</Label><input type="time" name="end" required className="field" /></label>
                </div>
              )}
              <label><Label hint="opcional">Motivo</Label><input name="reason" maxLength={80} placeholder="Ex.: Feriado" className="field" /></label>
              {blockState && <p className={cx('text-sm', blockState.ok ? 'text-ok' : 'text-bad')}>{blockState.ok ? blockState.message : blockState.error}</p>}
              <button className={btn.ghost} disabled={blockPending}>{blockPending ? <Loader2 size={16} className="animate-spin" /> : <Plus size={16} />} Adicionar bloqueio</button>
            </form>
          </Card>

          <Card className="p-5">
            <h2 className="mb-3 font-display text-lg text-gold-100">Próximos bloqueios</h2>
            {p.blocks.length ? (
              <ul className="divide-y divide-line">
                {p.blocks.map((b) => (
                  <li key={b.id} className="flex items-center justify-between gap-3 py-2.5 text-sm">
                    <div>
                      <div>{fmtDateLong(b.date)}</div>
                      <div className="text-xs text-text-3">
                        {b.startMin === 0 && b.endMin === 1440 ? 'Dia inteiro' : `${fmtMin(b.startMin)}–${fmtMin(b.endMin)}`} · {b.barber ?? 'Toda a barbearia'}
                        {b.reason && ` · ${b.reason}`}
                      </div>
                    </div>
                    <button className={btn.icon} disabled={delPending} title="Remover" onClick={() => startDel(async () => { await deleteBlock(b.id); })}>
                      <Trash2 size={15} />
                    </button>
                  </li>
                ))}
              </ul>
            ) : <p className="text-sm text-text-3">Nenhum bloqueio agendado.</p>}
          </Card>
        </div>
      </div>
    </>
  );
}
