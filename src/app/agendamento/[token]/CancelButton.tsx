'use client';

import { useState, useTransition } from 'react';
import { Loader2 } from 'lucide-react';
import { btn, cx } from '@/components/ui';
import { cancelBooking } from './actions';

export default function CancelButton({ token }: { token: string }) {
  const [confirming, setConfirming] = useState(false);
  const [error, setError] = useState('');
  const [pending, start] = useTransition();

  if (!confirming)
    return <button type="button" onClick={() => setConfirming(true)} className={cx(btn.danger, 'w-full')}>Cancelar agendamento</button>;

  return (
    <div className="rounded-xl border border-bad/30 bg-bad/5 p-4 text-center">
      <p className="text-sm text-text">Tem certeza? O horário será liberado para outro cliente.</p>
      {error && <p className="mt-2 text-sm text-bad">{error}</p>}
      <div className="mt-3 flex justify-center gap-2">
        <button type="button" className={btn.ghost} onClick={() => setConfirming(false)} disabled={pending}>Manter</button>
        <button
          type="button"
          className={btn.danger}
          disabled={pending}
          onClick={() => start(async () => {
            const r = await cancelBooking(token);
            if (!r.ok) setError(r.error);
          })}
        >
          {pending && <Loader2 size={16} className="animate-spin" />} Sim, cancelar
        </button>
      </div>
    </div>
  );
}
