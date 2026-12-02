import Link from 'next/link';
import { CalendarClock, LayoutDashboard, Smartphone, Users, ShieldCheck, Sparkles } from 'lucide-react';
import { btn, Logo } from '@/components/ui';

const FEATURES = [
  { icon: Smartphone, t: 'Agendamento 24h', d: 'Seu cliente escolhe serviço, profissional e horário pelo celular, sem precisar chamar no WhatsApp.' },
  { icon: CalendarClock, t: 'Agenda inteligente', d: 'Respeita expediente, almoço, folgas e a duração de cada serviço. Sem horário duplicado.' },
  { icon: LayoutDashboard, t: 'Dashboard completo', d: 'Faturamento, ticket médio, ocupação, horários de pico e desempenho de cada barbeiro.' },
  { icon: Users, t: 'Base de clientes', d: 'Histórico, total gasto, faltas e anotações. Saiba quem sumiu e chame de volta.' },
  { icon: ShieldCheck, t: 'Cancelamento com regra', d: 'O cliente cancela pelo link até o prazo que você definir — o horário volta para a agenda.' },
  { icon: Sparkles, t: 'Sua marca', d: 'Página própria com o nome, slogan, endereço e Instagram da sua barbearia.' },
];

export default function Home() {
  return (
    <main className="bg-luxe relative min-h-dvh">
      <div className="pointer-events-none absolute inset-x-0 top-0 h-[90svh] overflow-hidden">
        <img src="/img/capa.jpg" alt="" className="h-full w-full object-cover object-[60%_30%] opacity-45" />
        <div className="absolute inset-0 bg-gradient-to-b from-ink/60 via-ink/50 to-ink" />
      </div>
      <header className="relative mx-auto flex max-w-6xl items-center justify-between px-4 py-6">
        <div className="flex items-center gap-3">
          <Logo />
          <span className="text-gold-gradient font-display text-xl font-semibold">Navalha de Ouro</span>
        </div>
        <Link href="/admin/login" className={btn.ghost}>Entrar</Link>
      </header>

      <section className="relative mx-auto max-w-4xl px-4 pb-16 pt-12 text-center sm:pt-20">
        <p className="text-xs uppercase tracking-[0.35em] text-gold-400">Sistema para barbearias</p>
        <h1 className="mt-4 font-display text-4xl font-semibold leading-tight sm:text-6xl">
          Agenda cheia, <span className="text-gold-gradient">gestão de ouro.</span>
        </h1>
        <p className="mx-auto mt-5 max-w-2xl text-lg text-text-2">
          Seus clientes agendam de casa, a qualquer hora. Você acompanha tudo num painel elegante e feito para o dia a dia da barbearia.
        </p>
        <div className="mt-8 flex flex-wrap justify-center gap-3">
          <Link href="/b/demo" className={`${btn.gold} px-7 py-3.5 text-base`}>Ver agendamento de exemplo</Link>
          <Link href="/admin/login" className={`${btn.ghost} px-7 py-3.5 text-base`}>Acessar painel</Link>
        </div>
      </section>

      <div className="divider-gold relative mx-auto max-w-4xl" />

      <section className="relative mx-auto grid max-w-6xl gap-4 px-4 py-16 sm:grid-cols-2 lg:grid-cols-3">
        {FEATURES.map(({ icon: Icon, t, d }) => (
          <div key={t} className="gold-border rounded-2xl p-6">
            <span className="flex h-11 w-11 items-center justify-center rounded-xl border border-gold-700 bg-ink text-gold-300"><Icon size={20} /></span>
            <h2 className="mt-4 font-display text-xl text-gold-100">{t}</h2>
            <p className="mt-2 text-sm leading-relaxed text-text-2">{d}</p>
          </div>
        ))}
      </section>

      <footer className="border-t border-line py-8 text-center text-xs text-text-3">© {new Date().getFullYear()} Navalha de Ouro</footer>
    </main>
  );
}
