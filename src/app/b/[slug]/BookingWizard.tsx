'use client';

import { useEffect, useMemo, useRef, useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { Check, ChevronLeft, Clock, Scissors, Loader2, Sparkles, Sun, Sunset, Moon, ShieldCheck } from 'lucide-react';
import { addDays, fmtBRL, fmtDateLong, weekdayOf, WEEKDAYS_SHORT } from '@/lib/time';
import { cx } from '@/components/ui';
import { createBooking, fetchSlots } from './actions';
import type { Slot } from '@/lib/availability';

type Service = { id: number; name: string; description: string; image: string; durationMin: number; priceCents: number };
type Barber = { id: number; name: string; title: string };

type Props = {
  slug: string; shopName: string; today: string; lastDay: string; address: string;
  closedWeekdays: number[]; services: Service[]; barbers: Barber[];
};

const STEPS = ['Serviço', 'Profissional', 'Data e hora', 'Seus dados'];
const MONTHS = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];

const maskPhone = (v: string) => {
  const d = v.replace(/\D/g, '').slice(0, 11);
  if (d.length <= 2) return d;
  if (d.length <= 7) return `(${d.slice(0, 2)}) ${d.slice(2)}`;
  return `(${d.slice(0, 2)}) ${d.slice(2, 7)}-${d.slice(7)}`;
};

const STORAGE_KEY = 'bb_cliente';

