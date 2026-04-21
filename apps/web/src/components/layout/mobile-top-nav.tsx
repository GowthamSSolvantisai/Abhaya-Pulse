'use client';

import { useState } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import { useQuery } from '@tanstack/react-query';
import { Bell, LogOut } from 'lucide-react';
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
import { Dialog, DialogContent, DialogTitle } from '@/components/ui/dialog';
import { useAuthStore } from '@/store/auth-store';
import { logout } from '@/lib/auth';
import { api } from '@/lib/api';
import { cn, getInitials } from '@/lib/utils';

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

export function MobileTopNav() {
  const pathname = usePathname();
  const router = useRouter();
  const user = useAuthStore((s) => s.user);
  const logoutStore = useAuthStore((s) => s.logout);
  const [notifOpen, setNotifOpen] = useState(false);

  const { data: unreadPayload } = useQuery({
    queryKey: ['notifications-unread-count'],
    queryFn: () => api.get<{ count: number }>('/notifications/unread-count'),
    enabled: !!user,
    staleTime: 30_000,
    refetchInterval: 60_000,
  });
  const unread = unreadPayload?.count ?? 0;

  if (/^\/dashboard\/companies\/[^/]+$/.test(pathname)) {
    return null;
  }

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
    <>
      <header className="sticky top-0 z-30 flex min-h-16 items-center justify-between border-b border-[#2B367422] bg-[rgba(255,255,255,0.6)] px-5 py-3.5 backdrop-blur-[30px] dark:border-[#2B3674AA] dark:bg-[rgba(21,29,56,0.6)] lg:hidden">
        <span className="font-geist text-lg font-bold text-[#0C1225] dark:text-white">{title}</span>

        <div className="flex items-center gap-3.5">
          <button
            type="button"
            onClick={() => setNotifOpen(true)}
            className="relative flex h-9 w-9 items-center justify-center rounded-full text-muted-foreground"
            aria-label="Notifications"
          >
            <Bell className="h-5 w-5" strokeWidth={1.5} />
            {unread > 0 ? (
              <span className="absolute -right-0.5 -top-0.5 flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-destructive px-0.5 font-inter text-[10px] font-bold leading-none text-white">
                {unread > 9 ? '9+' : unread}
              </span>
            ) : null}
          </button>
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <button
                type="button"
                className="flex h-8 w-8 items-center justify-center rounded-full bg-secondary outline-none ring-offset-background focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 dark:bg-[#2E2E2E]"
                aria-label="Account menu"
              >
                <span className="font-jetbrains-mono text-[11px] font-semibold text-foreground dark:text-white">
                  {initials}
                </span>
              </button>
            </DropdownMenuTrigger>
            <DropdownMenuContent className="w-56" align="end" sideOffset={8}>
              <DropdownMenuLabel className="font-normal">
                <div className="flex flex-col space-y-1">
                  <p className="text-sm font-medium">
                    {user?.firstName} {user?.lastName}
                  </p>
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

      {/* Pencil V2/M-Notifications — sheet under top bar, full width */}
      <Dialog open={notifOpen} onOpenChange={setNotifOpen}>
        <DialogContent
          className={cn(
            'flex max-h-[calc(100dvh-3.5rem)] flex-col gap-0 overflow-hidden p-0 sm:max-w-none',
            '!left-0 !right-0 !top-14 !w-full !translate-x-0 !translate-y-0',
            'rounded-none rounded-b-2xl border-x-0 border-b-0 border-t bg-card',
            'shadow-[0_8px_20px_rgba(0,0,0,0.15)] dark:shadow-[0_8px_20px_rgba(0,0,0,0.4)]',
            'data-[state=closed]:slide-out-to-top-2 data-[state=open]:slide-in-from-top-2',
            'data-[state=closed]:zoom-out-100 data-[state=open]:zoom-in-100'
          )}
        >
          <DialogTitle className="sr-only">Notifications</DialogTitle>
          <NotificationsPanel
            className="min-h-0"
            density="mobile"
            onBeforeNavigateAway={() => setNotifOpen(false)}
          />
        </DialogContent>
      </Dialog>
    </>
  );
}
