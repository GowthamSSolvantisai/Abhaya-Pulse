'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowRight, CircleCheck, Loader2 } from 'lucide-react';

import { Avatar, AvatarFallback } from '@/components/ui/avatar';
import { Separator } from '@/components/ui/separator';
import { api } from '@/lib/api';
import { formatRelativeTime } from '@/lib/format-relative-time';
import type { NotificationRow, NotificationsListResponse } from '@/lib/notification-types';
import { cn } from '@/lib/utils';

type NotifTab = 'all' | 'unread';

function initialsFromTitle(title: string) {
  const parts = title.trim().split(/\s+/).filter(Boolean);
  if (parts.length >= 2) return `${parts[0][0]}${parts[1][0]}`.toUpperCase().slice(0, 3);
  return title.slice(0, 2).toUpperCase() || '?';
}

function rowIcon(type: string) {
  if (type === 'TASK_COMPLETED') return 'check' as const;
  if (type.startsWith('TASK_')) return 'arrow' as const;
  return 'dot' as const;
}

export function NotificationsPanel({
  className,
  density = 'desktop',
  onBeforeNavigateAway,
}: {
  className?: string;
  density?: 'desktop' | 'mobile';
  /** e.g. close mobile sheet before navigating to full page */
  onBeforeNavigateAway?: () => void;
}) {
  const router = useRouter();
  const queryClient = useQueryClient();
  const [tab, setTab] = useState<NotifTab>('all');

  const listQuery = useQuery({
    queryKey: ['notifications', 'panel'],
    queryFn: () => api.get<NotificationsListResponse>('/notifications', { limit: 40, page: 1 }),
  });

  const unreadQuery = useQuery({
    queryKey: ['notifications-unread-count'],
    queryFn: () => api.get<{ count: number }>('/notifications/unread-count'),
    staleTime: 30_000,
    refetchInterval: 45_000,
  });

  const items = listQuery.data?.data ?? [];
  const unreadTotal = unreadQuery.data?.count ?? items.filter((i) => !i.isRead).length;

  const visible = useMemo(
    () => (tab === 'unread' ? items.filter((i) => !i.isRead) : items),
    [items, tab]
  );

  const markReadMutation = useMutation({
    mutationFn: (id: string) => api.put(`/notifications/${id}/read`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['notifications'] });
      queryClient.invalidateQueries({ queryKey: ['notifications-unread-count'] });
    },
  });

  const markAllMutation = useMutation({
    mutationFn: () => api.put('/notifications/read-all'),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['notifications'] });
      queryClient.invalidateQueries({ queryKey: ['notifications-unread-count'] });
    },
  });

  const activateRow = async (n: NotificationRow) => {
    if (!n.isRead) {
      try {
        await markReadMutation.mutateAsync(n.id);
      } catch {
        /* navigate anyway */
      }
    }
    if (n.link) router.push(n.link);
  };

  const headerPad = density === 'mobile' ? 'px-5 py-3.5' : 'px-5 py-4';
  const tabPad = 'px-3 py-2.5';
  const rowPad = density === 'mobile' ? 'px-5 py-3.5' : 'px-5 py-3.5';

  const loading = listQuery.isLoading;

  const emptyMsg =
    tab === 'unread'
      ? 'No unread notifications'
      : visible.length === 0 && items.length === 0
        ? 'No notifications yet'
        : 'Nothing to show';

  return (
    <div
      className={cn(
        'flex flex-col bg-card',
        density === 'mobile'
          ? 'max-h-full min-h-0 flex-1'
          : 'max-h-[min(520px,calc(100dvh-8rem))]',
        className
      )}
    >
      <div
        className={cn(
          'flex shrink-0 items-center justify-between border-b border-border',
          headerPad
        )}
      >
        <h2 className="font-inter text-base font-bold text-foreground">Notifications</h2>
        <button
          type="button"
          onClick={() => markAllMutation.mutate()}
          disabled={unreadTotal === 0 || markAllMutation.isPending}
          className="font-inter text-xs font-medium text-primary hover:underline disabled:pointer-events-none disabled:opacity-40"
        >
          {markAllMutation.isPending ? 'Saving…' : 'Mark all read'}
        </button>
      </div>

      <div className="flex shrink-0 border-b border-border px-5">
        <button
          type="button"
          onClick={() => setTab('all')}
          className={cn(
            tabPad,
            'font-inter text-[13px] font-semibold transition-colors',
            tab === 'all'
              ? 'border-b-2 border-primary text-foreground'
              : 'border-b-2 border-transparent font-medium text-muted-foreground hover:text-foreground'
          )}
        >
          All
        </button>
        <button
          type="button"
          onClick={() => setTab('unread')}
          className={cn(
            tabPad,
            'font-inter text-[13px] transition-colors',
            tab === 'unread'
              ? 'border-b-2 border-primary font-semibold text-foreground'
              : 'border-b-2 border-transparent font-medium text-muted-foreground hover:text-foreground'
          )}
        >
          Unread
          {unreadTotal > 0 ? (
            <span className="ml-1.5 rounded-full bg-primary/15 px-1.5 py-0.5 text-[11px] font-semibold text-primary">
              {unreadTotal}
            </span>
          ) : null}
        </button>
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto scrollbar-thin">
        {loading ? (
          <div className="flex justify-center py-12">
            <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" aria-hidden />
          </div>
        ) : visible.length === 0 ? (
          <p className="px-5 py-8 text-center font-inter text-sm text-muted-foreground">{emptyMsg}</p>
        ) : (
          visible.map((n, idx) => {
            const icon = rowIcon(n.type);
            const rel = formatRelativeTime(n.createdAt);
            return (
              <div key={n.id}>
                {idx > 0 ? <Separator /> : null}
                <button
                  type="button"
                  className={cn(
                    'flex w-full gap-2.5 text-left',
                    rowPad,
                    !n.isRead ? 'bg-transparent' : 'bg-accent'
                  )}
                  onClick={() => void activateRow(n)}
                >
                  {!n.isRead ? (
                    <span
                      className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-primary"
                      aria-hidden
                    />
                  ) : (
                    <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-transparent" aria-hidden />
                  )}
                  {icon === 'dot' ? (
                    <Avatar className="h-9 w-9 shrink-0 rounded-full">
                      <AvatarFallback className="rounded-full bg-muted font-inter text-[11px] font-semibold text-foreground">
                        {initialsFromTitle(n.title)}
                      </AvatarFallback>
                    </Avatar>
                  ) : icon === 'arrow' ? (
                    <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-info">
                      <ArrowRight className="h-4 w-4 text-info-foreground" aria-hidden />
                    </div>
                  ) : (
                    <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-success">
                      <CircleCheck className="h-4 w-4 text-success-foreground" aria-hidden />
                    </div>
                  )}
                  <div className="min-w-0 flex-1 space-y-0.5">
                    <p className="font-inter text-[13px] font-semibold leading-snug text-foreground">{n.title}</p>
                    <p className="font-inter text-xs leading-snug text-muted-foreground">{n.message}</p>
                    <p className="font-inter text-[11px] font-medium text-muted-foreground">{rel}</p>
                  </div>
                </button>
              </div>
            );
          })
        )}
      </div>

      <div className="shrink-0 border-t border-border px-5 py-3 text-center">
        <Link
          href="/dashboard/notifications"
          className="font-inter text-[13px] font-semibold text-primary hover:underline"
          onClick={() => onBeforeNavigateAway?.()}
        >
          View all notifications
        </Link>
      </div>
    </div>
  );
}
