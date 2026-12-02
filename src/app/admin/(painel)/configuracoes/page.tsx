import type { Metadata } from 'next';
import { headers } from 'next/headers';
import { requireShop } from '@/lib/session';
import SettingsForm from './SettingsForm';

export const metadata: Metadata = { title: 'Configurações' };

export default async function SettingsPage() {
  const { shop } = await requireShop();
  const h = await headers();
  const origin = `${h.get('x-forwarded-proto') ?? 'http'}://${h.get('host')}`;
  return (
    <SettingsForm
      publicUrl={`${origin}/b/${shop.slug}`}
      shop={{
        name: shop.name, tagline: shop.tagline, phone: shop.phone, address: shop.address, instagram: shop.instagram,
        slotInterval: shop.slotInterval, bookingDaysAhead: shop.bookingDaysAhead, minNoticeMin: shop.minNoticeMin,
        cancelHours: shop.cancelHours, plan: shop.plan,
      }}
    />
  );
}
