import Link from 'next/link';
import { btn, Logo } from '@/components/ui';

export default function NotFound() {
  return (
    <main className="bg-luxe flex min-h-dvh flex-col items-center justify-center px-4 text-center">
      <Logo size="lg" />
      <h1 className="text-gold-gradient mt-6 font-display text-5xl">404</h1>
      <p className="mt-2 text-text-2">Página não encontrada.</p>
      <Link href="/" className={`${btn.ghost} mt-6`}>Voltar ao início</Link>
    </main>
  );
}
