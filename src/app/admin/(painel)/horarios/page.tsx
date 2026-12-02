import type { Metadata } from 'next';
import { prisma } from '@/lib/db';
import { requireShop } from '@/lib/session';
import { fmtMin, nowInTz } from '@/lib/time';
import HoursEditor from './HoursEditor';

export const metadata: Metadata = { title: 'Horários e folgas' };

export default async function HoursPage() {
  const { shop } = await requireShop();
  const today = nowInTz(shop.timezone).date;
  const [hours, blocks, barbers] = await Promise.all([
    prisma.shopHour.findMany({ where: { shopId: shop.id }, orderBy: { weekday: 'asc' } }),
    prisma.block.findMany({ where: { shopId: shop.id, date: { gte: today } }, include: { barber: true }, orderBy: [{ date: 'asc' }, { startMin: 'asc' }] }),
    prisma.barber.findMany({ where: { shopId: shop.id, active: true }, orderBy: { sort: 'asc' } }),
  ]);
  const byDay = Array.from({ length: 7 }, (_, wd) => {
    const h = hours.find((x) => x.weekday === wd);
    return {
      weekday: wd, closed: h?.closed ?? true,
      open: fmtMin(h?.openMin ?? 540), close: fmtMin(h?.closeMin ?? 1080),
      breakStart: h?.breakStart != null ? fmtMin(h.breakStart) : '', breakEnd: h?.breakEnd != null ? fmtMin(h.breakEnd) : '',
    };
  });
  return (
    <HoursEditor
      hours={byDay}
      today={today}
      barbers={barbers.map((b) => ({ id: b.id, name: b.name }))}
      blocks={blocks.map((b) => ({ id: b.id, date: b.date, startMin: b.startMin, endMin: b.endMin, reason: b.reason, barber: b.barber?.name ?? null }))}
    />
  );
}
