'use server';

import { z } from 'zod';
import { prisma, ACTIVE_STATUSES } from '@/lib/db';
import { getSlots, isFree, type Slot } from '@/lib/availability';
import { isDate, onlyDigits, parseHHMM } from '@/lib/time';
import { newToken } from '@/lib/password';

async function loadShop(slug: string) {
  const shop = await prisma.shop.findUnique({ where: { slug } });
  if (!shop || !shop.active) throw new Error('Barbearia não encontrada.');
  return shop;
}

/** Horários livres. barberId = 0 → qualquer profissional. */
export async function fetchSlots(slug: string, date: string, serviceId: number, barberId: number): Promise<Slot[]> {
  if (!isDate(date)) return [];
  const shop = await loadShop(slug);
  const service = await prisma.service.findFirst({ where: { id: serviceId, shopId: shop.id, active: true } });
  if (!service) return [];
  const barbers = await prisma.barber.findMany({
    where: { shopId: shop.id, active: true, ...(barberId ? { id: barberId } : {}) },
    select: { id: true },
  });
  return getSlots(shop, date, service.durationMin, barbers.map((b) => b.id));
}

const BookingInput = z.object({
  slug: z.string(),
  serviceId: z.number().int().positive(),
  barberId: z.number().int().min(0),
  date: z.string().refine(isDate),
  time: z.string(),
  name: z.string().trim().min(2, 'Informe seu nome.').max(80),
  phone: z.string().transform(onlyDigits).refine((p) => p.length >= 10 && p.length <= 13, 'Telefone inválido.'),
  notes: z.string().trim().max(300).optional().default(''),
});

export type BookingResult = { ok: true; token: string } | { ok: false; error: string };

export async function createBooking(input: z.input<typeof BookingInput>): Promise<BookingResult> {
  const parsed = BookingInput.safeParse(input);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message ?? 'Dados inválidos.' };
  const d = parsed.data;
  const start = parseHHMM(d.time);
  if (start == null) return { ok: false, error: 'Horário inválido.' };

  try {
    const shop = await loadShop(d.slug);
    const service = await prisma.service.findFirst({ where: { id: d.serviceId, shopId: shop.id, active: true } });
    if (!service) return { ok: false, error: 'Serviço indisponível.' };

    // Escolhe o profissional: o indicado, ou o livre com menos atendimentos no dia
    let candidates: number[];
    if (d.barberId) candidates = [d.barberId];
    else {
      const slots = await getSlots(shop, d.date, service.durationMin,
        (await prisma.barber.findMany({ where: { shopId: shop.id, active: true }, select: { id: true } })).map((b) => b.id));
      candidates = slots.find((s) => s.min === start)?.barbers ?? [];
      const load = await prisma.appointment.groupBy({
        by: ['barberId'], where: { shopId: shop.id, date: d.date, status: { in: ACTIVE_STATUSES } }, _count: true,
      });
      const count = (id: number) => load.find((l) => l.barberId === id)?._count ?? 0;
      candidates.sort((a, b) => count(a) - count(b));
    }

    for (const barberId of candidates) {
      const barber = await prisma.barber.findFirst({ where: { id: barberId, shopId: shop.id, active: true } });
      if (!barber || !(await isFree(shop, d.date, barberId, start, service.durationMin))) continue;

      const client = await prisma.client.upsert({
        where: { shopId_phone: { shopId: shop.id, phone: d.phone } },
        update: { name: d.name },
        create: { shopId: shop.id, name: d.name, phone: d.phone },
      });
      const appt = await prisma.appointment.create({
        data: {
          shopId: shop.id, barberId, serviceId: service.id, clientId: client.id, date: d.date,
          startMin: start, endMin: start + service.durationMin, priceCents: service.priceCents,
          notes: d.notes, source: 'online', token: newToken(16),
        },
      });

      // Proteção contra dois clientes reservando o mesmo horário ao mesmo tempo: o primeiro gravado vence.
      const clash = await prisma.appointment.findFirst({
        where: {
          barberId, date: d.date, status: { in: ACTIVE_STATUSES }, id: { lt: appt.id },
          startMin: { lt: appt.endMin }, endMin: { gt: appt.startMin },
        },
      });
      if (clash) { await prisma.appointment.delete({ where: { id: appt.id } }); continue; }

      return { ok: true, token: appt.token };
    }
    return { ok: false, error: 'Esse horário acabou de ser reservado. Escolha outro, por favor.' };
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : 'Erro ao agendar.' };
  }
}
