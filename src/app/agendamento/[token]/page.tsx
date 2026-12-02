import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { CalendarPlus, CheckCircle2, MapPin, MessageCircle } from 'lucide-react';
import { prisma } from '@/lib/db';
import { fmtBRL, fmtDateLong, fmtMin, nowInTz, diffDays } from '@/lib/time';
import { btn, cx, Logo, StatusBadge } from '@/components/ui';
import CancelButton from './CancelButton';

export const metadata: Metadata = { title: 'Seu agendamento', robots: { index: false } };
export const dynamic = 'force-dynamic';

type Props = { params: Promise<{ token: string }>; searchParams: Promise<{ novo?: string }> };

export default async function ManageBooking({ params, searchParams }: Props) {
  const { token } = await params;
  const { novo } = await searchParams;
  const a = await prisma.appointment.findUnique({
    where: { token },
    include: { shop: true, service: true, barber: true, client: true },
  });
  if (!a) notFound();

  const now = nowInTz(a.shop.timezone);
  const minutesUntil = diffDays(now.date, a.date) * 1440 + a.startMin - now.minutes;
  const canCancel = a.status === 'confirmed' && minutesUntil >= a.shop.cancelHours * 60;

  const when = `${fmtDateLong(a.date)} às ${fmtMin(a.startMin)}`;
  const gcalDate = (m: number) => `${a.date.replaceAll('-', '')}T${fmtMin(m).replace(':', '')}00`;
  const gcal = `https://calendar.google.com/calendar/render?action=TEMPLATE&text=${encodeURIComponent(`${a.service.name} · ${a.shop.name}`)}&dates=${gcalDate(a.startMin)}/${gcalDate(a.endMin)}&ctz=${encodeURIComponent(a.shop.timezone)}&location=${encodeURIComponent(a.shop.address)}`;
  const waText = `Olá! Acabei de agendar: ${a.service.name} com ${a.barber.name}, ${when}. Nome: ${a.client.name}.`;
  const wa = a.shop.phone ? `https://wa.me/${a.shop.phone.replace(/\D/g, '')}?text=${encodeURIComponent(waText)}` : null;

  return (
    <main className="bg-luxe min-h-dvh pb-safe">
      <div className="relative h-44 overflow-hidden sm:h-56">
        {a.shop.coverImage && <img src={a.shop.coverImage} alt="" className="absolute inset-0 h-full w-full object-cover" />}
        <div className="hero-veil absolute inset-0" />
        <div className="pt-safe absolute inset-x-0 bottom-0 flex flex-col items-center pb-4 text-center">
          <Logo />
          <p className="text-gold-gradient mt-1 font-display text-xl font-semibold">{a.shop.name}</p>
        </div>
      </div>
      <div className="mx-auto w-full max-w-lg px-4 pb-10">
        <div className="gold-border -mt-2 rounded-2xl p-5 sm:p-6">
          {novo && a.status === 'confirmed' && (
            <div className="mb-5 flex items-center gap-3 rounded-xl border border-ok/30 bg-ok/10 p-3 text-ok">
              <CheckCircle2 size={22} />
              <div>
                <div className="font-medium">Agendamento confirmado!</div>
                <div className="text-sm text-ok/80">Guarde este link para consultar ou cancelar.</div>
              </div>
            </div>
          )}

          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="text-xs uppercase tracking-wider text-text-3">Seu horário</p>
              <h1 className="mt-1 font-display text-2xl text-gold-100">{a.service.name}</h1>
            </div>
            <StatusBadge status={a.status} />
          </div>

          <dl className="mt-5 space-y-3 text-sm">
            <Item k="Quando" v={when} />
            <Item k="Profissional" v={a.barber.name} />
            <Item k="Duração" v={`${a.endMin - a.startMin} min`} />
            <Item k="Valor" v={fmtBRL(a.priceCents)} />
            <Item k="Cliente" v={a.client.name} />
          </dl>

          {a.shop.address && (
            <p className="mt-5 flex items-center gap-2 text-sm text-text-2"><MapPin size={15} className="text-gold-400" /> {a.shop.address}</p>
          )}

          {a.status === 'confirmed' && (
            <div className="mt-6 grid gap-2 sm:grid-cols-2">
              <a href={gcal} target="_blank" rel="noreferrer" className={btn.ghost}><CalendarPlus size={16} /> Google Agenda</a>
              {wa && <a href={wa} target="_blank" rel="noreferrer" className={btn.ghost}><MessageCircle size={16} /> Avisar no WhatsApp</a>}
            </div>
          )}

          <div className="divider-gold my-6" />

          {a.status === 'confirmed' ? (
            canCancel ? (
              <CancelButton token={a.token} />
            ) : (
              <p className="text-center text-sm text-text-3">
                Cancelamentos online até {a.shop.cancelHours}h antes. Para alterar, fale com a barbearia.
              </p>
            )
          ) : null}

          <Link href={`/b/${a.shop.slug}`} className={cx(btn.gold, 'mt-4 w-full')}>Fazer novo agendamento</Link>
        </div>
      </div>
    </main>
  );
}

function Item({ k, v }: { k: string; v: string }) {
  return (
    <div className="flex justify-between gap-4 border-b border-line/60 pb-2">
      <dt className="text-text-3">{k}</dt>
      <dd className="text-right text-text">{v}</dd>
    </div>
  );
}
