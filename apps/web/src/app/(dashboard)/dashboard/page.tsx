'use client';

import Link from 'next/link';
import { useQuery } from '@tanstack/react-query';
import { motion } from 'framer-motion';
import {
  Building2,
  Users,
  ClipboardList,
  DollarSign,
} from 'lucide-react';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';
import { Skeleton } from '@/components/ui/skeleton';
import { api } from '@/lib/api';
import { useAuthStore } from '@/store/auth-store';
import { cn, formatRelativeTime } from '@/lib/utils';

/* ------------------------------------------------------------------ */
/*  Types                                                              */
/* ------------------------------------------------------------------ */

interface DashboardStats {
  totalCompanies: number;
  totalEmployees: number;
  activeTasks: number;
  completedTasks: number;
  taskCompletionRate: number;
  pendingReviews: number;
  pendingAppraisals: number;
  tasksByStatus: Record<string, number>;
}

interface ActivityLogRow {
  id: string;
  action: string;
  createdAt: string;
  user?: {
    firstName?: string | null;
    lastName?: string | null;
  } | null;
}

/* ------------------------------------------------------------------ */
/*  Static design data (from Pencil frames)                           */
/* ------------------------------------------------------------------ */

const STATS = [
  {
    key: 'subsidiaries',
    label: 'Total Subsidiaries',
    mobileLabel: 'Subsidiaries',
    icon: Building2,
    iconColor: '#F5A623',
    getValue: (s: DashboardStats | undefined) =>
      s ? s.totalCompanies.toLocaleString() : '24',
    change: '+3 this quarter',
  },
  {
    key: 'tasks',
    label: 'Active Tasks',
    mobileLabel: 'Active Tasks',
    icon: ClipboardList,
    iconColor: '#3B4CA8',
    getValue: (s: DashboardStats | undefined) =>
      s ? s.activeTasks.toLocaleString() : '156',
    change: '+12 this week',
  },
  {
    key: 'employees',
    label: 'Total Employees',
    mobileLabel: 'Employees',
    icon: Users,
    iconColor: '#5DAE3B',
    getValue: (s: DashboardStats | undefined) =>
      s ? s.totalEmployees.toLocaleString() : '1,247',
    change: '+89 this month',
  },
  {
    key: 'revenue',
    label: 'Revenue',
    mobileLabel: 'Revenue',
    icon: DollarSign,
    iconColor: '#F5A623',
    getValue: () => '$2.4M',
    change: '+8.2% year over year',
  },
] as const;

const BARS = [
  { month: 'Oct', h: 96, accent: true },
  { month: 'Nov', h: 128, accent: false },
  { month: 'Dec', h: 80, accent: false },
  { month: 'Jan', h: 144, accent: true },
  { month: 'Feb', h: 112, accent: false },
  { month: 'Mar', h: 160, accent: false },
];

/* ------------------------------------------------------------------ */
/*  Animations                                                         */
/* ------------------------------------------------------------------ */

const stagger = {
  hidden: { opacity: 0 },
  show: { opacity: 1, transition: { staggerChildren: 0.07 } },
};
const fade = {
  hidden: { opacity: 0, y: 14 },
  show: { opacity: 1, y: 0 },
};

/* ------------------------------------------------------------------ */
/*  Page                                                               */
/* ------------------------------------------------------------------ */

