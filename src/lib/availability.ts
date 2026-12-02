import 'server-only';
import type { Shop } from '@prisma/client';
import { prisma, ACTIVE_STATUSES } from './db';
import { diffDays, fmtMin, nowInTz, weekdayOf } from './time';

const overlaps = (aS: number, aE: number, bS: number, bE: number) => aS < bE && bS < aE;

export type Slot = { time: string; min: number; barbers: number[] };
type Opts = { admin?: boolean; excludeApptId?: number };

async function loadDay(shop: Shop, date: string, barberIds: number[], opts: Opts) {
  const [hours, appts, blocks] = await Promise.all([
    prisma.shopHour.findUnique({ where: { shopId_weekday: { shopId: shop.id, weekday: weekdayOf(date) } } }),
    prisma.appointment.findMany({
      where: { shopId: shop.id, date, status: { in: ACTIVE_STATUSES }, barberId: { in: barberIds } },
      select: { id: true, barberId: true, startMin: true, endMin: true },
    }),
    prisma.block.findMany({ where: { shopId: shop.id, date } }),
  ]);
  const busy = new Map<number, [number, number][]>(barberIds.map((id) => [id, []]));
  for (const a of appts) if (a.id !== opts.excludeApptId) busy.get(a.barberId)?.push([a.startMin, a.endMin]);
  for (const b of blocks)
    for (const [id, list] of busy) if (b.barberId == null || b.barberId === id) list.push([b.startMin, b.endMin]);
  return { hours, busy };
}

/** Horários livres de uma data para um serviço (grade definida pelo intervalo da barbearia). */
export async function getSlots(shop: Shop, date: string, duration: number, barberIds: number[], opts: Opts = {}): Promise<Slot[]> {
  const now = nowInTz(shop.timezone);
  const ahead = diffDays(now.date, date);
  if (!opts.admin && (ahead < 0 || ahead > shop.bookingDaysAhead)) return [];
  if (!barberIds.length) return [];

  const { hours: h, busy } = await loadDay(shop, date, barberIds, opts);
  if (!h || h.closed) return [];

  const earliest = opts.admin ? -1 : ahead === 0 ? now.minutes + shop.minNoticeMin : -1;
  const slots: Slot[] = [];
  for (let t = h.openMin; t + duration <= h.closeMin; t += shop.slotInterval) {
    if (t < earliest) continue;
    if (h.breakStart != null && h.breakEnd != null && overlaps(t, t + duration, h.breakStart, h.breakEnd)) continue;
    const free: number[] = [];
    for (const [id, list] of busy) if (!list.some(([s, e]) => overlaps(t, t + duration, s, e))) free.push(id);
    if (free.length) slots.push({ time: fmtMin(t), min: t, barbers: free });
  }
  return slots;
}

/** Confere se o barbeiro está livre exatamente nesse intervalo (validação final antes de gravar). */
export async function isFree(shop: Shop, date: string, barberId: number, start: number, duration: number, opts: Opts = {}) {
  if (opts.admin) {
    const { busy } = await loadDay(shop, date, [barberId], opts);
    return !busy.get(barberId)!.some(([s, e]) => overlaps(start, start + duration, s, e));
  }
  const slots = await getSlots(shop, date, duration, [barberId], opts);
  return slots.some((s) => s.min === start);
}
