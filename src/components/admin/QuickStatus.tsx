'use client';

import { useTransition } from 'react';
import { Check, UserX, Loader2 } from 'lucide-react';
import { setAppointmentStatus } from '@/app/admin/actions';
import { cx } from '@/components/ui';

/** Botões rápidos para dar baixa: concluído ou falta. */
export default function QuickStatus({ id, compact }: { id: number; compact?: boolean }) {
  const [pending, start] = useTransition();
  const run = (s: 'completed' | 'no_show') => start(async () => {
    const r = await setAppointmentStatus(id, s);
    if (!r.ok) alert(r.error);
  });
  if (pending) return <Loader2 size={16} className="animate-spin text-text-3" />;
  return (
    <span className="flex shrink-0 gap-1.5">
      <button
        type="button" onClick={() => run('completed')} title="Marcar como concluído"
        className={cx('inline-flex items-center gap-1 rounded-lg border border-ok/30 text-ok hover:bg-ok/10', compact ? 'p-1' : 'px-2.5 py-1 text-xs')}
      >
        <Check size={14} />{!compact && 'Concluir'}
      </button>
      <button
        type="button" onClick={() => run('no_show')} title="Cliente não compareceu"
        className={cx('inline-flex items-center gap-1 rounded-lg border border-line text-text-3 hover:border-bad/40 hover:text-bad', compact ? 'p-1' : 'px-2.5 py-1 text-xs')}
      >
        <UserX size={14} />{!compact && 'Faltou'}
      </button>
    </span>
  );
}
