import type { Metadata } from 'next';
import { prisma } from '@/lib/db';
import { requireShop } from '@/lib/session';
import { nowInTz } from '@/lib/time';
import BarbersManager from './BarbersManager';

export const metadata: Metadata = { title: 'Profissionais' };

export default async function BarbersPage() {
  const { shop } = await requireShop();
  const monthStart = nowInTz(shop.timezone).date.slice(0, 8) + '01';
  const [barbers, stats] = await Promise.all([
    prisma.barber.findMany({ where: { shopId: shop.id }, orderBy: [{ active: 'desc' }, { sort: 'asc' }, { id: 'asc' }] }),
    prisma.appointment.groupBy({
      by: ['barberId'], where: { shopId: shop.id, status: 'completed', date: { gte: monthStart } },
      _count: true, _sum: { priceCents: true },
    }),
  ]);
  return (
    <BarbersManager
      barbers={barbers.map((b) => {
        const s = stats.find((x) => x.barberId === b.id);
        return { id: b.id, name: b.name, title: b.title, active: b.active, monthCount: s?._count ?? 0, monthCents: s?._sum.priceCents ?? 0 };
      })}
    />
  );
}
