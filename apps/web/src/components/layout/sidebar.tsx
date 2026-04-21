'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  Hexagon,
  LayoutDashboard,
  ListChecks,
  Building2,
  Users,
  TrendingUp,
  Settings,
} from 'lucide-react';

import { cn } from '@/lib/utils';
import { useAuthStore } from '@/store/auth-store';

const navItems = [
  { name: 'Dashboard', href: '/dashboard', icon: LayoutDashboard },
  { name: 'Tasks', href: '/dashboard/tasks', icon: ListChecks },
  { name: 'Companies', href: '/dashboard/companies', icon: Building2 },
  { name: 'Teams', href: '/dashboard/people', icon: Users },
  { name: 'Appraisals', href: '/dashboard/appraisals', icon: TrendingUp },
  { name: 'Settings', href: '/dashboard/settings', icon: Settings },
];

const associateNavHrefs = new Set([
  '/dashboard/tasks',
  '/dashboard/people',
  '/dashboard/appraisals',
  '/dashboard/settings',
]);

/** Manager: same as full nav except Companies (orgs) */
const managerNavHrefs = new Set([
  '/dashboard',
  '/dashboard/tasks',
  '/dashboard/people',
  '/dashboard/appraisals',
  '/dashboard/settings',
]);

export function Sidebar() {
  const pathname = usePathname();
  const role = useAuthStore((s) => s.user?.role);
  const visibleNavItems =
    role === 'ASSOCIATE'
      ? navItems.filter((item) => associateNavHrefs.has(item.href))
      : role === 'MANAGER'
        ? navItems.filter((item) => managerNavHrefs.has(item.href))
        : navItems;

  return (
    <aside
      className={cn(
        'hidden lg:flex fixed left-0 top-0 z-40 h-screen w-[260px] flex-col',
        'bg-[#18181b] dark:bg-[#18181b]',
        'border-r border-white/10 dark:border-white/10',
        '[html:not(.dark)_&]:bg-[#E7E8E5] [html:not(.dark)_&]:border-[#CBCCC9]'
      )}
      style={{ gap: 24 }}
    >
      {/* ── Header ── */}
      <div
        className={cn(
          'flex items-center justify-center h-[88px] px-8',
          'border-b border-white/10 dark:border-white/10',
          '[html:not(.dark)_&]:border-[#CBCCC9]'
        )}
      >
        <div className="flex items-center gap-2">
          <Hexagon className="h-6 w-6 text-[#F5A623] dark:text-[#F5A623] [html:not(.dark)_&]:text-[#E8941A]" strokeWidth={2.5} />
          <span className="font-jetbrains-mono text-sm font-bold tracking-[2px] text-[#FF8400]">
            ABHAYA PULSE
          </span>
        </div>
      </div>

      {/* ── Navigation ── */}
      <nav className="flex-1 flex flex-col px-4 overflow-y-auto scrollbar-thin">
        <div className="px-4 py-4">
          <span className="font-jetbrains-mono text-sm font-normal text-[#fafafa] dark:text-[#fafafa] [html:not(.dark)_&]:text-[#666666]">
            MAIN MENU
          </span>
        </div>

        <div className="flex flex-col gap-1">
          {visibleNavItems.map((item) => {
            const isActive =
              item.href === '/dashboard'
                ? pathname === '/dashboard'
                : pathname === item.href || pathname.startsWith(item.href + '/');
            const Icon = item.icon;

            return (
              <Link key={item.name} href={item.href}>
                <div
                  className={cn(
                    'flex items-center gap-4 rounded-full px-4 py-3 transition-colors',
                    isActive
                      ? 'bg-[#2a2a30] dark:bg-[#2a2a30] [html:not(.dark)_&]:bg-[#CBCCC9]'
                      : 'hover:bg-white/5 [html:not(.dark)_&]:hover:bg-black/5'
                  )}
                >
                  <Icon
                    className={cn(
                      'h-6 w-6 shrink-0',
                      isActive
                        ? 'text-[#fafafa] dark:text-[#fafafa] [html:not(.dark)_&]:text-[#18181b]'
                        : 'text-[#fafafa] dark:text-[#fafafa] [html:not(.dark)_&]:text-[#666666]'
                    )}
                    strokeWidth={1}
                  />
                  <span
                    className={cn(
                      'font-geist text-base',
                      isActive
                        ? 'text-[#fafafa] dark:text-[#fafafa] [html:not(.dark)_&]:text-[#18181b]'
                        : 'text-[#fafafa] dark:text-[#fafafa] [html:not(.dark)_&]:text-[#666666]'
                    )}
                  >
                    {item.name}
                  </span>
                </div>
              </Link>
            );
          })}
        </div>
      </nav>
    </aside>
  );
}
