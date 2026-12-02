import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { getSession } from '@/lib/session';
import { Logo } from '@/components/ui';
import LoginForm from './LoginForm';

export const metadata: Metadata = { title: 'Entrar' };

export default async function LoginPage() {
  const s = await getSession();
  if (s) redirect(s.user.role === 'superadmin' && !s.activeShopId ? '/admin/plataforma' : '/admin');

  return (
    <main className="bg-luxe flex min-h-dvh items-center justify-center px-4">
      <div className="w-full max-w-sm">
        <div className="mb-8 text-center">
          <div className="flex justify-center"><Logo size="lg" /></div>
          <h1 className="text-gold-gradient mt-4 font-display text-3xl font-semibold">Navalha de Ouro</h1>
          <p className="mt-1 text-sm text-text-3">Painel da barbearia</p>
        </div>
        <div className="gold-border rounded-2xl p-6">
          <LoginForm />
        </div>
      </div>
    </main>
  );
}
