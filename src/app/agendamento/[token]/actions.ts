'use server';

import { revalidatePath } from 'next/cache';
import { prisma } from '@/lib/db';
import { diffDays, nowInTz } from '@/lib/time';

export async function cancelBooking(token: string): Promise<{ ok: true } | { ok: false; error: string }> {
  const a = await prisma.appointment.findUnique({ where: { token }, include: { shop: true } });
  if (!a) return { ok: false, error: 'Agendamento não encontrado.' };
  if (a.status !== 'confirmed') return { ok: false, error: 'Este agendamento não pode mais ser cancelado.' };
  const now = nowInTz(a.shop.timezone);
  const minutesUntil = diffDays(now.date, a.date) * 1440 + a.startMin - now.minutes;
  if (minutesUntil < a.shop.cancelHours * 60)
    return { ok: false, error: `Cancelamento online só até ${a.shop.cancelHours}h antes do horário.` };
  await prisma.appointment.update({ where: { id: a.id }, data: { status: 'cancelled' } });
  revalidatePath(`/agendamento/${token}`);
  return { ok: true };
}
