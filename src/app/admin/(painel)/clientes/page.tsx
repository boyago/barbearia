import type { Metadata } from 'next';
import { prisma } from '@/lib/db';
import { requireShop } from '@/lib/session';
import { nowInTz, onlyDigits } from '@/lib/time';
import { PageHeader } from '@/components/ui';
import ClientsTable from './ClientsTable';

export const metadata: Metadata = { title: 'Clientes' };

export default async function ClientsPage({ searchParams }: { searchParams: Promise<{ q?: string; ordem?: string }> }) {
  const { shop } = await requireShop();
  const { q = '', ordem = 'recentes' } = await searchParams;
  const today = nowInTz(shop.timezone).date;
  const term = q.trim();
  const digits = onlyDigits(term);

  const clients = await prisma.client.findMany({
    where: {
      shopId: shop.id,
      ...(term ? { OR: [{ name: { contains: term } }, ...(digits.length >= 3 ? [{ phone: { contains: digits } }] : [])] } : {}),
    },
    include: { appointments: { select: { date: true, status: true, priceCents: true } } },
    take: 500,
  });

  const rows = clients.map((c) => {
    const done = c.appointments.filter((a) => a.status === 'completed');
    const past = c.appointments.filter((a) => a.date <= today && a.status !== 'cancelled').map((a) => a.date).sort();
    const next = c.appointments.filter((a) => a.date >= today && a.status === 'confirmed').map((a) => a.date).sort()[0] ?? null;
    return {
      id: c.id, name: c.name, phone: c.phone, notes: c.notes,
      visits: done.length,
      spent: done.reduce((s, a) => s + a.priceCents, 0),
      noShows: c.appointments.filter((a) => a.status === 'no_show').length,
      last: past.at(-1) ?? null,
      next,
    };
  });
  const sorters: Record<string, (a: (typeof rows)[number], b: (typeof rows)[number]) => number> = {
    recentes: (a, b) => (b.last ?? '').localeCompare(a.last ?? ''),
    gasto: (a, b) => b.spent - a.spent,
    visitas: (a, b) => b.visits - a.visits,
    nome: (a, b) => a.name.localeCompare(b.name),
  };
  rows.sort(sorters[ordem] ?? sorters.recentes);

  const total = await prisma.client.count({ where: { shopId: shop.id } });

  return (
    <>
      <PageHeader title="Clientes" subtitle={`${total} clientes cadastrados · criados automaticamente a cada agendamento`} />
      <ClientsTable rows={rows} q={term} ordem={ordem} today={today} />
    </>
  );
}
