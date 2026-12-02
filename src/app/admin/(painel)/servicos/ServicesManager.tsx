'use client';

import { useActionState, useEffect, useState, useTransition } from 'react';
import { Plus, Pencil, Clock, Eye, EyeOff, Loader2 } from 'lucide-react';
import { fmtBRL } from '@/lib/time';
import { btn, Card, cx, Label, PageHeader } from '@/components/ui';
import Modal from '@/components/admin/Modal';
import { saveService, toggleService } from '@/app/admin/actions';
import { SERVICE_IMAGES } from '@/lib/images';

type Service = { id: number; name: string; description: string; image: string; durationMin: number; priceCents: number; active: boolean; count30: number };

export default function ServicesManager({ services }: { services: Service[] }) {
  const [editing, setEditing] = useState<Service | 'new' | null>(null);
  const [pending, start] = useTransition();

  return (
    <>
      <PageHeader
        title="Serviços"
        subtitle="O que aparece para o cliente na hora de agendar"
        actions={<button className={btn.gold} onClick={() => setEditing('new')}><Plus size={16} /> Novo serviço</button>}
      />
      <div className="grid gap-3 md:grid-cols-2">
        {services.map((s) => (
          <Card key={s.id} className={cx('flex items-start justify-between gap-4 p-5', !s.active && 'opacity-50')}>
            {s.image && <img src={s.image} alt="" className="h-16 w-16 shrink-0 rounded-xl border border-gold-700/40 object-cover" />}
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-2">
                <h3 className="font-medium text-text">{s.name}</h3>
                {!s.active && <span className="rounded-full border border-line px-2 text-[11px] text-text-3">oculto</span>}
              </div>
              {s.description && <p className="mt-0.5 text-sm text-text-3">{s.description}</p>}
              <p className="mt-2 flex flex-wrap items-center gap-3 text-xs text-text-2">
                <span className="inline-flex items-center gap-1"><Clock size={12} /> {s.durationMin} min</span>
                <span>{s.count30} atendimentos em 30 dias</span>
              </p>
            </div>
            <div className="flex shrink-0 flex-col items-end gap-3">
              <span className="font-display text-xl text-gold-300">{fmtBRL(s.priceCents)}</span>
              <div className="flex gap-1.5">
                <button className={btn.icon} title="Editar" onClick={() => setEditing(s)}><Pencil size={15} /></button>
                <button className={btn.icon} disabled={pending} title={s.active ? 'Ocultar do agendamento' : 'Mostrar no agendamento'}
                  onClick={() => start(async () => { await toggleService(s.id); })}>
                  {s.active ? <EyeOff size={15} /> : <Eye size={15} />}
                </button>
              </div>
            </div>
          </Card>
        ))}
      </div>
      {!services.length && <p className="rounded-xl border border-dashed border-line p-10 text-center text-text-3">Nenhum serviço ainda.</p>}
      {editing && <ServiceModal service={editing === 'new' ? null : editing} onClose={() => setEditing(null)} />}
    </>
  );
}

function ServiceModal({ service, onClose }: { service: Service | null; onClose: () => void }) {
  const [state, action, pending] = useActionState(saveService, null);
  const [image, setImage] = useState(service?.image ?? '');
  useEffect(() => { if (state?.ok) onClose(); }, [state, onClose]);
  return (
    <Modal title={service ? 'Editar serviço' : 'Novo serviço'} onClose={onClose}>
      <form action={action} className="grid gap-4">
        {service && <input type="hidden" name="id" value={service.id} />}
        <label><Label>Nome</Label><input name="name" required defaultValue={service?.name} className="field" /></label>
        <label><Label hint="opcional">Descrição</Label><input name="description" defaultValue={service?.description} maxLength={140} className="field" /></label>
        <div>
          <Label hint="aparece para o cliente">Imagem</Label>
          <input type="hidden" name="image" value={image} />
          <div className="grid grid-cols-4 gap-2 sm:grid-cols-7">
            <button type="button" onClick={() => setImage('')}
              className={cx('flex aspect-square items-center justify-center rounded-lg border text-[11px] text-text-3', image === '' ? 'border-gold-400' : 'border-line')}>
              Nenhuma
            </button>
            {SERVICE_IMAGES.map((img) => (
              <button key={img.path} type="button" onClick={() => setImage(img.path)} title={img.label}
                className={cx('aspect-square overflow-hidden rounded-lg border-2', image === img.path ? 'border-gold-400' : 'border-transparent opacity-70 hover:opacity-100')}>
                <img src={img.path} alt={img.label} className="h-full w-full object-cover" />
              </button>
            ))}
          </div>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <label><Label>Duração (min)</Label><input name="durationMin" type="number" min={5} step={5} required defaultValue={service?.durationMin ?? 30} className="field" /></label>
          <label><Label>Preço (R$)</Label><input name="price" inputMode="decimal" required defaultValue={service ? (service.priceCents / 100).toFixed(2).replace('.', ',') : ''} placeholder="50,00" className="field" /></label>
        </div>
        {state && !state.ok && <p className="text-sm text-bad">{state.error}</p>}
        <button className={cx(btn.gold, 'py-3')} disabled={pending}>{pending && <Loader2 size={16} className="animate-spin" />} Salvar</button>
      </form>
    </Modal>
  );
}
