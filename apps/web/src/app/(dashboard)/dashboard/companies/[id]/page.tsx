'use client';

import { useState, useLayoutEffect } from 'react';
import { createPortal } from 'react-dom';
import { useParams, useRouter } from 'next/navigation';
import Link from 'next/link';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { motion } from 'framer-motion';
import {
  ArrowLeft,
  Building2,
  Globe,
  Landmark,
  Loader2,
  Megaphone,
  Monitor,
  Pencil,
  ShieldCheck,
  Trash2,
  TrendingUp,
} from 'lucide-react';
import { toast } from 'sonner';

import { Button } from '@/components/ui/button';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { api } from '@/lib/api';
import { cn } from '@/lib/utils';
import { useAuthStore } from '@/store/auth-store';

const CARD_ICONS = [Globe, Landmark, TrendingUp, Monitor, Megaphone, ShieldCheck] as const;

const INDUSTRY_BY_CODE_PREFIX: Record<string, string> = {
  TECH: 'Technology',
  FIN: 'Finance',
  HEALTH: 'Healthcare',
  EDU: 'Education',
  RETAIL: 'Retail',
  MFG: 'Manufacturing',
  OTHER: 'Other',
};

interface CompanyDetail {
  id: string;
  name: string;
  code: string;
  status: 'ACTIVE' | 'INACTIVE' | 'SUSPENDED';
  address: string | null;
  description: string | null;
  website: string | null;
  _count: {
    users: number;
    teams: number;
    tasks: number;
  };
}

function formatRevenue(employeeCount: number): string {
  const base = employeeCount * 25000;
  if (base >= 1_000_000) {
    return `$${(base / 1_000_000).toFixed(1)}M`;
  }
  if (base >= 1_000) {
    return `$${(base / 1_000).toFixed(0)}K`;
  }
  return `$${base}`;
}

function industryLabel(code: string): string {
  const prefix = code.split(/[-_]/)[0]?.toUpperCase() ?? '';
  return INDUSTRY_BY_CODE_PREFIX[prefix] ?? 'Technology';
}

function slugHost(name: string): string {
  return name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '')
    .slice(0, 24) || 'company';
}

function mockPhone(id: string): string {
  let n = 0;
  for (let i = 0; i < id.length; i++) n += id.charCodeAt(i);
  const part = String(10000 + (n % 90000)).padStart(5, '0');
  return `+91 22 ${part.slice(0, 4)} ${part.slice(4)}`;
}

function StatusBadge({ status }: { status: CompanyDetail['status'] }) {
  const config = {
    ACTIVE: {
      label: 'Active',
      bg: 'bg-success',
      text: 'text-success-foreground',
    },
    INACTIVE: {
      label: 'Inactive',
      bg: 'bg-secondary',
      text: 'text-secondary-foreground',
    },
    SUSPENDED: {
      label: 'Suspended',
      bg: 'bg-warning',
      text: 'text-warning-foreground',
    },
  } as const;
  const c = config[status];
  return (
    <span
      className={cn(
        'inline-flex items-center justify-center rounded-full px-2 py-0.5 font-jetbrains-mono text-[11px] font-normal leading-none lg:p-2 lg:text-sm',
        c.bg,
        c.text
      )}
    >
      {c.label}
    </span>
  );
}

function InfoField({
  label,
  value,
  valueClassName,
}: {
  label: string;
  value: string;
  valueClassName?: string;
}) {
  return (
    <div className="flex flex-col gap-1 lg:gap-1">
      <span className="font-inter text-[11px] font-normal text-muted-foreground lg:text-xs">
        {label}
      </span>
      <span
        className={cn(
          'font-inter text-[13px] font-medium text-foreground lg:text-sm',
          valueClassName
        )}
      >
        {value}
      </span>
    </div>
  );
}

