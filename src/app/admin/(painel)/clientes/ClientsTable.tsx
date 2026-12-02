'use client';

import { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { Search, MessageCircle, StickyNote, Loader2 } from 'lucide-react';
import { diffDays, fmtBRL, fmtPhone } from '@/lib/time';
import { btn, Card, cx } from '@/components/ui';
import Modal from '@/components/admin/Modal';
import { saveClientNotes } from '@/app/admin/actions';

type Row = { id: number; name: string; phone: string; notes: string; visits: number; spent: number; noShows: number; last: string | null; next: string | null };

const fmtD = (d: string | null) => (d ? `${d.slice(8)}/${d.slice(5, 7)}/${d.slice(2, 4)}` : '—');

export default function ClientsTable({ rows, q, ordem, today }: { rows: Row[]; q: string; ordem: string; today: string }) {
  const router = useRouter();
  const [term, setTerm] = useState(q);
  const [editing, setEditing] = useState<Row | null>(null);

  const nav = (next: { q?: string; ordem?: string }) => {
    const sp = new URLSearchParams({ q: next.q ?? term, ordem: next.ordem ?? ordem });
    router.push(`/admin/clientes?${sp}`);
  };

  return (
    <>
      <div className="mb-4 flex flex-wrap gap-2">
        <form className="relative min-w-60 flex-1" onSubmit={(e) => { e.preventDefault(); nav({ q: term }); }}>
          <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-text-3" />
          <input className="field pl-9" placeholder="Buscar por nome ou telefone" value={term} onChange={(e) => setTerm(e.target.value)} />
        </form>
        <select className="field w-auto" value={ordem} onChange={(e) => nav({ ordem: e.target.value })} aria-label="Ordenar">
          <option value="recentes">Visita mais recente</option>
          <option value="gasto">Maior gasto</option>
          <option value="visitas">Mais visitas</option>
          <option value="nome">Nome (A–Z)</option>
        </select>
      </div>

      <Card className="overflow-hidden">
        <div className="scrollbar-thin overflow-x-auto">
          <table className="w-full min-w-[760px] text-sm">
            <thead className="border-b border-line text-left text-xs uppercase tracking-wider text-text-3">
              <tr>
                <th className="px-4 py-3 font-medium">Cliente</th>
                <th className="px-4 py-3 font-medium">Telefone</th>
                <th className="px-4 py-3 text-right font-medium">Visitas</th>
                <th className="px-4 py-3 text-right font-medium">Total gasto</th>
                <th className="px-4 py-3 font-medium">Última visita</th>
                <th className="px-4 py-3 font-medium">Próximo</th>
                <th className="px-4 py-3" />
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {rows.map((r) => {
                const away = r.last ? diffDays(r.last, today) : null;
                return (
                  <tr key={r.id} className="hover:bg-surface-2/60">
                    <td className="px-4 py-3">
                      <div className="font-medium text-text">{r.name}</div>
                      <div className="flex gap-2 text-xs">
                        {r.noShows > 0 && <span className="text-bad">{r.noShows} falta{r.noShows > 1 ? 's' : ''}</span>}
                        {away != null && away > 45 && !r.next && <span className="text-warn">sumido há {away} dias</span>}
                        {r.notes && <span className="truncate text-text-3" title={r.notes}>📝 {r.notes.slice(0, 40)}</span>}
                      </div>
                    </td>
                    <td className="px-4 py-3 tabular-nums text-text-2">{fmtPhone(r.phone)}</td>
                    <td className="px-4 py-3 text-right tabular-nums">{r.visits}</td>
                    <td className="px-4 py-3 text-right tabular-nums text-gold-300">{fmtBRL(r.spent)}</td>
                    <td className="px-4 py-3 tabular-nums text-text-2">{fmtD(r.last)}</td>
                    <td className="px-4 py-3 tabular-nums text-text-2">{fmtD(r.next)}</td>
                    <td className="px-4 py-3">
                      <div className="flex justify-end gap-1.5">
                        <button className={btn.icon} title="Anotações" onClick={() => setEditing(r)}><StickyNote size={16} /></button>
                        <a className={btn.icon} title="WhatsApp" target="_blank" rel="noreferrer"
                          href={`https://wa.me/55${r.phone.replace(/^55/, '')}?text=${encodeURIComponent(`Olá ${r.name.split(' ')[0]}! `)}`}>
                          <MessageCircle size={16} />
                        </a>
                      </div>
                    </td>
                  </tr>
                );
              })}
              {!rows.length && (
                <tr><td colSpan={7} className="px-4 py-12 text-center text-text-3">Nenhum cliente encontrado.</td></tr>
              )}
            </tbody>
          </table>
        </div>
      </Card>

      {editing && <NotesModal row={editing} onClose={() => setEditing(null)} />}
    </>
  );
}

function NotesModal({ row, onClose }: { row: Row; onClose: () => void }) {
  const [notes, setNotes] = useState(row.notes);
  const [pending, start] = useTransition();
  return (
    <Modal title={`Anotações · ${row.name}`} onClose={onClose}>
      <textarea className="field min-h-32" maxLength={500} value={notes} onChange={(e) => setNotes(e.target.value)}
        placeholder="Preferências de corte, alergias, aniversário…" />
      <button
        className={cx(btn.gold, 'mt-4 w-full')} disabled={pending}
        onClick={() => start(async () => { await saveClientNotes(row.id, notes); onClose(); })}
      >
        {pending && <Loader2 size={16} className="animate-spin" />} Salvar
      </button>
    </Modal>
  );
}
