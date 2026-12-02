import { PrismaClient } from '@prisma/client';

const g = globalThis as unknown as { prisma?: PrismaClient };
export const prisma = g.prisma ?? new PrismaClient();
if (process.env.NODE_ENV !== 'production') g.prisma = prisma;

export const ACTIVE_STATUSES = ['confirmed', 'completed'];

/** Horário padrão de uma barbearia nova: dom fechado, sáb 8h–17h, seg–sex 9h–20h com almoço 12h–13h. */
export function defaultHours(shopId: number) {
  return Array.from({ length: 7 }, (_, weekday) =>
    weekday === 0
      ? { shopId, weekday, closed: true, openMin: 540, closeMin: 1080, breakStart: null, breakEnd: null }
      : weekday === 6
        ? { shopId, weekday, closed: false, openMin: 480, closeMin: 1020, breakStart: null, breakEnd: null }
        : { shopId, weekday, closed: false, openMin: 540, closeMin: 1200, breakStart: 720, breakEnd: 780 },
  );
}
