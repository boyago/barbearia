import type { Metadata } from 'next';
import { prisma } from '@/lib/db';
import { requireSuperadmin } from '@/lib/session';
import { addDays, nowInTz } from '@/lib/time';
import Sidebar from '@/components/admin/Sidebar';
import PlatformView from './PlatformView';

export const metadata: Metadata = { title: 'Plataforma' };
export const dynamic = 'force-dynamic';

export default async function PlatformPage() {
  const s = await requireSuperadmin();
  const from = addDays(nowInTz('America/Sao_Paulo').date, -29);
  const [shops, stats] = await Promise.all([
    prisma.shop.findMany({
      orderBy: { createdAt: 'desc' },
      include: { users: { where: { role: 'owner' }, select: { name: true, email: true } }, _count: { select: { barbers: true, clients: true } } },
    }),
    prisma.appointment.groupBy({ by: ['shopId'], where: { date: { gte: from }, status: { not: 'cancelled' } }, _count: true }),
  ]);

  return (
    <div className="min-h-dvh bg-ink">
      <Sidebar mode="platform" userName={s.user.name} isSuper />
      <div className="lg:pl-64">
        <main className="mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:py-10">
          <PlatformView
            shops={shops.map((x) => ({
              id: x.id, name: x.name, slug: x.slug, plan: x.plan, active: x.active,
              createdAt: x.createdAt.toISOString().slice(0, 10),
              owner: x.users[0] ?? null,
              barbers: x._count.barbers, clients: x._count.clients,
              appts30: stats.find((st) => st.shopId === x.id)?._count ?? 0,
            }))}
          />
        </main>
      </div>
    </div>
  );
}
