'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { z } from 'zod';
import { prisma, defaultHours } from '@/lib/db';
import { hashPassword, newToken, verifyPassword } from '@/lib/password';
import { createSession, destroySession, requireShop, requireSuperadmin, setActiveShop } from '@/lib/session';
import { isFree } from '@/lib/availability';
import { isDate, onlyDigits, parseHHMM } from '@/lib/time';
import { SERVICE_IMAGES } from '@/lib/images';

export type ActionResult = { ok: true; message?: string } | { ok: false; error: string };
const fail = (error: string): ActionResult => ({ ok: false, error });
const firstIssue = (e: z.ZodError) => e.issues[0]?.message ?? 'Dados inválidos.';

/* ───────────── Autenticação ───────────── */

const attempts = new Map<string, { n: number; until: number }>();

export async function login(_: unknown, form: FormData): Promise<ActionResult> {
  const email = String(form.get('email') || '').trim().toLowerCase();
  const password = String(form.get('password') || '');
  const a = attempts.get(email);
  if (a && a.until > Date.now()) return fail('Muitas tentativas. Aguarde alguns minutos.');

  const user = await prisma.user.findUnique({ where: { email } });
  if (!user || !verifyPassword(password, user.passwordHash)) {
    const n = (a?.n ?? 0) + 1;
    attempts.set(email, { n, until: n >= 5 ? Date.now() + 5 * 60000 : 0 });
    return fail('E-mail ou senha incorretos.');
  }
  attempts.delete(email);
  if (user.shopId) {
    const shop = await prisma.shop.findUnique({ where: { id: user.shopId } });
    if (!shop?.active) return fail('Esta barbearia está desativada. Fale com o suporte.');
  }
  await createSession(user.id, user.shopId);
  redirect(user.role === 'superadmin' ? '/admin/plataforma' : '/admin');
}

export async function logout() {
  await destroySession();
  redirect('/admin/login');
}

/* ───────────── Agendamentos ───────────── */

const STATUSES = ['confirmed', 'completed', 'cancelled', 'no_show'] as const;

export async function setAppointmentStatus(id: number, status: (typeof STATUSES)[number]): Promise<ActionResult> {
  const { shop } = await requireShop();
  if (!STATUSES.includes(status)) return fail('Status inválido.');
  const a = await prisma.appointment.findFirst({ where: { id, shopId: shop.id } });
  if (!a) return fail('Agendamento não encontrado.');
  if (status === 'confirmed' && a.status !== 'confirmed') {
    const free = await isFree(shop, a.date, a.barberId, a.startMin, a.endMin - a.startMin, { admin: true, excludeApptId: a.id });
    if (!free) return fail('O horário já foi ocupado por outro agendamento.');
  }
  await prisma.appointment.update({ where: { id }, data: { status } });
  revalidatePath('/admin', 'layout');
  return { ok: true };
}

const NewAppt = z.object({
  serviceId: z.coerce.number().int().positive('Escolha o serviço.'),
  barberId: z.coerce.number().int().positive('Escolha o profissional.'),
  date: z.string().refine(isDate, 'Data inválida.'),
  time: z.string().refine((t) => parseHHMM(t) != null, 'Horário inválido.'),
  name: z.string().trim().min(2, 'Informe o nome do cliente.').max(80),
  phone: z.string().transform(onlyDigits).refine((p) => p.length >= 10 && p.length <= 13, 'Telefone inválido.'),
  notes: z.string().trim().max(300).default(''),
});

