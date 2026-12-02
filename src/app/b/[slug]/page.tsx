import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { MapPin, Instagram, MessageCircle } from 'lucide-react';
import { prisma } from '@/lib/db';
import { addDays, nowInTz } from '@/lib/time';
import { Logo } from '@/components/ui';
import BookingWizard from './BookingWizard';

type Props = { params: Promise<{ slug: string }> };

async function getShop(slug: string) {
  return prisma.shop.findUnique({
    where: { slug },
    include: {
      services: { where: { active: true }, orderBy: [{ sort: 'asc' }, { id: 'asc' }] },
      barbers: { where: { active: true }, orderBy: [{ sort: 'asc' }, { id: 'asc' }] },
      hours: { orderBy: { weekday: 'asc' } },
    },
  });
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const shop = await getShop((await params).slug);
  if (!shop) return { title: 'Barbearia não encontrada' };
  return {
    title: `Agendar · ${shop.name}`,
    description: shop.tagline || `Agende seu horário na ${shop.name}.`,
    openGraph: { title: shop.name, description: shop.tagline, images: shop.coverImage ? [shop.coverImage] : [] },
  };
}

export const dynamic = 'force-dynamic';

export default async function BookingPage({ params }: Props) {
  const shop = await getShop((await params).slug);
  if (!shop || !shop.active) notFound();

  const today = nowInTz(shop.timezone).date;
  const closedWeekdays = shop.hours.filter((h) => h.closed).map((h) => h.weekday);
  const wa = shop.phone ? `https://wa.me/${shop.phone.replace(/\D/g, '')}` : null;
  const maps = shop.address ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(shop.address)}` : null;

  return (
    <main className="min-h-dvh bg-ink">
      {/* Capa: no celular ocupa o topo; no desktop vira fundo fixo atrás do cartão */}
      <div className="fixed inset-0 -z-0 hidden md:block">
        {shop.coverImage && <img src={shop.coverImage} alt="" className="h-full w-full object-cover opacity-40" />}
        <div className="absolute inset-0 bg-gradient-to-b from-ink/40 via-ink/70 to-ink" />
      </div>

      <div className="relative mx-auto max-w-xl md:py-10">
        <header className="relative overflow-hidden md:rounded-t-3xl">
          <div className="relative h-[46svh] min-h-80 max-h-[460px] md:h-80">
            {shop.coverImage && (
              <img src={shop.coverImage} alt={`Ambiente da ${shop.name}`} className="absolute inset-0 h-full w-full object-cover object-[60%_28%]" fetchPriority="high" />
            )}
            <div className="hero-veil absolute inset-0" />
            <div className="pt-safe absolute inset-x-0 top-0 flex justify-center pt-5">
              <span className="glass rounded-full border border-gold-700/60 px-3 py-1 text-[10px] uppercase tracking-[0.3em] text-gold-200">
                Agendamento online
              </span>
            </div>
            <div className="absolute inset-x-0 bottom-0 px-5 pb-6 text-center">
              <div className="flex justify-center"><Logo size="lg" /></div>
              <h1 className="text-gold-gradient mt-3 font-display text-[2.4rem] font-semibold leading-[1.05] sm:text-5xl">{shop.name}</h1>
              {shop.tagline && <p className="mx-auto mt-2 max-w-sm text-[15px] text-text-2">{shop.tagline}</p>}
            </div>
          </div>

          {/* Atalhos de contato: grandes para o polegar */}
          {(wa || maps || shop.instagram) && (
            <nav className="flex gap-2 px-4 pb-2 md:bg-ink/60" aria-label="Contato">
              {maps && (
                <a href={maps} target="_blank" rel="noreferrer" className="tap flex min-h-11 flex-1 items-center justify-center gap-1.5 whitespace-nowrap rounded-xl border border-line bg-surface/80 px-2 text-xs text-text-2">
                  <MapPin size={15} className="shrink-0 text-gold-400" /> Localização
                </a>
              )}
              {wa && (
                <a href={wa} target="_blank" rel="noreferrer" className="tap flex min-h-11 flex-1 items-center justify-center gap-1.5 whitespace-nowrap rounded-xl border border-line bg-surface/80 px-2 text-xs text-text-2">
                  <MessageCircle size={15} className="shrink-0 text-gold-400" /> WhatsApp
                </a>
              )}
              {shop.instagram && (
                <a href={`https://instagram.com/${shop.instagram}`} target="_blank" rel="noreferrer" className="tap flex min-h-11 flex-1 items-center justify-center gap-1.5 whitespace-nowrap rounded-xl border border-line bg-surface/80 px-2 text-xs text-text-2">
                  <Instagram size={15} className="shrink-0 text-gold-400" /> Instagram
                </a>
              )}
            </nav>
          )}
        </header>

        <BookingWizard
          slug={shop.slug}
          shopName={shop.name}
          today={today}
          lastDay={addDays(today, shop.bookingDaysAhead)}
          closedWeekdays={closedWeekdays}
          services={shop.services.map((s) => ({ id: s.id, name: s.name, description: s.description, image: s.image, durationMin: s.durationMin, priceCents: s.priceCents }))}
          barbers={shop.barbers.map((b) => ({ id: b.id, name: b.name, title: b.title }))}
          address={shop.address}
        />
      </div>
    </main>
  );
}
