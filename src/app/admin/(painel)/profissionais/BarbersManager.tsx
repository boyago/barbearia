'use client';

import { useActionState, useEffect, useState, useTransition } from 'react';
import { Plus, Pencil, UserCheck, UserMinus, Loader2 } from 'lucide-react';
import { fmtBRL } from '@/lib/time';
import { btn, Card, cx, Label, PageHeader } from '@/components/ui';
import Modal from '@/components/admin/Modal';
import { saveBarber, toggleBarber } from '@/app/admin/actions';

type Barber = { id: number; name: string; title: string; active: boolean; monthCount: number; monthCents: number };

export default function BarbersManager({ barbers }: { barbers: Barber[] }) {
  const [editing, setEditing] = useState<Barber | 'new' | null>(null);
  const [pending, start] = useTransition();

  return (
    <>
      <PageHeader
        title="Profissionais"
        subtitle="Cada profissional ganha uma coluna na agenda"
        actions={<button className={btn.gold} onClick={() => setEditing('new')}><Plus size={16} /> Novo profissional</button>}
      />
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {barbers.map((b) => (
          <Card key={b.id} gold={b.active} className={cx('p-5', !b.active && 'opacity-50')}>
            <div className="flex items-center gap-3">
              <span className="flex h-12 w-12 items-center justify-center rounded-full border border-gold-600 bg-ink font-display text-xl text-gold-300">{b.name[0]}</span>
              <div className="min-w-0 flex-1">
                <div className="truncate font-medium">{b.name}</div>
                <div className="truncate text-sm text-text-3">{b.title || '—'}</div>
              </div>
            </div>
            <div className="mt-4 grid grid-cols-2 gap-3 border-t border-line pt-4 text-sm">
              <div><div className="text-xs text-text-3">Atendimentos no mês</div><div className="font-display text-xl">{b.monthCount}</div></div>
              <div><div className="text-xs text-text-3">Faturado no mês</div><div className="font-display text-xl text-gold-300">{fmtBRL(b.monthCents)}</div></div>
            </div>
            <div className="mt-4 flex gap-2">
              <button className={cx(btn.ghost, 'flex-1 py-2')} onClick={() => setEditing(b)}><Pencil size={15} /> Editar</button>
              <button className={cx(btn.ghost, 'flex-1 py-2')} disabled={pending} onClick={() => start(async () => { await toggleBarber(b.id); })}>
                {b.active ? <><UserMinus size={15} /> Desativar</> : <><UserCheck size={15} /> Ativar</>}
              </button>
            </div>
          </Card>
        ))}
      </div>
      {editing && <BarberModal barber={editing === 'new' ? null : editing} onClose={() => setEditing(null)} />}
    </>
  );
}

function BarberModal({ barber, onClose }: { barber: Barber | null; onClose: () => void }) {
  const [state, action, pending] = useActionState(saveBarber, null);
  useEffect(() => { if (state?.ok) onClose(); }, [state, onClose]);
  return (
    <Modal title={barber ? 'Editar profissional' : 'Novo profissional'} onClose={onClose}>
      <form action={action} className="grid gap-4">
        {barber && <input type="hidden" name="id" value={barber.id} />}
        <label><Label>Nome</Label><input name="name" required defaultValue={barber?.name} className="field" /></label>
        <label><Label hint="aparece para o cliente">Especialidade</Label><input name="title" defaultValue={barber?.title} placeholder="Ex.: Especialista em barba" className="field" /></label>
        {state && !state.ok && <p className="text-sm text-bad">{state.error}</p>}
        <button className={cx(btn.gold, 'py-3')} disabled={pending}>{pending && <Loader2 size={16} className="animate-spin" />} Salvar</button>
      </form>
    </Modal>
  );
}