export async function createAppointment(_: unknown, form: FormData): Promise<ActionResult> {
  const { shop } = await requireShop();
  const p = NewAppt.safeParse(Object.fromEntries(form));
  if (!p.success) return fail(firstIssue(p.error));
  const d = p.data;
  const [service, barber] = await Promise.all([
    prisma.service.findFirst({ where: { id: d.serviceId, shopId: shop.id } }),
    prisma.barber.findFirst({ where: { id: d.barberId, shopId: shop.id } }),
  ]);
  if (!service || !barber) return fail('Serviço ou profissional inválido.');
  const start = parseHHMM(d.time)!;
  if (!(await isFree(shop, d.date, barber.id, start, service.durationMin, { admin: true })))
    return fail(`${barber.name} já tem compromisso nesse horário.`);

  const client = await prisma.client.upsert({
    where: { shopId_phone: { shopId: shop.id, phone: d.phone } },
    update: { name: d.name },
    create: { shopId: shop.id, name: d.name, phone: d.phone },
  });
  await prisma.appointment.create({
    data: {
      shopId: shop.id, barberId: barber.id, serviceId: service.id, clientId: client.id, date: d.date,
      startMin: start, endMin: start + service.durationMin, priceCents: service.priceCents,
      notes: d.notes, source: 'balcao', token: newToken(16),
    },
  });
  revalidatePath('/admin', 'layout');
  return { ok: true, message: 'Agendamento criado.' };
}

/* ───────────── Serviços ───────────── */

const ServiceInput = z.object({
  id: z.coerce.number().int().optional(),
  name: z.string().trim().min(2, 'Nome muito curto.').max(60),
  description: z.string().trim().max(140).default(''),
  image: z.string().refine((v) => v === '' || SERVICE_IMAGES.some((i) => i.path === v), 'Imagem inválida.').default(''),
  durationMin: z.coerce.number().int().min(5, 'Duração mínima de 5 min.').max(480),
  price: z.string().transform((v) => Math.round(Number(v.replace(/\./g, '').replace(',', '.')) * 100))
    .refine((c) => Number.isFinite(c) && c >= 0, 'Preço inválido.'),
});

export async function saveService(_: unknown, form: FormData): Promise<ActionResult> {
  const { shop } = await requireShop();
  const p = ServiceInput.safeParse(Object.fromEntries(form));
  if (!p.success) return fail(firstIssue(p.error));
  const { id, price, ...data } = p.data;
  if (id) {
    const r = await prisma.service.updateMany({ where: { id, shopId: shop.id }, data: { ...data, priceCents: price } });
    if (!r.count) return fail('Serviço não encontrado.');
  } else {
    const sort = await prisma.service.count({ where: { shopId: shop.id } });
    await prisma.service.create({ data: { ...data, priceCents: price, shopId: shop.id, sort } });
  }
  revalidatePath('/admin', 'layout');
  return { ok: true, message: 'Serviço salvo.' };
}

export async function toggleService(id: number): Promise<ActionResult> {
  const { shop } = await requireShop();
  const s = await prisma.service.findFirst({ where: { id, shopId: shop.id } });
  if (!s) return fail('Serviço não encontrado.');
  await prisma.service.update({ where: { id }, data: { active: !s.active } });
  revalidatePath('/admin', 'layout');
  return { ok: true };
}

/* ───────────── Profissionais ───────────── */

const BarberInput = z.object({
  id: z.coerce.number().int().optional(),
  name: z.string().trim().min(2, 'Nome muito curto.').max(40),
  title: z.string().trim().max(60).default(''),
});

export async function saveBarber(_: unknown, form: FormData): Promise<ActionResult> {
  const { shop } = await requireShop();
  const p = BarberInput.safeParse(Object.fromEntries(form));
  if (!p.success) return fail(firstIssue(p.error));
  const { id, ...data } = p.data;
  if (id) {
    const r = await prisma.barber.updateMany({ where: { id, shopId: shop.id }, data });
    if (!r.count) return fail('Profissional não encontrado.');
  } else {
    const sort = await prisma.barber.count({ where: { shopId: shop.id } });
    await prisma.barber.create({ data: { ...data, shopId: shop.id, sort } });
  }
  revalidatePath('/admin', 'layout');
  return { ok: true, message: 'Profissional salvo.' };
}

export async function toggleBarber(id: number): Promise<ActionResult> {
  const { shop } = await requireShop();
  const b = await prisma.barber.findFirst({ where: { id, shopId: shop.id } });
  if (!b) return fail('Profissional não encontrado.');
  await prisma.barber.update({ where: { id }, data: { active: !b.active } });
  revalidatePath('/admin', 'layout');
  return { ok: true };
}

