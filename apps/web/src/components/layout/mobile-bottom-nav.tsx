'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { LayoutDashboard, ListChecks, Building2, Users, Ellipsis, Settings, TrendingUp } from 'lucide-react';

import { cn } from '@/lib/utils';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { useAuthStore } from '@/store/auth-store';

const mainTabs = [
  { name: 'Home', href: '/dashboard', icon: LayoutDashboard },
  { name: 'Tasks', href: '/dashboard/tasks', icon: ListChecks },
  { name: 'Orgs', href: '/dashboard/companies', icon: Building2 },
  { name: 'Teams', href: '/dashboard/people', icon: Users },
] as const;

/** Associate: no dashboard / companies; primary bar is Tasks, Teams, Appraisals, Settings */
const associateMainTabs = [
  { name: 'Tasks', href: '/dashboard/tasks', icon: ListChecks },
  { name: 'Teams', href: '/dashboard/people', icon: Users },
  { name: 'Appraisals', href: '/dashboard/appraisals', icon: TrendingUp },
  { name: 'Settings', href: '/dashboard/settings', icon: Settings },
] as const;

/** Manager: Home + Tasks + Teams + Appraisals + Settings (no Orgs) */
const managerMainTabs = [
  { name: 'Home', href: '/dashboard', icon: LayoutDashboard },
  { name: 'Tasks', href: '/dashboard/tasks', icon: ListChecks },
  { name: 'Teams', href: '/dashboard/people', icon: Users },
  { name: 'Appraisals', href: '/dashboard/appraisals', icon: TrendingUp },
  { name: 'Settings', href: '/dashboard/settings', icon: Settings },
] as const;

const moreDestinations = [
  { name: 'Appraisals', href: '/dashboard/appraisals', icon: TrendingUp },
  { name: 'Settings', href: '/dashboard/settings', icon: Settings },
] as const;

function isMainTabActive(pathname: string, href: string) {
  return href === '/dashboard' ? pathname === '/dashboard' : pathname === href || pathname.startsWith(`${href}/`);
}

function isMoreActive(pathname: string) {
  return moreDestinations.some(
    d => pathname === d.href || pathname.startsWith(`${d.href}/`),
  );
}

export function MobileBottomNav() {
  const pathname = usePathname();
  const user = useAuthStore((s) => s.user);
  const isAssociate = user?.role === 'ASSOCIATE';
  const isManager = user?.role === 'MANAGER';
  const moreActive = isMoreActive(pathname);

  const tabs = isAssociate ? associateMainTabs : isManager ? managerMainTabs : mainTabs;
  const showMoreMenu = !isAssociate && !isManager;

  return (
    <nav
      className={cn(
        'z-40 flex min-h-16 w-full shrink-0 items-stretch border-t border-[#CBCCC9] bg-card lg:hidden',
        'pb-[env(safe-area-inset-bottom,0px)] dark:border-[#2E2E2E]',
      )}
    >
      {tabs.map((tab) => {
        const isActive = isMainTabActive(pathname, tab.href);
        const Icon = tab.icon;

        return (
          <Link
            key={tab.name}
            href={tab.href}
            className="flex min-h-16 min-w-0 flex-1 flex-col items-center justify-end gap-0.5 px-0.5 pb-2 pt-2"
          >
            <Icon
              className={cn(
                'h-[22px] w-[22px] shrink-0',
                isActive ? 'text-primary' : 'text-muted-foreground',
              )}
              strokeWidth={1.5}
            />
            <span
              className={cn(
                'max-w-full truncate font-inter text-[11px] leading-none tracking-tight',
                isActive ? 'font-semibold text-primary' : 'font-normal text-muted-foreground',
              )}
            >
              {tab.name}
            </span>
            <div className="flex h-1 w-full shrink-0 items-center justify-center" aria-hidden>
              <span
                className={cn(
                  'h-0.5 w-[22px] shrink-0 rounded-full transition-colors',
                  isActive ? 'bg-primary' : 'bg-transparent',
                )}
              />
            </div>
          </Link>
        );
      })}

      {showMoreMenu ? (
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <button
            type="button"
            className="flex min-h-16 min-w-0 flex-1 flex-col items-center justify-end gap-0.5 px-0.5 pb-2 pt-2 outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
          >
            <Ellipsis
              className={cn(
                'h-[22px] w-[22px] shrink-0',
                moreActive ? 'text-primary' : 'text-muted-foreground',
              )}
              strokeWidth={1.5}
            />
            <span
              className={cn(
                'max-w-full truncate font-inter text-[11px] leading-none tracking-tight',
                moreActive ? 'font-semibold text-primary' : 'font-normal text-muted-foreground',
              )}
            >
              More
            </span>
            <div className="flex h-1 w-full shrink-0 items-center justify-center" aria-hidden>
              <span
                className={cn(
                  'h-0.5 w-[22px] shrink-0 rounded-full transition-colors',
                  moreActive ? 'bg-primary' : 'bg-transparent',
                )}
              />
            </div>
          </button>
        </DropdownMenuTrigger>
        <DropdownMenuContent
          side="top"
          align="center"
          sideOffset={12}
          className="z-50 w-[min(calc(100vw-2rem),18rem)]"
        >
          {moreDestinations.map((item) => (
            <DropdownMenuItem key={item.href} asChild>
              <Link
                href={item.href}
                className="flex cursor-pointer items-center gap-2 font-inter text-sm"
              >
                <item.icon className="h-4 w-4 shrink-0" strokeWidth={1.5} />
                {item.name}
              </Link>
            </DropdownMenuItem>
          ))}
        </DropdownMenuContent>
      </DropdownMenu>
      ) : null}
    </nav>
  );
}
