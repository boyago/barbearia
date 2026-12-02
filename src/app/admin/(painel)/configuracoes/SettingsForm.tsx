'use client';

import { useActionState, useState } from 'react';
import { Copy, Check, Loader2, ExternalLink } from 'lucide-react';
import { btn, Card, cx, Label, PageHeader } from '@/components/ui';
import { changePassword, saveSettings } from '@/app/admin/actions';

type Shop = {
  name: string; tagline: string; phone: string; address: string; instagram: string;
  slotInterval: number; bookingDaysAhead: number; minNoticeMin: number; cancelHours: number; plan: string;
};

const PLAN: Record<string, string> = { trial: 'Período de teste', basico: 'Básico', pro: 'Pro' };

export default function SettingsForm({ shop, publicUrl }: { shop: Shop; publicUrl: string }) {
  const [state, action, pending] = useActionState(saveSettings, null);
  const [pwState, pwAction, pwPending] = useActionState(changePassword, null);
  const [copied, setCopied] = useState(false);

  return (
    <>
      <PageHeader title="Configurações" subtitle={`Plano atual: ${PLAN[shop.plan] ?? shop.plan}`} />

      <Card gold className="mb-6 p-5">
        <Label>Link de agendamento para seus clientes</Label>
        <div className="flex flex-wrap gap-2">
          <input readOnly value={publicUrl} className="field min-w-60 flex-1 font-mono text-sm text-gold-200" onFocus={(e) => e.target.select()} />
          <button className={btn.ghost} onClick={() => { navigator.clipboard.writeText(publicUrl); setCopied(true); setTimeout(() => setCopied(false), 2000); }}>
            {copied ? <><Check size={16} /> Copiado</> : <><Copy size={16} /> Copiar</>}
          </button>
          <a className={btn.ghost} href={publicUrl} target="_blank" rel="noreferrer"><ExternalLink size={16} /> Abrir</a>
        </div>
        <p className="mt-2 text-xs text-text-3">Coloque na bio do Instagram, no status do WhatsApp e no Google Meu Negócio.</p>
      </Card>

      <div className="grid gap-6 xl:grid-cols-3">
        <form action={action} className="xl:col-span-2">
          <Card className="p-5">
            <h2 className="mb-4 font-display text-lg text-gold-100">Dados da barbearia</h2>
            <div className="grid gap-4 sm:grid-cols-2">
              <label className="sm:col-span-2"><Label>Nome</Label><input name="name" required defaultValue={shop.name} className="field" /></label>
              <label className="sm:col-span-2"><Label hint="frase de efeito">Slogan</Label><input name="tagline" defaultValue={shop.tagline} className="field" /></label>
              <label><Label hint="com DDD">WhatsApp</Label><input name="phone" defaultValue={shop.phone} placeholder="5511999999999" className="field" /></label>
              <label><Label>Instagram</Label><input name="instagram" defaultValue={shop.instagram} placeholder="@suabarbearia" className="field" /></label>
              <label className="sm:col-span-2"><Label>Endereço</Label><input name="address" defaultValue={shop.address} className="field" /></label>
            </div>

            <h2 className="mb-4 mt-8 font-display text-lg text-gold-100">Regras de agendamento</h2>
            <div className="grid gap-4 sm:grid-cols-2">
              <label>
                <Label>Intervalo entre horários</Label>
                <select name="slotInterval" defaultValue={shop.slotInterval} className="field">
                  {[10, 15, 20, 30, 45, 60].map((n) => <option key={n} value={n}>{n} minutos</option>)}
                </select>
              </label>
              <label><Label>Agendar com até</Label>
                <div className="flex items-center gap-2"><input name="bookingDaysAhead" type="number" min={1} max={180} defaultValue={shop.bookingDaysAhead} className="field" /><span className="text-sm text-text-3">dias</span></div>
              </label>
              <label><Label>Antecedência mínima</Label>
                <div className="flex items-center gap-2"><input name="minNoticeMin" type="number" min={0} max={2880} step={15} defaultValue={shop.minNoticeMin} className="field" /><span className="text-sm text-text-3">min</span></div>
              </label>
              <label><Label>Cliente cancela até</Label>
                <div className="flex items-center gap-2"><input name="cancelHours" type="number" min={0} max={72} defaultValue={shop.cancelHours} className="field" /><span className="text-sm text-text-3">h antes</span></div>
              </label>
            </div>

            <div className="mt-6 flex items-center gap-3">
              <button className={btn.gold} disabled={pending}>{pending && <Loader2 size={16} className="animate-spin" />} Salvar alterações</button>
              {state && <span className={cx('text-sm', state.ok ? 'text-ok' : 'text-bad')}>{state.ok ? state.message : state.error}</span>}
            </div>
          </Card>
        </form>

        <form action={pwAction}>
          <Card className="p-5">
            <h2 className="mb-4 font-display text-lg text-gold-100">Alterar senha</h2>
            <div className="grid gap-4">
              <label><Label>Senha atual</Label><input name="current" type="password" required autoComplete="current-password" className="field" /></label>
              <label><Label hint="mín. 8 caracteres">Nova senha</Label><input name="next" type="password" required minLength={8} autoComplete="new-password" className="field" /></label>
              {pwState && <span className={cx('text-sm', pwState.ok ? 'text-ok' : 'text-bad')}>{pwState.ok ? pwState.message : pwState.error}</span>}
              <button className={btn.ghost} disabled={pwPending}>{pwPending && <Loader2 size={16} className="animate-spin" />} Alterar senha</button>
            </div>
          </Card>
        </form>
      </div>
    </>
  );
}
