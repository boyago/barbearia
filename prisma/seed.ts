/* Seed: cria o administrador da plataforma e uma barbearia de demonstração com histórico fictício. */
import { PrismaClient } from '@prisma/client';
import { hashPassword, newToken } from '../src/lib/password';
import { defaultHours } from '../src/lib/db';
import { addDays, nowInTz, weekdayOf } from '../src/lib/time';
import { guessServiceImage } from '../src/lib/images';

const prisma = new PrismaClient();

async function main() {
  if (await prisma.user.count()) {
    console.log('Banco já possui usuários — seed ignorado.');
    return;
  }

  await prisma.user.create({
    data: {
      name: 'Administrador da Plataforma',
      email: process.env.SUPERADMIN_EMAIL || 'super@plataforma.local',
      passwordHash: hashPassword(process.env.SUPERADMIN_PASSWORD || 'trocar-esta-senha'),
      role: 'superadmin',
    },
  });

  if (process.env.SEED_DEMO === '0') return;

  const shop = await prisma.shop.create({
    data: {
      slug: 'demo',
      name: 'Barbearia Imperial',
      tagline: 'Tradição, estilo e precisão em cada corte.',
      phone: '5511999999999',
      address: 'Rua Exemplo, 123 · Centro',
      instagram: 'barbeariaimperial',
      plan: 'pro',
    },
  });
  await prisma.shopHour.createMany({ data: defaultHours(shop.id) });
  await prisma.user.create({
    data: { shopId: shop.id, name: 'Dono da Barbearia', email: 'dono@demo.com', passwordHash: hashPassword('demo1234'), role: 'owner' },
  });

  const barbers = await Promise.all(
    [['Ricardo', 'Barbeiro master'], ['Diego', 'Especialista em barba'], ['Lucas', 'Cortes modernos']].map(([name, title], sort) =>
      prisma.barber.create({ data: { shopId: shop.id, name, title, sort } }),
    ),
  );

  const services = await Promise.all(
    ([
      ['Corte clássico', 'Tesoura e máquina, acabamento na navalha', 40, 5000],
      ['Barba completa', 'Toalha quente, navalha e hidratação', 30, 4000],
      ['Corte + Barba', 'O combo completo do cavalheiro', 70, 8000],
      ['Pezinho / acabamento', 'Contorno e nuca', 15, 2000],
      ['Sobrancelha', 'Na navalha ou pinça', 15, 1500],
      ['Platinado', 'Descoloração completa com tonalização', 120, 18000],
    ] as const).map(([name, description, durationMin, priceCents], sort) =>
      prisma.service.create({ data: { shopId: shop.id, name, description, durationMin, priceCents, sort, image: guessServiceImage(name) } }),
    ),
  );

  // Gerador determinístico para o histórico de demonstração
  let s = 42;
  const rnd = () => (s = (s * 1103515245 + 12345) % 2147483648) / 2147483648;
  const pick = <T,>(a: readonly T[]) => a[Math.floor(rnd() * a.length)];

  const first = ['João', 'Pedro', 'Marcos', 'Rafael', 'Bruno', 'Felipe', 'Gustavo', 'André', 'Thiago', 'Carlos', 'Vinícius', 'Mateus', 'Leonardo', 'Rodrigo', 'Eduardo', 'Henrique', 'Fábio', 'Daniel', 'Igor', 'Samuel'];
  const last = ['Silva', 'Souza', 'Oliveira', 'Santos', 'Lima', 'Costa', 'Pereira', 'Almeida', 'Ribeiro', 'Martins'];
  const today = nowInTz(shop.timezone);

  const clientIds: number[] = [];
  for (let i = 0; i < 60; i++) {
    const c = await prisma.client.create({
      data: {
        shopId: shop.id,
        name: `${pick(first)} ${pick(last)}`,
        phone: `119${80000000 + i * 137 + Math.floor(rnd() * 100)}`,
        createdAt: new Date(addDays(today.date, -Math.floor(rnd() * 90)) + 'T13:00:00Z'),
      },
    });
    clientIds.push(c.id);
  }

  const hours = await prisma.shopHour.findMany({ where: { shopId: shop.id } });
  const rows = [];
  for (let d = -60; d <= 7; d++) {
    const date = addDays(today.date, d);
    const h = hours.find((x) => x.weekday === weekdayOf(date))!;
    if (h.closed) continue;
    for (const b of barbers) {
      let t = h.openMin;
      while (t < h.closeMin) {
        if (h.breakStart != null && h.breakEnd != null && t >= h.breakStart && t < h.breakEnd) { t = h.breakEnd; continue; }
        if (rnd() > (d > 0 ? 0.35 : 0.62)) { t += 30; continue; }
        const svc = rnd() < 0.06 ? services[5] : pick(services.slice(0, 5));
        const end = t + svc.durationMin;
        const hitsBreak = h.breakStart != null && h.breakEnd != null && t < h.breakEnd && end > h.breakStart;
        if (end > h.closeMin || hitsBreak) { t += 30; continue; }
        const past = d < 0 || (d === 0 && end <= today.minutes);
        const roll = rnd();
        const status = past
          ? roll < 0.06 ? 'no_show' : roll < 0.12 ? 'cancelled' : 'completed'
          : roll < 0.05 ? 'cancelled' : 'confirmed';
        rows.push({
          shopId: shop.id, barberId: b.id, serviceId: svc.id, clientId: pick(clientIds),
          date, startMin: t, endMin: end, priceCents: svc.priceCents, status,
          source: rnd() < 0.7 ? 'online' : 'balcao', token: newToken(16),
        });
        t = Math.ceil(end / 30) * 30;
      }
    }
  }
  await prisma.appointment.createMany({ data: rows });
  console.log(`Seed concluído: barbearia "${shop.name}" (/b/${shop.slug}) com ${rows.length} agendamentos de demonstração.`);
}

main().finally(() => prisma.$disconnect());
