import { requireShop } from '@/lib/session';
import Sidebar from '@/components/admin/Sidebar';

export const dynamic = 'force-dynamic';

export default async function PanelLayout({ children }: { children: React.ReactNode }) {
  const { shop, user } = await requireShop();
  return (
    <div className="min-h-dvh bg-ink">
      <Sidebar mode="shop" shopName={shop.name} shopSlug={shop.slug} userName={user.name} isSuper={user.role === 'superadmin'} />
      <div className="lg:pl-64">
        <main className="mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:py-10">{children}</main>
      </div>
    </div>
  );
}
