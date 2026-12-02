'use client';

import { useActionState } from 'react';
import { Loader2 } from 'lucide-react';
import { btn, cx, Label } from '@/components/ui';
import { login } from '../actions';

export default function LoginForm() {
  const [state, action, pending] = useActionState(login, null);
  return (
    <form action={action} className="grid gap-4">
      <label>
        <Label>E-mail</Label>
        <input name="email" type="email" required autoComplete="username" className="field" />
      </label>
      <label>
        <Label>Senha</Label>
        <input name="password" type="password" required autoComplete="current-password" className="field" />
      </label>
      {state && !state.ok && <p className="rounded-lg border border-bad/40 bg-bad/10 px-3 py-2 text-sm text-bad">{state.error}</p>}
      <button className={cx(btn.gold, 'mt-1 py-3')} disabled={pending}>
        {pending && <Loader2 size={16} className="animate-spin" />} Entrar
      </button>
    </form>
  );
}
