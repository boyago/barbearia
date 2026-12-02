import 'server-only';
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { prisma } from './db';
import { newToken } from './password';

const COOKIE = 'bb_session';
const TTL_DAYS = 30;

export async function createSession(userId: number, activeShopId: number | null) {
  const token = newToken();
  const expiresAt = new Date(Date.now() + TTL_DAYS * 86400000);
  await prisma.session.create({ data: { token, userId, activeShopId, expiresAt } });
  (await cookies()).set(COOKIE, token, {
    httpOnly: true, sameSite: 'lax', secure: process.env.NODE_ENV === 'production', path: '/', expires: expiresAt,
  });
}

export async function destroySession() {
  const jar = await cookies();
  const token = jar.get(COOKIE)?.value;
  if (token) await prisma.session.deleteMany({ where: { token } });
  jar.delete(COOKIE);
}

export async function getSession() {
  const token = (await cookies()).get(COOKIE)?.value;
  if (!token) return null;
  const s = await prisma.session.findUnique({ where: { token }, include: { user: true } });
  if (!s || s.expiresAt < new Date()) return null;
  return s;
}

/** Usuário logado + barbearia ativa. Superadmin pode "entrar" em qualquer barbearia. */
export async function requireShop() {
  const s = await getSession();
  if (!s) redirect('/admin/login');
  const shopId = s.user.role === 'superadmin' ? s.activeShopId : s.user.shopId;
  if (!shopId) redirect('/admin/plataforma');
  const shop = await prisma.shop.findUnique({ where: { id: shopId } });
  if (!shop) redirect('/admin/login');
  return { session: s, user: s.user, shop };
}

export async function requireSuperadmin() {
  const s = await getSession();
  if (!s) redirect('/admin/login');
  if (s.user.role !== 'superadmin') redirect('/admin');
  return s;
}

export async function setActiveShop(token: string, shopId: number | null) {
  await prisma.session.update({ where: { token }, data: { activeShopId: shopId } });
}
