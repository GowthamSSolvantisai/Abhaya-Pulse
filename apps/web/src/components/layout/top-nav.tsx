'use client';

import { useState } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import { useQuery } from '@tanstack/react-query';
import { Bell, LogOut, Search } from 'lucide-react';
import { toast } from 'sonner';

import { NotificationsPanel } from '@/components/notifications/notifications-panel';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { useAuthStore } from '@/store/auth-store';
import { logout } from '@/lib/auth';
import { api } from '@/lib/api';
import { getInitials } from '@/lib/utils';

const PAGE_TITLES: Record<string, string> = {
  '/dashboard': 'Dashboard',
  '/dashboard/tasks': 'Tasks',
  '/dashboard/companies': 'Companies',
  '/dashboard/people': 'Teams',
  '/dashboard/employees': 'My Team',
  '/dashboard/appraisals': 'Appraisals',
  '/dashboard/reviews': 'Reviews',
  '/dashboard/settings': 'Settings',
  '/dashboard/progress': 'Progress',
  '/dashboard/notifications': 'Notifications',
};

function getDashboardTitle(pathname: string): string {
  if (pathname === '/dashboard') return 'Dashboard';
  if (/^\/dashboard\/companies\/[^/]+$/.test(pathname)) return 'Company Detail';
  if (/^\/dashboard\/tasks\/[^/]+$/.test(pathname)) return 'Task Detail';
  const entries = Object.entries(PAGE_TITLES).filter(([k]) => k !== '/dashboard');
  const sorted = entries.sort((a, b) => b[0].length - a[0].length);
  const hit = sorted.find(([k]) => pathname === k || pathname.startsWith(`${k}/`));
  return hit?.[1] ?? 'Dashboard';
}

export function TopNav() {
  const pathname = usePathname();
  const router = useRouter();
  const { user, logout: logoutStore } = useAuthStore();
  const [notifOpen, setNotifOpen] = useState(false);

  const { data: unreadPayload } = useQuery({
    queryKey: ['notifications-unread-count'],
    queryFn: () => api.get<{ count: number }>('/notifications/unread-count'),
    enabled: !!user,
    staleTime: 30_000,
    refetchInterval: 60_000,
  });
  const unread = unreadPayload?.count ?? 0;

  const title = getDashboardTitle(pathname);

  const initials = user ? getInitials(`${user.firstName} ${user.lastName}`) : 'U';

  const handleLogout = async () => {
    try {
      await logout();
      logoutStore();
      toast.success('Logged out successfully');
      router.push('/login');
    } catch {
      toast.error('Failed to logout');
    }
  };

  return (
    <header className="hidden lg:flex items-center justify-between h-[68px] px-8 border-b border-[#CBCCC9] dark:border-[#2E2E2E]">
      {/* Left — page title */}
      <h1 className="font-inter text-xl font-bold text-[#111111] dark:text-white">
        {title}
      </h1>

      {/* Right cluster */}
      <div className="flex items-center gap-3">
        {/* Search box */}
        <div className="flex items-center gap-2 w-[280px] rounded-sm border border-input bg-transparent px-2 py-1.5">
          <Search className="h-4 w-4 text-[#B8B9B6] shrink-0" strokeWidth={1.5} />
          <input
            type="text"
            placeholder="Search..."
            className="flex-1 bg-transparent font-geist text-sm text-foreground placeholder:text-[#B8B9B6] outline-none"
          />
        </div>

        {/* Notifications — Pencil V2/Notifications (popover 380px) */}
        <Popover open={notifOpen} onOpenChange={setNotifOpen}>
          <PopoverTrigger asChild>
            <button
              type="button"
              className="relative flex h-10 w-10 items-center justify-center rounded-full border border-[#2E2E2E] bg-[#111111] dark:border-[#2E2E2E] dark:bg-[#111111] [html:not(.dark)_&]:border-[#CBCCC9] [html:not(.dark)_&]:bg-white"
              aria-label="Notifications"
            >
              <Bell
                className="h-5 w-5 text-white dark:text-white [html:not(.dark)_&]:text-[#111111]"
                strokeWidth={1}
              />
              {unread > 0 ? (
                <span className="absolute -right-0.5 -top-0.5 flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-destructive px-0.5 font-inter text-[10px] font-bold leading-none text-white">
                  {unread > 9 ? '9+' : unread}
                </span>
              ) : null}
            </button>
          </PopoverTrigger>
          <PopoverContent
            align="end"
            side="bottom"
            sideOffset={8}
            className="w-[380px] overflow-hidden rounded-xl border border-border bg-card p-0 shadow-[0_8px_24px_rgba(0,0,0,0.12)] dark:shadow-[0_8px_24px_rgba(0,0,0,0.35)]"
          >
            <NotificationsPanel />
          </PopoverContent>
        </Popover>

        {/* Avatar */}
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <button className="flex items-center justify-center h-10 w-10 rounded-full bg-[#2E2E2E] border border-transparent dark:bg-[#2E2E2E] [html:not(.dark)_&]:bg-[#E7E8E5]">
              <span className="font-jetbrains-mono text-sm font-semibold text-white dark:text-white [html:not(.dark)_&]:text-[#18181b]">
                {initials}
              </span>
            </button>
          </DropdownMenuTrigger>
          <DropdownMenuContent className="w-56" align="end" forceMount>
            <DropdownMenuLabel className="font-normal">
              <div className="flex flex-col space-y-1">
                <p className="text-sm font-medium">{user?.firstName} {user?.lastName}</p>
                <p className="text-xs text-muted-foreground">{user?.email}</p>
              </div>
            </DropdownMenuLabel>
            <DropdownMenuSeparator />
            <DropdownMenuItem onClick={handleLogout} className="text-destructive">
              <LogOut className="mr-2 h-4 w-4" />
              Log out
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </header>
  );
}
