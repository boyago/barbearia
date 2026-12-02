import type { Metadata } from 'next';
import { prisma } from '@/lib/db';
import { requireShop } from '@/lib/session';
import { addDays, nowInTz } from '@/lib/time';
import ServicesManager from './ServicesManager';

export const metadata: Metadata = { title: 'Serviços' };

export default async function ServicesPage() {
  const { shop } = await requireShop();
  const from = addDays(nowInTz(shop.timezone).date, -29);
  const [services, stats] = await Promise.all([
    prisma.service.findMany({ where: { shopId: shop.id }, orderBy: [{ active: 'desc' }, { sort: 'asc' }, { id: 'asc' }] }),
    prisma.appointment.groupBy({ by: ['serviceId'], where: { shopId: shop.id, status: 'completed', date: { gte: from } }, _count: true }),
  ]);
  return (
    <ServicesManager
      services={services.map((s) => ({
        id: s.id, name: s.name, description: s.description, image: s.image, durationMin: s.durationMin, priceCents: s.priceCents, active: s.active,
        count30: stats.find((x) => x.serviceId === s.id)?._count ?? 0,
      }))}
    />
  );
}
