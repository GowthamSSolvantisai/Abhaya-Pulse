'use client';

import { useQuery } from '@tanstack/react-query';
import { ArrowLeft } from 'lucide-react';
import Link from 'next/link';

import { Avatar, AvatarFallback } from '@/components/ui/avatar';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { api } from '@/lib/api';
import { formatRelativeTime } from '@/lib/utils';

interface ActivityLogRow {
  id: string;
  action: string;
  createdAt: string;
  user?: {
    firstName?: string | null;
    lastName?: string | null;
  } | null;
}

export default function ActivityPage() {
  const { data: rows, isPending } = useQuery({
    queryKey: ['recentActivity', 'full'],
    queryFn: () => api.get<ActivityLogRow[]>('/analytics/activity?limit=50'),
  });

  const items =
    rows?.map((a) => ({
      id: a.id,
      initials:
        `${a.user?.firstName?.[0] ?? ''}${a.user?.lastName?.[0] ?? ''}`.trim() || '?',
      text: a.action,
      time: formatRelativeTime(a.createdAt),
    })) ?? [];

  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-6 p-4 pb-24 lg:px-8 lg:py-6 lg:pb-10">
      <div className="flex flex-wrap items-center gap-4">
        <Button variant="ghost" size="icon" className="shrink-0" asChild>
          <Link href="/dashboard" aria-label="Back to dashboard">
            <ArrowLeft className="h-5 w-5" />
          </Link>
        </Button>
        <div>
          <h1 className="font-inter text-xl font-semibold text-foreground">Activity</h1>
          <p className="font-inter text-sm text-muted-foreground">
            Recent actions across your organization.
          </p>
        </div>
      </div>

      <div className="flex flex-col gap-2.5">
        {isPending ? (
          [...Array(8)].map((_, i) => (
            <div
              key={`sk-${i}`}
              className="flex items-center gap-3 rounded-lg border border-border bg-card p-3 lg:p-3.5"
            >
              <Skeleton className="h-9 w-9 shrink-0 rounded-full" />
              <div className="flex min-w-0 flex-1 flex-col gap-1.5">
                <Skeleton className="h-3.5 w-[88%] max-w-full" />
                <Skeleton className="h-3 w-20" />
              </div>
            </div>
          ))
        ) : items.length === 0 ? (
          <p className="font-inter rounded-lg border border-border bg-card px-4 py-10 text-center text-sm text-muted-foreground">
            No activity recorded yet.
          </p>
        ) : (
          items.map((act) => (
            <div
              key={act.id}
              className="flex items-center gap-3 rounded-lg border border-border bg-card p-3 lg:p-3.5"
            >
              <Avatar className="h-9 w-9 shrink-0">
                <AvatarFallback className="text-xs font-medium">{act.initials}</AvatarFallback>
              </Avatar>
              <div className="flex min-w-0 flex-col gap-0.5">
                <span className="font-inter text-sm text-foreground">{act.text}</span>
                <span className="font-inter text-xs text-muted-foreground">{act.time}</span>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