export default function CompanyDetailPage() {
  const params = useParams();
  const router = useRouter();
  const queryClient = useQueryClient();
  const user = useAuthStore((s) => s.user);
  const companyId = params.id as string;

  const [deleteOpen, setDeleteOpen] = useState(false);
  const [mobilePageHeaderEl, setMobilePageHeaderEl] = useState<HTMLElement | null>(null);

  const canManage = user?.role === 'SUPER_ADMIN' || user?.role === 'ADMIN';

  useLayoutEffect(() => {
    setMobilePageHeaderEl(document.getElementById('dashboard-mobile-page-header'));
  }, []);

  const { data: company, isLoading, isError } = useQuery({
    queryKey: ['company', companyId],
    queryFn: () => api.get<CompanyDetail>(`/companies/${companyId}`),
    enabled: !!companyId,
  });

  const deleteMutation = useMutation({
    mutationFn: () => api.delete(`/companies/${companyId}`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['companies'] });
      toast.success('Company deleted successfully');
      router.replace('/dashboard/companies');
    },
    onError: (e: Error) => toast.error(e.message || 'Failed to delete company'),
  });

  const colorIndex =
    companyId.split('').reduce((acc, ch) => acc + ch.charCodeAt(0), 0) %
    CARD_ICONS.length;
  const IconComponent = CARD_ICONS[colorIndex];
  const employees = company?._count.users ?? 0;
  const revenue = formatRevenue(employees);
  const industry = company ? industryLabel(company.code) : '';
  const locationLine = company?.address?.trim() || '—';
  const email = company
    ? `contact@${slugHost(company.name)}.com`
    : '';
  const phone = company ? mockPhone(company.id) : '';
  const websiteDisplay =
    company?.website?.replace(/^https?:\/\//i, '') ||
    (company ? `www.${slugHost(company.name)}.com` : '');

  if (isLoading) {
    return (
      <div className="flex flex-1 items-center justify-center py-24">
        <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
      </div>
    );
  }

  if (isError || !company) {
    return (
      <div className="flex flex-col items-center justify-center gap-4 py-24">
        <Building2 className="h-12 w-12 text-muted-foreground" />
        <p className="font-inter text-sm text-muted-foreground">Company not found</p>
        <Button variant="outline" asChild>
          <Link href="/dashboard/companies">Back to Companies</Link>
        </Button>
      </div>
    );
  }

  const addressBlock = company.address?.trim() || '—';

  const mobilePageHeader =
    mobilePageHeaderEl &&
    createPortal(
      <header className="sticky top-0 z-30 flex min-h-16 items-center justify-between border-b border-[#2B367422] bg-[rgba(255,255,255,0.6)] px-5 py-3.5 backdrop-blur-[30px] dark:border-[#2B3674AA] dark:bg-[rgba(21,29,56,0.6)] lg:hidden">
        <div className="flex min-h-9 min-w-0 flex-1 items-center gap-3">
          <button
            type="button"
            onClick={() => router.push('/dashboard/companies')}
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-foreground"
            aria-label="Back to companies"
          >
            <ArrowLeft className="h-5 w-5" strokeWidth={1.5} />
          </button>
          <span className="min-w-0 truncate font-geist text-lg font-bold leading-tight text-[#0C1225] dark:text-white">
            Company Detail
          </span>
        </div>
        {canManage && (
          <div className="flex shrink-0 items-center gap-3.5">
            <button
              type="button"
              onClick={() => router.push(`/dashboard/companies?edit=${company.id}`)}
              className="flex h-9 w-9 items-center justify-center rounded-full text-muted-foreground hover:bg-black/[0.04] hover:text-foreground dark:hover:bg-white/[0.06]"
              aria-label="Edit company"
            >
              <Pencil className="h-5 w-5" strokeWidth={1.5} />
            </button>
            <button
              type="button"
              onClick={() => setDeleteOpen(true)}
              className="flex h-9 w-9 items-center justify-center rounded-full text-destructive hover:bg-destructive/10"
              aria-label="Delete company"
            >
              <Trash2 className="h-5 w-5" strokeWidth={1.5} />
            </button>
          </div>
        )}
      </header>,
      mobilePageHeaderEl,
    );

  return (
    <>
      {mobilePageHeader}
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        className="flex flex-col gap-5 pb-24 lg:gap-6 lg:p-8 lg:pb-8"
      >
      {/* Desktop — breadcrumb (Inter 13) */}
      <nav className="hidden items-center gap-2 lg:flex" aria-label="Breadcrumb">
        <Link
          href="/dashboard/companies"
          className="font-inter text-[13px] font-normal text-muted-foreground hover:text-foreground"
        >
          Companies
        </Link>
        <span className="font-inter text-[13px] text-muted-foreground">/</span>
        <span className="font-inter text-[13px] font-medium text-foreground">{company.name}</span>
      </nav>

      {/* Desktop — company header row */}
      <div className="hidden items-center justify-between gap-4 lg:flex">
        <div className="flex items-center gap-4">
          <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-xl bg-primary">
            <IconComponent className="h-7 w-7 text-primary-foreground" />
          </div>
          <div className="flex min-w-0 flex-col gap-1">
            <h1 className="font-inter text-2xl font-bold leading-tight text-foreground">
              {company.name}
            </h1>
            <div className="flex flex-wrap items-center gap-3">
              <span className="font-inter text-sm text-muted-foreground">{locationLine}</span>
              <span className="font-inter text-sm text-muted-foreground">·</span>
              <span className="font-inter text-sm text-muted-foreground">{industry}</span>
              <StatusBadge status={company.status} />
            </div>
          </div>
        </div>
        {canManage && (
          <div className="flex shrink-0 items-center gap-3">
            <Button variant="outline" size="lg" asChild>
              <Link href={`/dashboard/companies?edit=${company.id}`}>Edit</Link>
            </Button>
            <Button variant="destructive" size="lg" onClick={() => setDeleteOpen(true)}>
              Delete
            </Button>
          </div>
        )}
      </div>

      {/* Mobile — header card (Pencil: rounded-12, card, icon 48 + name + badge) */}
      <div className="flex flex-col gap-3 rounded-xl border border-border bg-card p-5 lg:hidden">
        <div className="flex items-center gap-3.5">
          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-[10px] bg-primary">
            <IconComponent className="h-6 w-6 text-primary-foreground" />
          </div>
          <div className="flex min-w-0 flex-1 flex-col gap-0.5">
            <h1 className="font-inter text-lg font-bold leading-tight text-foreground">
              {company.name}
            </h1>
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-inter text-xs text-muted-foreground">{locationLine}</span>
              <span className="font-inter text-xs text-muted-foreground">·</span>
              <span className="font-inter text-xs text-muted-foreground">{industry}</span>
            </div>
          </div>
          <StatusBadge status={company.status} />
        </div>
      </div>

      {/* Stats row — desktop: Inter 12 label + 28 value, p-5; mobile: two cards gap-2.5 */}
      <div className="grid grid-cols-2 gap-2.5 lg:gap-4">
        <div className="flex flex-col gap-0.5 rounded-lg border border-border bg-card px-3.5 py-3.5 lg:gap-1 lg:p-5">
          <span className="font-inter text-[10px] font-normal text-muted-foreground lg:text-xs">
            Employees
          </span>
          <span className="font-inter text-[22px] font-bold leading-tight text-foreground lg:text-[28px]">
            {employees}
          </span>
        </div>
        <div className="flex flex-col gap-0.5 rounded-lg border border-border bg-card px-3.5 py-3.5 lg:gap-1 lg:p-5">
          <span className="font-inter text-[10px] font-normal text-muted-foreground lg:text-xs">
            Revenue
          </span>
          <span className="font-inter text-[22px] font-bold leading-tight text-foreground lg:text-[28px]">
            {revenue}
          </span>
        </div>
      </div>

      {/* Company Information card */}
      <div className="flex flex-col gap-3.5 rounded-xl border border-border bg-card p-5 lg:gap-5 lg:rounded-lg lg:p-6">
        <h2 className="font-inter text-[15px] font-semibold text-foreground lg:text-base">
          Company Information
        </h2>
        <div className="flex flex-col gap-3 lg:gap-4">
          <div className="lg:max-w-md">
            <InfoField label="Industry" value={industry} />
          </div>
          <div className="grid gap-3 lg:grid-cols-2 lg:gap-4">
            <InfoField
              label="Email"
              value={email}
              valueClassName="text-[#E8941A] dark:text-[#F5A623]"
            />
            <InfoField label="Phone" value={phone} />
          </div>
          <div className="grid gap-3 lg:grid-cols-2 lg:gap-4">
            <InfoField
              label="Website"
              value={websiteDisplay}
              valueClassName="text-[#E8941A] dark:text-[#F5A623]"
            />
            <InfoField label="Address" value={addressBlock} />
          </div>
          {company.description ? (
            <div className="flex flex-col gap-1 border-t border-border pt-3 lg:pt-4">
              <span className="font-inter text-[11px] font-normal text-muted-foreground lg:text-xs">
                Description
              </span>
              <p className="font-inter text-[13px] font-medium leading-relaxed text-foreground lg:text-sm">
                {company.description}
              </p>
            </div>
          ) : null}
        </div>
      </div>

      <AlertDialog open={deleteOpen} onOpenChange={setDeleteOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete Company</AlertDialogTitle>
            <AlertDialogDescription>
              Are you sure you want to delete <strong>{company.name}</strong>? This action cannot
              be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
              onClick={() => deleteMutation.mutate()}
            >
              {deleteMutation.isPending ? (
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              ) : (
                <Trash2 className="mr-2 h-4 w-4" />
              )}
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
      </motion.div>
    </>
  );
}
