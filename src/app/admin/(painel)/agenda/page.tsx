import type { Metadata } from 'next';
import { prisma } from '@/lib/db';
import { requireShop } from '@/lib/session';
import { isDate, nowInTz, weekdayOf } from '@/lib/time';
import AgendaBoard from './AgendaBoard';

export const metadata: Metadata = { title: 'Agenda' };

export default async function AgendaPage({ searchParams }: { searchParams: Promise<{ d?: string }> }) {
  const { shop } = await requireShop();
  const now = nowInTz(shop.timezone);
  const { d } = await searchParams;
  const date = isDate(d) ? d : now.date;

  const [barbers, services, appts, blocks, hours] = await Promise.all([
    prisma.barber.findMany({ where: { shopId: shop.id, active: true }, orderBy: [{ sort: 'asc' }, { id: 'asc' }] }),
    prisma.service.findMany({ where: { shopId: shop.id, active: true }, orderBy: [{ sort: 'asc' }, { id: 'asc' }] }),
    prisma.appointment.findMany({
      where: { shopId: shop.id, date },
      include: { client: true, service: true },
      orderBy: { startMin: 'asc' },
    }),
    prisma.block.findMany({ where: { shopId: shop.id, date } }),
    prisma.shopHour.findMany({ where: { shopId: shop.id } }),
  ]);

  const h = hours.find((x) => x.weekday === weekdayOf(date));
  const open = hours.filter((x) => !x.closed);
  const dayStart = Math.floor(Math.min(...open.map((x) => x.openMin), 480) / 60) * 60;
  const dayEnd = Math.ceil(Math.max(...open.map((x) => x.closeMin), 1140) / 60) * 60;

  return (
    <AgendaBoard
      date={date}
      today={now.date}
      nowMin={now.minutes}
      dayStart={dayStart}
      dayEnd={dayEnd}
      hours={h ? { closed: h.closed, openMin: h.openMin, closeMin: h.closeMin, breakStart: h.breakStart, breakEnd: h.breakEnd } : null}
      barbers={barbers.map((b) => ({ id: b.id, name: b.name }))}
      services={services.map((s) => ({ id: s.id, name: s.name, durationMin: s.durationMin, priceCents: s.priceCents }))}
      blocks={blocks.map((b) => ({ id: b.id, barberId: b.barberId, startMin: b.startMin, endMin: b.endMin, reason: b.reason }))}
      appts={appts.map((a) => ({
        id: a.id, barberId: a.barberId, startMin: a.startMin, endMin: a.endMin, status: a.status, source: a.source,
        priceCents: a.priceCents, notes: a.notes, service: a.service.name,
        client: { id: a.client.id, name: a.client.name, phone: a.client.phone },
      }))}
    />
  );
}