export default function BookingWizard(p: Props) {
  const router = useRouter();
  const top = useRef<HTMLDivElement>(null);
  const [step, setStep] = useState(0);
  const [service, setService] = useState<Service | null>(null);
  const [barberId, setBarberId] = useState<number | null>(null);
  const [date, setDate] = useState(p.today);
  const [slots, setSlots] = useState<Slot[] | null>(null);
  const [time, setTime] = useState<string | null>(null);
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [notes, setNotes] = useState('');
  const [error, setError] = useState('');
  const [loadingSlots, startSlots] = useTransition();
  const [submitting, startSubmit] = useTransition();

  useEffect(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || 'null');
      if (saved?.name) setName(saved.name);
      if (saved?.phone) setPhone(maskPhone(saved.phone));
    } catch {}
  }, []);

  const days = useMemo(() => {
    const out: string[] = [];
    for (let d = p.today; d <= p.lastDay; d = addDays(d, 1)) out.push(d);
    return out;
  }, [p.today, p.lastDay]);

  useEffect(() => {
    if (step !== 2 || !service || barberId == null) return;
    setTime(null);
    startSlots(async () => setSlots(await fetchSlots(p.slug, date, service.id, barberId)));
  }, [step, date, service, barberId, p.slug]);

  const go = (n: number) => {
    setStep(n);
    setError('');
    requestAnimationFrame(() => top.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }));
  };

  const barberName = barberId ? p.barbers.find((b) => b.id === barberId)?.name : 'Qualquer profissional';
  const phoneOk = phone.replace(/\D/g, '').length >= 10;
  const canSubmit = name.trim().length >= 2 && phoneOk && !submitting;

  const submit = () => {
    if (!service || barberId == null || !time) return;
    setError('');
    startSubmit(async () => {
      const r = await createBooking({ slug: p.slug, serviceId: service.id, barberId, date, time, name, phone, notes });
      if (!r.ok) {
        setError(r.error);
        if (/reservado/.test(r.error)) { go(2); setSlots(await fetchSlots(p.slug, date, service.id, barberId)); }
        return;
      }
      try { localStorage.setItem(STORAGE_KEY, JSON.stringify({ name, phone: phone.replace(/\D/g, '') })); } catch {}
      router.push(`/agendamento/${r.token}?novo=1`);
    });
  };

  const periods = [
    { label: 'Manhã', icon: Sun, list: slots?.filter((s) => s.min < 720) ?? [] },
    { label: 'Tarde', icon: Sunset, list: slots?.filter((s) => s.min >= 720 && s.min < 1080) ?? [] },
    { label: 'Noite', icon: Moon, list: slots?.filter((s) => s.min >= 1080) ?? [] },
  ];

  return (
    <div ref={top} className="relative min-h-[100svh] scroll-mt-0 bg-ink md:rounded-b-3xl md:border-x md:border-b md:border-line">
      {/* Barra de progresso fixa */}
      <div className="glass pt-safe sticky top-0 z-30 border-b border-line/70">
        <div className="flex h-14 items-center gap-2 px-3">
          <button
            type="button"
            onClick={() => go(step - 1)}
            disabled={step === 0}
            aria-label="Voltar"
            className={cx('tap flex h-11 w-11 items-center justify-center rounded-full text-text-2', step === 0 && 'invisible')}
          >
            <ChevronLeft size={22} />
          </button>
          <div className="flex-1 text-center">
            <div className="text-[10px] uppercase tracking-[0.25em] text-text-3">Passo {step + 1} de 4</div>
            <div className="font-display text-base text-gold-100">{STEPS[step]}</div>
          </div>
          <span className="w-11" />
        </div>
        <div className="h-0.5 bg-line">
          <div className="h-0.5 bg-gradient-to-r from-gold-600 via-gold-300 to-gold-500 transition-all duration-500" style={{ width: `${((step + 1) / 4) * 100}%` }} />
        </div>
      </div>

      <div key={step} className="rise px-4 pb-40 pt-6">
        {step === 0 && (
          <section>
            <SectionTitle kicker="O que vamos fazer hoje?">Escolha o serviço</SectionTitle>
            <ul className="mt-5 space-y-3">
              {p.services.map((s) => (
                <li key={s.id}>
                  <button
                    type="button"
                    onClick={() => { setService(s); go(1); }}
                    className={cx(
                      'tap flex w-full items-stretch gap-3.5 overflow-hidden rounded-2xl border bg-surface p-2.5 pr-4 text-left',
                      service?.id === s.id ? 'border-gold-400' : 'border-line active:border-gold-500',
                    )}
                  >
                    <span className="relative h-[84px] w-[84px] shrink-0 overflow-hidden rounded-xl border border-gold-700/40 bg-surface-2">
                      {s.image ? (
                        <img src={s.image} alt="" loading="lazy" className="h-full w-full object-cover" />
                      ) : (
                        <span className="flex h-full w-full items-center justify-center text-gold-500"><Scissors size={26} /></span>
                      )}
                    </span>
                    <span className="flex min-w-0 flex-1 flex-col justify-center py-0.5">
                      <span className="font-medium leading-snug text-text">{s.name}</span>
                      {s.description && <span className="mt-0.5 line-clamp-2 text-[13px] leading-snug text-text-3">{s.description}</span>}
                      <span className="mt-2 flex items-center justify-between gap-2">
                        <span className="inline-flex items-center gap-1 text-xs text-text-2"><Clock size={12} /> {s.durationMin} min</span>
                        <span className="font-display text-lg text-gold-300">{fmtBRL(s.priceCents)}</span>
                      </span>
                    </span>
                  </button>
                </li>
              ))}
            </ul>
            {!p.services.length && <p className="text-center text-text-3">Nenhum serviço disponível no momento.</p>}
          </section>
        )}

        {step === 1 && (
          <section>
            <SectionTitle kicker="Quem vai te atender?">Escolha o profissional</SectionTitle>
            <div className="mt-5 grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => { setBarberId(0); go(2); }}
                className={cx(
                  'tap col-span-2 flex min-h-16 items-center gap-3 rounded-2xl border p-4 text-left',
                  barberId === 0 ? 'border-gold-400 bg-gold-400/10' : 'gold-border',
                )}
              >
                <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-gold-200 to-gold-600 text-ink"><Sparkles size={20} /></span>
                <span>
                  <span className="block font-medium">Qualquer profissional</span>
                  <span className="block text-[13px] text-text-3">Mostra todos os horários livres</span>
                </span>
              </button>
              {p.barbers.map((b) => (
                <button
                  key={b.id}
                  type="button"
                  onClick={() => { setBarberId(b.id); go(2); }}
                  className={cx(
                    'tap flex flex-col items-center rounded-2xl border bg-surface px-3 py-5 text-center',
                    barberId === b.id ? 'border-gold-400' : 'border-line active:border-gold-500',
                  )}
                >
                  <span className="flex h-16 w-16 items-center justify-center rounded-full bg-gradient-to-br from-gold-200 via-gold-400 to-gold-700 p-[2px]">
                    <span className="flex h-full w-full items-center justify-center rounded-full bg-ink font-display text-2xl text-gold-200">{b.name[0]}</span>
                  </span>
                  <span className="mt-3 font-medium">{b.name}</span>
                  {b.title && <span className="mt-0.5 text-xs leading-snug text-text-3">{b.title}</span>}
                </button>
              ))}
            </div>
          </section>
        )}

        {step === 2 && (
          <section>
            <SectionTitle kicker={`${MONTHS[Number(date.slice(5, 7)) - 1]} de ${date.slice(0, 4)}`}>Escolha o dia e a hora</SectionTitle>

            <div className="no-scrollbar -mx-4 mt-5 flex snap-x snap-mandatory gap-2 overflow-x-auto px-4 pb-1">
              {days.map((d) => {
                const closed = p.closedWeekdays.includes(weekdayOf(d));
                const sel = d === date;
                return (
                  <button
                    key={d}
                    type="button"
                    disabled={closed}
                    onClick={() => setDate(d)}
                    aria-pressed={sel}
                    aria-label={fmtDateLong(d)}
                    className={cx(
                      'tap flex h-[76px] w-[60px] shrink-0 snap-start flex-col items-center justify-center rounded-2xl border',
                      sel ? 'btn-gold border-transparent' : 'border-line bg-surface',
                      closed && 'opacity-25',
                    )}
                  >
                    <span className={cx('text-[10px] font-medium uppercase tracking-wider', sel ? 'text-ink/70' : 'text-text-3')}>
                      {d === p.today ? 'Hoje' : WEEKDAYS_SHORT[weekdayOf(d)]}
                    </span>
                    <span className="font-display text-2xl leading-tight">{Number(d.slice(8))}</span>
                    {d.slice(8) === '01' && <span className={cx('text-[9px] uppercase', sel ? 'text-ink/70' : 'text-gold-500')}>{MONTHS[Number(d.slice(5, 7)) - 1].slice(0, 3)}</span>}
                  </button>
                );
              })}
            </div>

            <div className="mt-6 min-h-48">
              {loadingSlots || slots === null ? (
                <div className="grid grid-cols-3 gap-2.5">
                  {Array.from({ length: 9 }, (_, i) => <div key={i} className="h-12 animate-pulse rounded-xl bg-surface-2" />)}
                </div>
              ) : slots.length === 0 ? (
                <div className="rounded-2xl border border-dashed border-line px-6 py-10 text-center">
                  <p className="text-text-2">Agenda cheia neste dia.</p>
                  <p className="mt-1 text-sm text-text-3">Tente outra data{barberId ? ' ou “Qualquer profissional”' : ''}.</p>
                </div>
              ) : (
                <div className="space-y-6">
                  {periods.map(({ label, icon: Icon, list }) =>
                    list.length ? (
                      <div key={label}>
                        <div className="mb-2.5 flex items-center gap-2 text-xs font-medium uppercase tracking-[0.2em] text-text-3">
                          <Icon size={14} className="text-gold-500" /> {label}
                          <span className="ml-auto normal-case tracking-normal">{list.length} horário{list.length > 1 ? 's' : ''}</span>
                        </div>
                        <div className="grid grid-cols-3 gap-2.5 sm:grid-cols-4">
                          {list.map((s) => (
                            <button
                              key={s.time}
                              type="button"
                              onClick={() => { setTime(s.time); go(3); }}
                              className={cx(
                                'tap h-12 rounded-xl border text-[15px] font-semibold tabular-nums',
                                time === s.time ? 'btn-gold border-transparent' : 'border-line bg-surface text-text active:border-gold-400',
                              )}
                            >
                              {s.time}
                            </button>
                          ))}
                        </div>
                      </div>
                    ) : null,
                  )}
                </div>
              )}
            </div>
          </section>
        )}

        {step === 3 && service && time && (
          <section>
            <SectionTitle kicker="Quase lá">Confirme seu horário</SectionTitle>

            <div className="gold-border mt-5 overflow-hidden rounded-2xl">
              {service.image && (
                <div className="relative h-28">
                  <img src={service.image} alt="" className="h-full w-full object-cover" />
                  <div className="absolute inset-0 bg-gradient-to-t from-surface to-transparent" />
                </div>
              )}
              <div className={cx('p-4', service.image && '-mt-8 relative')}>
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <div className="font-display text-xl text-gold-100">{service.name}</div>
                    <div className="text-sm text-text-2">{barberId ? `com ${barberName}` : 'com o profissional disponível'}</div>
                  </div>
                  <div className="font-display text-xl text-gold-300">{fmtBRL(service.priceCents)}</div>
                </div>
                <div className="divider-gold my-3" />
                <div className="flex items-center justify-between text-sm">
                  <span className="text-text">{fmtDateLong(date)}</span>
                  <span className="font-display text-lg text-gold-200">{time}</span>
                </div>
                {p.address && <div className="mt-1 text-xs text-text-3">{p.address}</div>}
              </div>
            </div>

            <form id="booking-form" className="mt-6 grid gap-4" onSubmit={(e) => { e.preventDefault(); submit(); }}>
              <Field label="Seu nome">
                <input className="field h-12" required minLength={2} maxLength={80} autoComplete="name" enterKeyHint="next"
                  value={name} onChange={(e) => setName(e.target.value)} placeholder="Como devemos te chamar?" />
              </Field>
              <Field label="WhatsApp" hint="para lembrete e contato">
                <input className="field h-12" required type="tel" inputMode="tel" autoComplete="tel" enterKeyHint="done"
                  value={phone} onChange={(e) => setPhone(maskPhone(e.target.value))} placeholder="(11) 99999-9999" />
              </Field>
              <Field label="Observações" hint="opcional">
                <textarea className="field min-h-20" maxLength={300} value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Algo que o barbeiro deva saber?" />
              </Field>
              {error && <p role="alert" className="rounded-xl border border-bad/40 bg-bad/10 px-3 py-2.5 text-sm text-bad">{error}</p>}
              <p className="flex items-center gap-2 text-xs text-text-3"><ShieldCheck size={14} className="text-gold-500" /> Seus dados ficam apenas com a {p.shopName}.</p>
            </form>
          </section>
        )}
      </div>

      {/* Resumo + ação, fixo no rodapé (zona do polegar) */}
      {step > 0 && service && (
        <div className="glass pb-safe fixed inset-x-0 bottom-0 z-40 border-t border-gold-700/40 md:sticky">
          <div className="mx-auto flex max-w-xl items-center gap-3 px-4 pt-3">
            <div className="min-w-0 flex-1">
              <div className="truncate text-sm font-medium text-text">{service.name}</div>
              <div className="truncate text-xs text-text-3">
                {[barberId != null && barberName, step >= 3 && time && `${date.slice(8)}/${date.slice(5, 7)} às ${time}`].filter(Boolean).join(' · ') || `${service.durationMin} min`}
              </div>
            </div>
            {step === 3 ? (
              <button type="submit" form="booking-form" disabled={!canSubmit}
                className="btn-gold shine tap flex h-12 shrink-0 items-center gap-2 rounded-xl px-5 text-[15px] font-semibold">
                {submitting ? <><Loader2 size={18} className="animate-spin" /> Agendando</> : <><Check size={18} /> Confirmar</>}
              </button>
            ) : (
              <div className="shrink-0 text-right">
                <div className="text-[10px] uppercase tracking-wider text-text-3">Total</div>
                <div className="font-display text-lg text-gold-300">{fmtBRL(service.priceCents)}</div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

function SectionTitle({ kicker, children }: { kicker: string; children: React.ReactNode }) {
  return (
    <div className="text-center">
      <div className="ornament text-[10px] uppercase tracking-[0.3em]"><span>{kicker}</span></div>
      <h2 className="mt-2 font-display text-[1.7rem] leading-tight text-gold-100">{children}</h2>
    </div>
  );
}

function Field({ label, hint, children }: { label: string; hint?: string; children: React.ReactNode }) {
  return (
    <label className="block">
      <span className="mb-1.5 block text-xs font-medium uppercase tracking-wider text-text-2">
        {label}{hint && <span className="ml-1 normal-case tracking-normal text-text-3">· {hint}</span>}
      </span>
      {children}
    </label>
  );
}