/* ───────────── Horários e bloqueios ───────────── */

type HourInput = { weekday: number; closed: boolean; open: string; close: string; breakStart: string; breakEnd: string };

export async function saveHours(hours: HourInput[]): Promise<ActionResult> {
  const { shop } = await requireShop();
  const rows = [];
  for (const h of hours) {
    if (!Number.isInteger(h.weekday) || h.weekday < 0 || h.weekday > 6) return fail('Dia inválido.');
    const open = parseHHMM(h.open), close = parseHHMM(h.close);
    if (!h.closed && (open == null || close == null || open >= close)) return fail('Horário de abertura/fechamento inválido.');
    const bs = h.breakStart ? parseHHMM(h.breakStart) : null;
    const be = h.breakEnd ? parseHHMM(h.breakEnd) : null;
    if ((bs == null) !== (be == null) || (bs != null && be != null && (bs >= be || bs < open! || be > close!)))
      return fail('Intervalo de almoço inválido.');
    rows.push({ weekday: h.weekday, closed: h.closed, openMin: open ?? 540, closeMin: close ?? 1080, breakStart: bs, breakEnd: be });
  }
  await prisma.$transaction(rows.map((r) =>
    prisma.shopHour.upsert({
      where: { shopId_weekday: { shopId: shop.id, weekday: r.weekday } },
      update: r, create: { ...r, shopId: shop.id },
    })));
  revalidatePath('/admin', 'layout');
  return { ok: true, message: 'Horários salvos.' };
}

const BlockInput = z.object({
  barberId: z.coerce.number().int().min(0),
  date: z.string().refine(isDate, 'Data inválida.'),
  allDay: z.string().optional(),
  start: z.string().optional(),
  end: z.string().optional(),
  reason: z.string().trim().max(80).default(''),
});

export async function addBlock(_: unknown, form: FormData): Promise<ActionResult> {
  const { shop } = await requireShop();
  const p = BlockInput.safeParse(Object.fromEntries(form));
  if (!p.success) return fail(firstIssue(p.error));
  const d = p.data;
  let startMin = 0, endMin = 1440;
  if (!d.allDay) {
    const s = parseHHMM(d.start || ''), e = parseHHMM(d.end || '');
    if (s == null || e == null || s >= e) return fail('Informe início e fim válidos.');
    startMin = s; endMin = e;
  }
  if (d.barberId && !(await prisma.barber.findFirst({ where: { id: d.barberId, shopId: shop.id } })))
    return fail('Profissional inválido.');
  await prisma.block.create({ data: { shopId: shop.id, barberId: d.barberId || null, date: d.date, startMin, endMin, reason: d.reason } });
  revalidatePath('/admin', 'layout');
  return { ok: true, message: 'Bloqueio adicionado.' };
}

export async function deleteBlock(id: number): Promise<ActionResult> {
  const { shop } = await requireShop();
  await prisma.block.deleteMany({ where: { id, shopId: shop.id } });
  revalidatePath('/admin', 'layout');
  return { ok: true };
}

/* ───────────── Clientes ───────────── */

export async function saveClientNotes(id: number, notes: string): Promise<ActionResult> {
  const { shop } = await requireShop();
  await prisma.client.updateMany({ where: { id, shopId: shop.id }, data: { notes: notes.slice(0, 500) } });
  revalidatePath('/admin/clientes');
  return { ok: true, message: 'Anotação salva.' };
}

/* ───────────── Configurações ───────────── */

const SettingsInput = z.object({
  name: z.string().trim().min(2).max(60),
  tagline: z.string().trim().max(120).default(''),
  phone: z.string().transform(onlyDigits),
  address: z.string().trim().max(120).default(''),
  instagram: z.string().trim().max(41).transform((v) => v.replace(/^@/, '')).default(''),
  slotInterval: z.coerce.number().int().refine((n) => [10, 15, 20, 30, 45, 60].includes(n), 'Intervalo inválido.'),
  bookingDaysAhead: z.coerce.number().int().min(1).max(180),
  minNoticeMin: z.coerce.number().int().min(0).max(2880),
  cancelHours: z.coerce.number().int().min(0).max(72),
});