export default function DashboardPage() {
  const user = useAuthStore((s) => s.user);
  const isManager = user?.role === 'MANAGER';
  const visibleStats = STATS.filter((s) => !isManager || s.key !== 'subsidiaries');
  const mobileStatCards = STATS.filter(
    (s) => s.key !== 'revenue' && (!isManager || s.key !== 'subsidiaries'),
  );

  const { data: stats, isLoading } = useQuery({
    queryKey: ['dashboardStats'],
    queryFn: () => api.get<DashboardStats>('/analytics/dashboard'),
  });

  const { data: liveActivities, isPending: activityPending } = useQuery({
    queryKey: ['recentActivity'],
    queryFn: () => api.get<ActivityLogRow[]>('/analytics/activity?limit=4'),
  });

  const activities =
    liveActivities?.map((a) => ({
      id: a.id,
      initials: `${a.user?.firstName?.[0] ?? ''}${a.user?.lastName?.[0] ?? ''}`.trim() || '?',
      text: a.action,
      time: formatRelativeTime(a.createdAt),
    })) ?? [];

  /* ---- Loading skeleton ---- */
  if (isLoading) {
    const statSkeletonCount = isManager ? 3 : 4;
    return (
      <div className="flex flex-col gap-4 lg:gap-6 p-4 lg:p-8">
        <div
          className={cn(
            'grid grid-cols-1 gap-3 lg:gap-4',
            isManager ? 'lg:grid-cols-3' : 'lg:grid-cols-4',
          )}
        >
          {[...Array(statSkeletonCount)].map((_, i) => (
            <Skeleton key={i} className="h-24 lg:h-28 rounded-lg" />
          ))}
        </div>
        <div className="grid gap-5 lg:grid-cols-[1fr_360px]">
          <Skeleton className="h-64 rounded-lg" />
          <Skeleton className="h-64 rounded-lg" />
        </div>
      </div>
    );
  }

  return (
    <motion.div
      variants={stagger}
      initial="hidden"
      animate="show"
      className="flex flex-col gap-4 lg:gap-6"
    >
      {/* ============================================================ */}
      {/*  STAT CARDS                                                   */}
      {/*  Desktop: 4 equal columns (pen: gap 16, padding 20/24)        */}
      {/*  Mobile:  top card full-width, 3 below in a row               */}
      {/* ============================================================ */}

      {/* -- Desktop stats (hidden below lg) -- */}
      <motion.div
        variants={stagger}
        className={cn('hidden lg:grid gap-4', isManager ? 'lg:grid-cols-3' : 'lg:grid-cols-4')}
      >
        {visibleStats.map((s) => {
          const Icon = s.icon;
          return (
            <motion.div key={s.key} variants={fade}>
              <div className="rounded-lg border border-[#CBCCC9] dark:border-[#2E2E2E] bg-white dark:bg-[#1A1A1A] flex flex-col">
                <div className="flex items-center justify-between px-6 pt-5 pb-0">
                  <span className="font-inter text-sm text-[#666666] dark:text-[#B8B9B6]">
                    {s.label}
                  </span>
                  <Icon
                    className="h-6 w-6"
                    style={{ color: s.iconColor }}
                    strokeWidth={1}
                  />
                </div>
                <div className="flex flex-col gap-1 px-6 pb-5 pt-0">
                  <span className="font-inter text-[32px] font-bold leading-tight text-[#111111] dark:text-white">
                    {s.getValue(stats)}
                  </span>
                  <span className="font-inter text-xs text-[#4A9A2E] dark:text-[#5DAE3B]">
                    {s.change}
                  </span>
                </div>
              </div>
            </motion.div>
          );
        })}
      </motion.div>

      {/* -- Mobile stats (shown below lg) -- */}
      <motion.div
        variants={stagger}
        className="flex flex-col gap-2.5 lg:hidden"
      >
        {/* Revenue hero card */}
        <motion.div variants={fade}>
          <div className="rounded-lg border border-[#CBCCC9] dark:border-[#2E2E2E] bg-white dark:bg-[#1A1A1A] flex flex-col gap-1 px-4 py-3.5">
            <span className="font-inter text-[10px] text-[#666666] dark:text-[#B8B9B6]">
              Revenue
            </span>
            <span className="font-inter text-[28px] font-bold leading-tight text-[#111111] dark:text-white">
              $2.4M
            </span>
            <span className="font-inter text-[9px] text-[#4A9A2E] dark:text-[#5DAE3B]">
              +8.2% year over year
            </span>
          </div>
        </motion.div>

        {/* Small stat cards (subsidiaries hidden for managers) */}
        <motion.div
          variants={fade}
          className={cn(
            'grid gap-2.5',
            mobileStatCards.length === 2 ? 'grid-cols-2' : 'grid-cols-3',
          )}
        >
          {mobileStatCards.map((s) => (
            <div
              key={s.key}
              className="rounded-lg border border-[#CBCCC9] dark:border-[#2E2E2E] bg-white dark:bg-[#1A1A1A] flex flex-col gap-1 p-3"
            >
              <span className="font-inter text-[10px] text-[#666666] dark:text-[#B8B9B6]">
                {s.mobileLabel}
              </span>
              <span className="font-inter text-[22px] font-bold leading-tight text-[#111111] dark:text-white">
                {s.getValue(stats)}
              </span>
              <span className="font-inter text-[9px] text-[#4A9A2E] dark:text-[#5DAE3B]">
                {s.change}
              </span>
            </div>
          ))}
        </motion.div>
      </motion.div>

      {/* ============================================================ */}
      {/*  CHARTS ROW                                                   */}
      {/*  Desktop: Revenue chart (flex) + Activity (360px)             */}
      {/*  Mobile:  stacked vertically                                  */}
      {/* ============================================================ */}

      <div className="grid gap-4 lg:gap-5 lg:grid-cols-[1fr_360px]">
        {/* ── Revenue by Subsidiary ── */}
        <motion.div variants={fade}>
          <div className="rounded-lg border border-[#CBCCC9] dark:border-[#2E2E2E] bg-white dark:bg-[#1A1A1A] p-5 lg:p-6 flex flex-col gap-4 lg:gap-5 h-full">
            <div className="flex items-center justify-between">
              <span className="font-inter text-sm lg:text-base font-semibold text-[#111111] dark:text-white">
                Revenue by Subsidiary
              </span>
              <span className="font-inter text-[11px] lg:text-xs text-[#666666] dark:text-[#B8B9B6]">
                Last 6 Months
              </span>
            </div>

            <div className="flex items-end gap-2 lg:gap-3 min-h-[180px] flex-1">
              {BARS.map((bar) => (
                <div
                  key={bar.month}
                  className="flex-1 flex flex-col items-center justify-end gap-1.5 h-full"
                >
                  <div
                    className="w-full rounded-t-[3px] transition-all"
                    style={{
                      height: bar.h,
                      backgroundColor: bar.accent
                        ? '#FF8400'
                        : 'var(--chart-muted)',
                    }}
                  />
                  <span className="font-inter text-[9px] text-[#666666] dark:text-[#B8B9B6]">
                    {bar.month}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </motion.div>

        {/* ── Recent Activity ── */}
        <motion.div variants={fade}>
          <div className="rounded-lg border border-[#CBCCC9] dark:border-[#2E2E2E] bg-white dark:bg-[#1A1A1A] p-5 lg:p-6 flex flex-col gap-4 h-full">
            {/* Header — desktop: just title; mobile: title + "View All" */}
            <div className="flex items-center justify-between">
              <span className="font-inter text-base font-semibold text-[#111111] dark:text-white">
                Recent Activity
              </span>
              <Link
                href="/dashboard/activity"
                className="font-inter text-xs font-medium text-[#E8941A] dark:text-[#F5A623] hover:underline"
              >
                View All
              </Link>
            </div>

            {/* Activity list */}
            <div className="flex flex-col gap-2.5 rounded-lg p-3">
              {activityPending ? (
                [...Array(4)].map((_, i) => (
                  <div
                    key={`sk-${i}`}
                    className="flex items-center gap-3 rounded-lg border border-[#CBCCC9] dark:border-[#2E2E2E] bg-white dark:bg-[#1A1A1A] p-3 lg:p-3.5"
                  >
                    <Skeleton className="h-8 w-8 lg:h-9 lg:w-9 shrink-0 rounded-full" />
                    <div className="flex min-w-0 flex-1 flex-col gap-1.5">
                      <Skeleton className="h-3.5 w-[85%] max-w-full" />
                      <Skeleton className="h-3 w-16" />
                    </div>
                  </div>
                ))
              ) : activities.length === 0 ? (
                <p className="font-inter px-1 py-4 text-center text-sm text-[#666666] dark:text-[#B8B9B6]">
                  No recent activity yet.
                </p>
              ) : (
                activities.map((act) => (
                  <div
                    key={act.id}
                    className="flex items-center gap-3 rounded-lg border border-[#CBCCC9] dark:border-[#2E2E2E] bg-white dark:bg-[#1A1A1A] p-3 lg:p-3.5"
                  >
                    <Avatar className="h-8 w-8 lg:h-9 lg:w-9 shrink-0">
                      <AvatarFallback className="text-[10px] lg:text-xs font-medium">
                        {act.initials}
                      </AvatarFallback>
                    </Avatar>
                    <div className="flex flex-col gap-0.5 min-w-0">
                      <span className="font-inter text-xs lg:text-[13px] text-[#111111] dark:text-white truncate">
                        {act.text}
                      </span>
                      <span className="font-inter text-[10px] lg:text-[11px] text-[#666666] dark:text-[#B8B9B6]">
                        {act.time}
                      </span>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </motion.div>
      </div>
    </motion.div>
  );
}
