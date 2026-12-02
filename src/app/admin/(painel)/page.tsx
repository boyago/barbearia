import type { Metadata } from 'next';
import Link from 'next/link';
import { ArrowDownRight, ArrowUpRight, CalendarCheck, Clock3, Percent, Receipt, UserPlus, Wallet, AlertCircle } from 'lucide-react';
import { prisma } from '@/lib/db';
import { requireShop } from '@/lib/session';
import { addDays, fmtBRL, fmtMin, nowInTz, weekdayOf } from '@/lib/time';
import { Card, cx, PageHeader, StatusBadge } from '@/components/ui';
import { DailyRevenueChart, PeakHeatmap, RankBars } from '@/components/admin/Charts';
import QuickStatus from '@/components/admin/QuickStatus';

export const metadata: Metadata = { title: 'Dashboard' };

export default async function Dashboard() {
  const { shop } = await requireShop();
  const now = nowInTz(shop.timezone);
  const today = now.date;
  const monthStart = today.slice(0, 8) + '01';
  const prevMonthStart = (() => {
    const [y, m] = today.split('-').map(Number);
    return m === 1 ? `${y - 1}-12-01` : `${y}-${String(m - 1).padStart(2, '0')}-01`;
  })();
  // mesmo dia do mês anterior (limitado ao último dia daquele mês)
  const prevSameDay = (() => {
    const lastOfPrev = addDays(monthStart, -1);
    const d = Math.min(Number(today.slice(8)), Number(lastOfPrev.slice(8)));
    return prevMonthStart.slice(0, 8) + String(d).padStart(2, '0');
  })();
  const from30 = addDays(today, -29);
  const from90 = addDays(today, -89);
  const rangeStart = [prevMonthStart, from90].sort()[0];

  const [appts, barbers, hoursRows, newClients, newClientsPrev] = await Promise.all([
    prisma.appointment.findMany({
      where: { shopId: shop.id, date: { gte: rangeStart, lte: today } },
      select: { id: true, date: true, startMin: true, endMin: true, status: true, priceCents: true, barberId: true, serviceId: true, service: { select: { name: true } } },
    }),
    prisma.barber.findMany({ where: { shopId: shop.id }, orderBy: { sort: 'asc' } }),
    prisma.shopHour.findMany({ where: { shopId: shop.id } }),
    prisma.client.count({ where: { shopId: shop.id, createdAt: { gte: new Date(monthStart + 'T03:00:00Z') } } }),
    prisma.client.count({ where: { shopId: shop.id, createdAt: { gte: new Date(prevMonthStart + 'T03:00:00Z'), lt: new Date(prevSameDay + 'T23:59:59Z') } } }),
  ]);

  const done = (a: (typeof appts)[number]) => a.status === 'completed';
  const sum = (list: { priceCents: number }[]) => list.reduce((s, a) => s + a.priceCents, 0);

  const monthDone = appts.filter((a) => a.date >= monthStart && done(a));
  const prevDone = appts.filter((a) => a.date >= prevMonthStart && a.date <= prevSameDay && done(a));
  const revMonth = sum(monthDone);
  const revPrev = sum(prevDone);
  const revDelta = revPrev ? ((revMonth - revPrev) / revPrev) * 100 : null;
  const ticket = monthDone.length ? Math.round(revMonth / monthDone.length) : 0;

  const todays = await prisma.appointment.findMany({
    where: { shopId: shop.id, date: today, status: { not: 'cancelled' } },
    include: { client: true, service: true, barber: true },
    orderBy: { startMin: 'asc' },
  });
  const todayBooked = todays.filter((a) => a.status !== 'no_show');
  const todayExpected = sum(todayBooked);
  const upcoming = todays.filter((a) => a.status === 'confirmed' && a.endMin > now.minutes).slice(0, 8);

  // Ocupação de hoje = minutos agendados / minutos de expediente dos profissionais ativos
  const h = hoursRows.find((x) => x.weekday === weekdayOf(today));
  const activeBarbers = barbers.filter((b) => b.active).length;
  const workMin = h && !h.closed
    ? (h.closeMin - h.openMin - (h.breakStart != null && h.breakEnd != null ? h.breakEnd - h.breakStart : 0)) * activeBarbers
    : 0;
  const bookedMin = todayBooked.reduce((s, a) => s + (a.endMin - a.startMin), 0);
  const occupancy = workMin ? Math.min(100, Math.round((bookedMin / workMin) * 100)) : null;

  // Últimos 30 dias
  const last30 = appts.filter((a) => a.date >= from30);
  const lost = last30.filter((a) => a.status === 'cancelled' || a.status === 'no_show').length;
  const lossRate = last30.length ? Math.round((lost / last30.length) * 100) : 0;

  const daily = Array.from({ length: 30 }, (_, i) => {
    const date = addDays(from30, i);
    const list = last30.filter((a) => a.date === date && done(a));
    return { date, cents: sum(list), count: list.length };
  });

  const byService = new Map<string, { value: number; n: number }>();
  const byBarber = new Map<number, { value: number; n: number }>();
  for (const a of last30.filter(done)) {
    const s = byService.get(a.service.name) ?? { value: 0, n: 0 };
    s.value += a.priceCents; s.n++; byService.set(a.service.name, s);
    const b = byBarber.get(a.barberId) ?? { value: 0, n: 0 };
    b.value += a.priceCents; b.n++; byBarber.set(a.barberId, b);
  }
  const serviceRows = [...byService].map(([label, v]) => ({ label, value: v.value, sub: `${v.n}x` }))
    .sort((a, b) => b.value - a.value).slice(0, 6);
  const barberRows = [...byBarber].map(([id, v]) => ({ label: barbers.find((b) => b.id === id)?.name ?? '—', value: v.value, sub: `${v.n} atend.` }))
    .sort((a, b) => b.value - a.value);

  // Picos: últimos 90 dias
  const grid = Array.from({ length: 7 }, () => Array(24).fill(0) as number[]);
  for (const a of appts) if (a.date >= from90 && a.status !== 'cancelled') grid[weekdayOf(a.date)][Math.floor(a.startMin / 60)]++;
  const openH = Math.floor(Math.min(...hoursRows.filter((x) => !x.closed).map((x) => x.openMin), 540) / 60);
  const closeH = Math.ceil(Math.max(...hoursRows.filter((x) => !x.closed).map((x) => x.closeMin), 1080) / 60);
  const hourCols = Array.from({ length: closeH - openH }, (_, i) => openH + i);

  // Atendimentos que já passaram e ainda não receberam baixa
  const pending = await prisma.appointment.findMany({
    where: {
      shopId: shop.id, status: 'confirmed',
      OR: [{ date: { lt: today } }, { date: today, endMin: { lte: now.minutes } }],
    },
    include: { client: true, service: true, barber: true },
    orderBy: [{ date: 'desc' }, { startMin: 'desc' }],
    take: 6,
  });

  const kpis = [
    { label: 'Faturamento do mês', value: fmtBRL(revMonth), icon: Wallet, delta: revDelta, hint: 'vs. mesmo período do mês anterior' },
    { label: 'Atendimentos no mês', value: String(monthDone.length), icon: CalendarCheck, hint: `${prevDone.length} no mesmo período anterior` },
    { label: 'Ticket médio', value: fmtBRL(ticket), icon: Receipt, hint: 'por atendimento concluído' },
    { label: 'Novos clientes', value: String(newClients), icon: UserPlus, hint: `${newClientsPrev} no mesmo período anterior` },
  ];

  return (
    <>
      <PageHeader
        title="Visão geral"
        subtitle={`Hoje é ${new Date(today + 'T12:00:00Z').toLocaleDateString('pt-BR', { weekday: 'long', day: '2-digit', month: 'long', timeZone: 'UTC' })}`}
        actions={<Link href="/admin/agenda" className="btn-gold inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold">Abrir agenda de hoje</Link>}
      />

      {/* Hoje */}
      <div className="grid gap-4 md:grid-cols-3">
        <Card gold className="p-5 md:col-span-1">
          <p className="text-xs uppercase tracking-wider text-text-3">Hoje</p>
          <p className="mt-2 font-display text-5xl text-gold-gradient">{todayBooked.length}</p>
          <p className="text-sm text-text-2">agendamentos</p>
          <div className="mt-4 grid grid-cols-2 gap-3 border-t border-line pt-4 text-sm">
            <div>
              <div className="text-text-3">Previsto</div>
              <div className="font-semibold text-text">{fmtBRL(todayExpected)}</div>
            </div>
            <div>
              <div className="text-text-3">Ocupação</div>
              <div className="font-semibold text-text">{occupancy == null ? 'Fechado' : `${occupancy}%`}</div>
            </div>
          </div>
          {occupancy != null && (
            <div className="mt-3 h-1.5 rounded-full bg-surface-3">
              <div className="h-1.5 rounded-full bg-gold-400" style={{ width: `${occupancy}%` }} />
            </div>
          )}
        </Card>

        <Card className="p-5 md:col-span-2">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="font-display text-lg text-gold-100">Próximos clientes</h2>
            <Link href="/admin/agenda" className="text-sm text-gold-400 hover:text-gold-200">Ver agenda</Link>
          </div>
          {upcoming.length ? (
            <ul className="divide-y divide-line">
              {upcoming.map((a) => (
                <li key={a.id} className="flex items-center gap-4 py-2.5">
                  <span className="w-12 shrink-0 font-display text-lg tabular-nums text-gold-300">{fmtMin(a.startMin)}</span>
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-sm text-text">{a.client.name}</div>
                    <div className="truncate text-xs text-text-3">{a.service.name} · {a.barber.name}</div>
                  </div>
                  <QuickStatus id={a.id} />
                </li>
              ))}
            </ul>
          ) : (
            <p className="py-8 text-center text-sm text-text-3">Nenhum cliente pendente para hoje.</p>
          )}
        </Card>
      </div>

      {/* KPIs */}
      <div className="mt-4 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {kpis.map(({ label, value, icon: Icon, delta, hint }) => (
          <Card key={label} className="p-5">
            <div className="flex items-center justify-between">
              <p className="text-sm text-text-2">{label}</p>
              <Icon size={18} className="text-gold-500" />
            </div>
            <p className="mt-2 font-display text-3xl text-text">{value}</p>
            <p className="mt-1 flex items-center gap-1 text-xs text-text-3">
              {delta != null && (
                <span className={cx('inline-flex items-center font-medium', delta >= 0 ? 'text-ok' : 'text-bad')}>
                  {delta >= 0 ? <ArrowUpRight size={14} /> : <ArrowDownRight size={14} />}
                  {Math.abs(delta).toFixed(0)}%
                </span>
              )}
              {hint}
            </p>
          </Card>
        ))}
      </div>

      {/* Gráfico */}
      <div className="mt-4 grid gap-4 xl:grid-cols-3">
        <Card className="p-5 xl:col-span-2">
          <div className="mb-4 flex flex-wrap items-baseline justify-between gap-2">
            <h2 className="font-display text-lg text-gold-100">Faturamento diário</h2>
            <span className="text-xs text-text-3">Últimos 30 dias · {fmtBRL(sum(last30.filter(done)))} no total</span>
          </div>
          <DailyRevenueChart data={daily} />
        </Card>
        <Card className="p-5">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="font-display text-lg text-gold-100">Perdas</h2>
            <Percent size={18} className="text-gold-500" />
          </div>
          <p className="font-display text-4xl text-text">{lossRate}%</p>
          <p className="mt-1 text-sm text-text-2">de cancelamentos e faltas nos últimos 30 dias</p>
          <p className="mt-1 text-xs text-text-3">{lost} de {last30.length} agendamentos</p>

          <div className="mt-5 border-t border-line pt-4">
            <div className="mb-2 flex items-center gap-2 text-sm text-text-2"><AlertCircle size={15} className="text-warn" /> Aguardando baixa</div>
            {pending.length ? (
              <ul className="space-y-2">
                {pending.map((a) => (
                  <li key={a.id} className="flex items-center justify-between gap-2 text-sm">
                    <span className="min-w-0 truncate text-text-2">
                      <span className="tabular-nums text-text-3">{a.date.slice(8)}/{a.date.slice(5, 7)} {fmtMin(a.startMin)}</span> · {a.client.name}
                    </span>
                    <QuickStatus id={a.id} compact />
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-xs text-text-3">Tudo em dia. <Clock3 size={12} className="inline" /></p>
            )}
          </div>
        </Card>
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-2">
        <Card className="p-5">
          <h2 className="mb-4 font-display text-lg text-gold-100">Serviços que mais faturam <span className="text-xs font-sans text-text-3">· 30 dias</span></h2>
          <RankBars rows={serviceRows} />
        </Card>
        <Card className="p-5">
          <h2 className="mb-4 font-display text-lg text-gold-100">Desempenho por profissional <span className="text-xs font-sans text-text-3">· 30 dias</span></h2>
          <RankBars rows={barberRows} />
        </Card>
      </div>

      <Card className="mt-4 p-5">
        <div className="mb-4 flex flex-wrap items-baseline justify-between gap-2">
          <h2 className="font-display text-lg text-gold-100">Horários de pico</h2>
          <span className="text-xs text-text-3">Agendamentos por dia e hora · últimos 90 dias</span>
        </div>
        <PeakHeatmap grid={grid} hours={hourCols} />
      </Card>

      {todays.some((a) => a.status === 'no_show') && (
        <p className="mt-4 text-xs text-text-3">
          Faltas hoje: {todays.filter((a) => a.status === 'no_show').map((a) => a.client.name).join(', ')} <StatusBadge status="no_show" />
        </p>
      )}
    </>
  );
}
