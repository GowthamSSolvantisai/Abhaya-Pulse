'use client';

import { useRouter } from 'next/navigation';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowRight, CircleCheck, Loader2 } from 'lucide-react';

import { Avatar, AvatarFallback } from '@/components/ui/avatar';
import { Button } from '@/components/ui/button';
import { Separator } from '@/components/ui/separator';
import { api } from '@/lib/api';
import { formatRelativeTime } from '@/lib/format-relative-time';
import { cn } from '@/lib/utils';

import type { NotificationRow, NotificationsListResponse } from '@/lib/notification-types';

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

export default function NotificationsPage() {
  const router = useRouter();
  const queryClient = useQueryClient();

  const { data, isLoading } = useQuery({
    queryKey: ['notifications', 'full-page'],
    queryFn: () => api.get<NotificationsListResponse>('/notifications', { limit: 100, page: 1 }),
  });

  const items = data?.data ?? [];
  const unreadOnPage = items.filter((n) => !n.isRead).length;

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

  const handleRowActivate = async (n: NotificationRow) => {
    if (!n.isRead) {
      try {
        await markReadMutation.mutateAsync(n.id);
      } catch {
        /* still navigate */
      }
    }
    if (n.link) {
      router.push(n.link);
    }
  };

  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-6 p-4 pb-24 lg:px-8 lg:py-6 lg:pb-10">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="font-inter text-xl font-semibold text-foreground">Notifications</h1>
          <p className="font-inter text-sm text-muted-foreground">
            {items.length === 0
              ? 'No notifications yet.'
              : `${unreadOnPage} unread on this page · ${items.length} loaded`}
          </p>
        </div>
        <Button
          type="button"
          variant="outline"
          size="sm"
          disabled={unreadOnPage === 0 || markAllMutation.isPending}
          onClick={() => markAllMutation.mutate()}
        >
          {markAllMutation.isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
          Mark all read
        </Button>
      </div>

      <div className="overflow-hidden rounded-xl border border-border bg-card">
        {isLoading ? (
          <div className="flex justify-center py-16">
            <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" aria-hidden />
          </div>
        ) : items.length === 0 ? (
          <p className="py-16 text-center font-inter text-sm text-muted-foreground">
            You&apos;re all caught up. Activity on tasks and appraisals will appear here.
          </p>
        ) : (
          items.map((n, idx) => {
            const icon = rowIcon(n.type);
            const rel = formatRelativeTime(n.createdAt);
            return (
              <div key={n.id}>
                {idx > 0 ? <Separator /> : null}
                <button
                  type="button"
                  className={cn(
                    'flex w-full gap-3 px-5 py-4 text-left transition-colors hover:bg-muted/60',
                    !n.isRead ? 'bg-transparent' : 'bg-accent/40'
                  )}
                  onClick={() => void handleRowActivate(n)}
                >
                  {!n.isRead ? (
                    <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-primary" aria-hidden />
                  ) : (
                    <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-transparent" aria-hidden />
                  )}
                  {icon === 'dot' ? (
                    <Avatar className="h-9 w-9 shrink-0 rounded-full">
                      <AvatarFallback className="rounded-full bg-muted font-inter text-[11px] font-semibold">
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
    </div>
  );
}
