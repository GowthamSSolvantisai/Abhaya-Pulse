'use client';

import { useEffect, useState } from 'react';
import { useRouter, usePathname } from 'next/navigation';
import { Loader2 } from 'lucide-react';
import { useAuthStore } from '@/store/auth-store';
import { getStoredUser } from '@/lib/auth';
import { Sidebar } from '@/components/layout/sidebar';
import { TopNav } from '@/components/layout/top-nav';
import { MobileTopNav } from '@/components/layout/mobile-top-nav';
import { MobileBottomNav } from '@/components/layout/mobile-bottom-nav';

function syncAuthFromLocalStorage() {
  const token = typeof window !== 'undefined' ? localStorage.getItem('accessToken') : null;
  const stored = getStoredUser();
  const { user, isAuthenticated } = useAuthStore.getState();
  if (token && stored && (!user || !isAuthenticated)) {
    useAuthStore.setState({ user: stored, isAuthenticated: true });
  }
}

export default function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const { isAuthenticated, user } = useAuthStore();
  const [authReady, setAuthReady] = useState(false);

  useEffect(() => {
    const finish = () => {
      syncAuthFromLocalStorage();
      setAuthReady(true);
    };

    if (useAuthStore.persist.hasHydrated()) {
      finish();
      return;
    }

    const unsub = useAuthStore.persist.onFinishHydration(finish);
    return unsub;
  }, []);

  useEffect(() => {
    if (!authReady) return;

    if (!isAuthenticated || !user) {
      router.push('/login');
      return;
    }

    if (user.role === 'ASSOCIATE' && pathname === '/dashboard') {
      router.replace('/dashboard/tasks');
    }
  }, [authReady, isAuthenticated, user, pathname, router]);

  /** Single scroll surface is `<main>`; lock document scroll so headers/nav stay put (esp. mobile). */
  useEffect(() => {
    if (!authReady || !isAuthenticated || !user) return;

    const html = document.documentElement;
    const { body } = document;
    const prevHtmlOverflow = html.style.overflow;
    const prevHtmlHeight = html.style.height;
    const prevBodyOverflow = body.style.overflow;
    const prevBodyHeight = body.style.height;
    html.style.overflow = 'hidden';
    html.style.height = '100%';
    body.style.overflow = 'hidden';
    body.style.height = '100%';
    return () => {
      html.style.overflow = prevHtmlOverflow;
      html.style.height = prevHtmlHeight;
      body.style.overflow = prevBodyOverflow;
      body.style.height = prevBodyHeight;
    };
  }, [authReady, isAuthenticated, user]);

  if (!authReady) {
    return (
      <div className="flex h-screen items-center justify-center bg-background">
        <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" aria-hidden />
        <span className="sr-only">Loading session</span>
      </div>
    );
  }

  if (!isAuthenticated || !user) {
    return null;
  }

  return (
    <div className="flex h-screen overflow-hidden bg-background">
      {/* Desktop sidebar — hidden on mobile via internal class */}
      <Sidebar />

      {/* Main content area */}
      <div className="flex min-h-0 flex-1 flex-col overflow-hidden lg:ml-[260px]">
        {/* Desktop top nav */}
        <TopNav />
        {/* Mobile top nav */}
        <MobileTopNav />

        {/* Route-specific mobile bar (e.g. company detail back/title/actions) — outside main */}
        <div id="dashboard-mobile-page-header" className="shrink-0 lg:hidden" />

        {/* Mobile-only slot (e.g. Tasks filter, Companies count) — below top bar, above scrolling main */}
        <div id="dashboard-mobile-subheader" className="shrink-0 lg:hidden" />

        <main className="flex min-h-0 flex-1 flex-col overflow-y-auto overscroll-y-contain p-6 [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          {children}
        </main>

        {/* Mobile bottom nav */}
        <MobileBottomNav />
      </div>
    </div>
  );
}