export async function saveSettings(_: unknown, form: FormData): Promise<ActionResult> {
  const { shop } = await requireShop();
  const p = SettingsInput.safeParse(Object.fromEntries(form));
  if (!p.success) return fail(firstIssue(p.error));
  await prisma.shop.update({ where: { id: shop.id }, data: p.data });
  revalidatePath('/', 'layout');
  return { ok: true, message: 'Configurações salvas.' };
}

export async function changePassword(_: unknown, form: FormData): Promise<ActionResult> {
  const { user } = await requireShop();
  const current = String(form.get('current') || '');
  const next = String(form.get('next') || '');
  if (!verifyPassword(current, user.passwordHash)) return fail('Senha atual incorreta.');
  if (next.length < 8) return fail('A nova senha precisa ter ao menos 8 caracteres.');
  await prisma.user.update({ where: { id: user.id }, data: { passwordHash: hashPassword(next) } });
  return { ok: true, message: 'Senha alterada.' };
}

/* ───────────── Plataforma (superadmin) ───────────── */

const NewShop = z.object({
  name: z.string().trim().min(2, 'Nome da barbearia muito curto.').max(60),
  slug: z.string().trim().toLowerCase().regex(/^[a-z0-9](?:[a-z0-9-]{1,38}[a-z0-9])$/, 'Link: use letras minúsculas, números e hífen (3–40).'),
  plan: z.enum(['trial', 'basico', 'pro']),
  ownerName: z.string().trim().min(2, 'Informe o nome do dono.').max(60),
  ownerEmail: z.string().trim().toLowerCase().email('E-mail inválido.'),
  ownerPassword: z.string().min(8, 'Senha com ao menos 8 caracteres.'),
});

export async function createShopAction(_: unknown, form: FormData): Promise<ActionResult> {
  await requireSuperadmin();
  const p = NewShop.safeParse(Object.fromEntries(form));
  if (!p.success) return fail(firstIssue(p.error));
  const d = p.data;
  if (['admin', 'api', 'b', 'agendamento'].includes(d.slug)) return fail('Esse link é reservado.');
  if (await prisma.shop.findUnique({ where: { slug: d.slug } })) return fail('Esse link já está em uso.');
  if (await prisma.user.findUnique({ where: { email: d.ownerEmail } })) return fail('Já existe um usuário com esse e-mail.');

  await prisma.$transaction(async (tx) => {
    const shop = await tx.shop.create({ data: { name: d.name, slug: d.slug, plan: d.plan } });
    await tx.shopHour.createMany({ data: defaultHours(shop.id) });
    await tx.user.create({ data: { shopId: shop.id, name: d.ownerName, email: d.ownerEmail, passwordHash: hashPassword(d.ownerPassword), role: 'owner' } });
  });
  revalidatePath('/admin/plataforma');
  return { ok: true, message: `Barbearia criada: /b/${d.slug}` };
}

export async function toggleShopActive(id: number): Promise<ActionResult> {
  await requireSuperadmin();
  const s = await prisma.shop.findUnique({ where: { id } });
  if (!s) return fail('Barbearia não encontrada.');
  await prisma.shop.update({ where: { id }, data: { active: !s.active } });
  if (s.active) await prisma.session.deleteMany({ where: { user: { shopId: id } } });
  revalidatePath('/admin/plataforma');
  return { ok: true };
}

export async function setShopPlan(id: number, plan: string): Promise<ActionResult> {
  await requireSuperadmin();
  if (!['trial', 'basico', 'pro'].includes(plan)) return fail('Plano inválido.');
  await prisma.shop.update({ where: { id }, data: { plan } });
  revalidatePath('/admin/plataforma');
  return { ok: true };
}

export async function enterShop(id: number) {
  const s = await requireSuperadmin();
  await setActiveShop(s.token, id);
  redirect('/admin');
}

export async function exitShop() {
  const s = await requireSuperadmin();
  await setActiveShop(s.token, null);
  redirect('/admin/plataforma');
}
