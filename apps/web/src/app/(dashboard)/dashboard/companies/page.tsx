'use client';

import { Suspense, useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { motion } from 'framer-motion';
import {
  Plus,
  Building2,
  Loader2,
  Trash2,
  Globe,
  Landmark,
  TrendingUp,
  Monitor,
  Megaphone,
  ShieldCheck,
  X,
  ArrowLeft,
} from 'lucide-react';
import { toast } from 'sonner';

import { Button } from '@/components/ui/button';
import { InputGroup } from '@/components/ui/input';
import { Skeleton } from '@/components/ui/skeleton';
import { TextareaGroup } from '@/components/ui/textarea';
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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { api } from '@/lib/api';
import { cn } from '@/lib/utils';

interface Company {
  id: string;
  name: string;
  code: string;
  status: 'ACTIVE' | 'INACTIVE' | 'SUSPENDED';
  address: string | null;
  description?: string | null;
  website?: string | null;
  _count: {
    users: number;
    teams: number;
    tasks: number;
  };
}

interface CompaniesResponse {
  data: Company[];
  meta: {
    total: number;
    page: number;
    limit: number;
  };
}

interface CompanyFormData {
  name: string;
  code: string;
  address: string;
  status?: string;
  website?: string;
  description?: string;
}

/** PUT /companies/:id accepts UpdateCompanyDto — `code` is not updatable (create-only). */
type CompanyUpdatePayload = Omit<CompanyFormData, 'code'>;

const CARD_SPECS = [
  { bg: 'bg-primary', icon: Globe },
  { bg: 'bg-success', icon: Landmark },
  { bg: 'bg-warning', icon: TrendingUp },
  { bg: 'bg-primary', icon: Monitor },
  { bg: 'bg-destructive', icon: Megaphone },
  { bg: 'bg-success', icon: ShieldCheck },
];

const MOBILE_CARD_SPECS = [
  { bg: 'bg-[#2B3674] dark:bg-[#3B4CA8]', icon: Globe },
  { bg: 'bg-success', icon: Landmark },
  { bg: 'bg-warning', icon: TrendingUp },
  { bg: 'bg-primary', icon: Monitor },
  { bg: 'bg-destructive', icon: Megaphone },
  { bg: 'bg-success', icon: ShieldCheck },
];

function getCardSpec(index: number) {
  return CARD_SPECS[index % CARD_SPECS.length];
}

function getMobileCardSpec(index: number) {
  return MOBILE_CARD_SPECS[index % MOBILE_CARD_SPECS.length];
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

function StatusBadge({ status }: { status: Company['status'] }) {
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
        'inline-flex items-center justify-center rounded-full p-2 font-jetbrains-mono text-sm font-normal leading-none',
        c.bg,
        c.text
      )}
    >
      {c.label}
    </span>
  );
}

function CompaniesPageContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [editingCompany, setEditingCompany] = useState<Company | null>(null);
  const [deletingCompany, setDeletingCompany] = useState<Company | null>(null);
  const [formData, setFormData] = useState<CompanyFormData>({
    name: '',
    code: '',
    address: '',
  });

  const queryClient = useQueryClient();

  const { data, isLoading } = useQuery({
    queryKey: ['companies'],
    queryFn: () => api.get<CompaniesResponse>('/companies', { limit: 50 }),
  });

  const editParam = searchParams.get('edit');

  const createMutation = useMutation({
    mutationFn: (data: CompanyFormData) => api.post('/companies', data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['companies'] });
      toast.success('Company created successfully');
      handleCloseDialog();
    },
    onError: (error: Error) => {
      toast.error(error.message || 'Failed to create company');
    },
  });

  const updateMutation = useMutation({
    mutationFn: ({ id, data }: { id: string; data: CompanyUpdatePayload }) =>
      api.put(`/companies/${id}`, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['companies'] });
      toast.success('Company updated successfully');
      handleCloseDialog();
    },
    onError: (error: Error) => {
      toast.error(error.message || 'Failed to update company');
    },
  });

  const toggleStatusMutation = useMutation({
    mutationFn: (id: string) => api.put(`/companies/${id}/toggle-status`, {}),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['companies'] });
      toast.success('Company status updated');
    },
    onError: (error: Error) => {
      toast.error(error.message || 'Failed to update status');
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => api.delete(`/companies/${id}`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['companies'] });
      toast.success('Company deleted successfully');
      setDeletingCompany(null);
    },
    onError: (error: Error) => {
      toast.error(error.message || 'Failed to delete company');
    },
  });

  const handleOpenCreate = () => {
    setEditingCompany(null);
    setFormData({ name: '', code: '', address: '', website: '', description: '' });
    setIsDialogOpen(true);
  };

  const handleOpenEdit = useCallback((company: Company) => {
    setEditingCompany(company);
    setFormData({
      name: company.name,
      code: company.code,
      address: company.address || '',
      status: company.status,
      website: company.website || '',
      description: company.description || '',
    });
    setIsDialogOpen(true);
  }, []);

  useEffect(() => {
    if (!editParam || isLoading || !data?.data?.length) return;
    const c = data.data.find((x) => x.id === editParam);
    if (!c) {
      router.replace('/dashboard/companies', { scroll: false });
      return;
    }
    handleOpenEdit(c);
    router.replace('/dashboard/companies', { scroll: false });
  }, [editParam, isLoading, data?.data, router, handleOpenEdit]);

  const handleCloseDialog = () => {
    setIsDialogOpen(false);
    setEditingCompany(null);
    setFormData({ name: '', code: '', address: '', website: '', description: '' });
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (editingCompany) {
      const { code: _omitCode, ...updatePayload } = formData;
      updateMutation.mutate({ id: editingCompany.id, data: updatePayload });
    } else {
      createMutation.mutate(formData);
    }
  };

  const isSubmitting = createMutation.isPending || updateMutation.isPending;
  const companies = data?.data ?? [];
  const totalCount = companies.length;

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      className="flex flex-col gap-6 lg:p-8"
    >
      {/* ── Desktop Toolbar ── */}
      <div className="hidden lg:flex items-center">
        <div className="flex-1" />
        <Button onClick={handleOpenCreate} size="lg">
          <Plus className="mr-1.5 h-5 w-5" />
          Add Company
        </Button>
      </div>

      {/* ── Mobile Toolbar ── */}
      <div className="flex lg:hidden items-center gap-2">
        <span className="font-inter text-xs font-normal text-muted-foreground">
          {totalCount} {totalCount === 1 ? 'subsidiary' : 'subsidiaries'}
        </span>
        <div className="flex-1" />
        <Button onClick={handleOpenCreate} className="h-9 px-4 text-sm">
          + New
        </Button>
      </div>

      {/* ── Loading ── */}
      {isLoading ? (
        <>
          <div className="hidden lg:grid grid-cols-3 gap-4">
            {[...Array(6)].map((_, i) => (
              <Skeleton key={i} className="h-[200px] rounded-lg" />
            ))}
          </div>
          <div className="flex lg:hidden flex-col gap-3.5">
            {[...Array(4)].map((_, i) => (
              <Skeleton key={i} className="h-[130px] rounded-lg" />
            ))}
          </div>
        </>
      ) : companies.length > 0 ? (
        <>
          {/* ── Desktop Grid ── */}
          <div className="hidden lg:grid grid-cols-3 gap-4">
            {companies.map((company, index) => (
              <motion.div
                key={company.id}
                initial={{ opacity: 0, y: 16 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: index * 0.04 }}
              >
                <DesktopCompanyCard company={company} colorIndex={index} />
              </motion.div>
            ))}
          </div>

          {/* ── Mobile List ── */}
          <div className="flex lg:hidden flex-col gap-3.5">
            {companies.map((company, index) => (
              <motion.div
                key={company.id}
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: index * 0.04 }}
              >
                <MobileCompanyCard company={company} colorIndex={index} />
              </motion.div>
            ))}
          </div>
        </>
      ) : (
        <div className="flex flex-col items-center justify-center py-20 gap-4">
          <Building2 className="h-12 w-12 text-muted-foreground" />
          <h3 className="font-inter text-lg font-semibold text-foreground">
            No companies found
          </h3>
          <p className="font-inter text-sm text-muted-foreground text-center">
            Get started by adding your first company
          </p>
          <Button onClick={handleOpenCreate}>
            <Plus className="mr-2 h-4 w-4" />
            Add Company
          </Button>
        </div>
      )}

      {/* ── Desktop Side Panel (420px, right-aligned) ── */}
      {isDialogOpen && (
        <div
          className="fixed inset-0 z-30 hidden lg:block bg-black/20"
          onClick={handleCloseDialog}
        />
      )}
      <div
        className={cn(
          'fixed inset-y-0 right-0 z-40 hidden lg:flex w-[420px] flex-col bg-card border-l border-border',
          'transition-transform duration-300 ease-in-out',
          isDialogOpen ? 'translate-x-0' : 'translate-x-full'
        )}
      >
        <form onSubmit={handleSubmit} className="flex flex-col h-full px-7 py-6 gap-6">
          {/* Header — Geist 18/600 foreground + X icon */}
          <div className="flex items-center justify-between">
            <span className="font-geist text-lg font-semibold text-foreground">
              {editingCompany ? 'Edit Company' : 'Add New Company'}
            </span>
            <button type="button" onClick={handleCloseDialog}>
              <X className="h-5 w-5 text-muted-foreground hover:text-foreground transition-colors" />
            </button>
          </div>

          {/* Fields — gap-4 (16px), Geist labels/inputs */}
          <div className="flex flex-col gap-4 flex-1 overflow-y-auto">
            <InputGroup
              label="Company Name"
              id="name"
              value={formData.name}
              onChange={(e) => setFormData({ ...formData, name: e.target.value })}
              placeholder="Enter company name"
              required
            />
            <InputGroup
              label="Location"
              id="address"
              value={formData.address}
              onChange={(e) => setFormData({ ...formData, address: e.target.value })}
              placeholder="City, Country"
            />
            <div className="flex flex-col gap-1.5">
              <label className="font-geist text-sm font-medium text-foreground">
                Industry
              </label>
              <Select
                value={formData.code}
                onValueChange={(value) => setFormData({ ...formData, code: value })}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Select industry..." />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="TECH">Technology</SelectItem>
                  <SelectItem value="FIN">Finance</SelectItem>
                  <SelectItem value="HEALTH">Healthcare</SelectItem>
                  <SelectItem value="EDU">Education</SelectItem>
                  <SelectItem value="RETAIL">Retail</SelectItem>
                  <SelectItem value="MFG">Manufacturing</SelectItem>
                  <SelectItem value="OTHER">Other</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <InputGroup
              label="Contact Email"
              id="email"
              type="email"
              value=""
              onChange={() => {}}
              placeholder="contact@company.com"
            />
            <InputGroup
              label="Contact Phone"
              id="phone"
              type="tel"
              value=""
              onChange={() => {}}
              placeholder="+91 00000 00000"
            />
            <InputGroup
              label="Website"
              id="website"
              value={formData.website || ''}
              onChange={(e) => setFormData({ ...formData, website: e.target.value })}
              placeholder="https://company.com"
            />
            <TextareaGroup
              label="Description"
              id="description"
              value={formData.description || ''}
              onChange={(e) => setFormData({ ...formData, description: e.target.value })}
              placeholder="Brief description of the company"
              rows={3}
            />
            {editingCompany && (
              <div className="flex flex-col gap-1.5">
                <label className="font-geist text-sm font-medium text-foreground">
                  Status
                </label>
                <Select
                  value={formData.status}
                  onValueChange={(value) => setFormData({ ...formData, status: value })}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Select status" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="ACTIVE">Active</SelectItem>
                    <SelectItem value="INACTIVE">Inactive</SelectItem>
                    <SelectItem value="SUSPENDED">Suspended</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            )}
          </div>

          {/* Actions — Cancel (outline h-48) + Save Company (primary h-48) */}
          <div className="flex items-center justify-end gap-3">
            <Button type="button" variant="outline" size="lg" onClick={handleCloseDialog}>
              Cancel
            </Button>
            <Button type="submit" size="lg" disabled={isSubmitting}>
              {isSubmitting && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              Save Company
            </Button>
          </div>
        </form>
      </div>

      {/* ── Mobile Full-Screen Form ── */}
      <div
        className={cn(
          'fixed inset-0 z-50 flex lg:hidden flex-col bg-card',
          'transition-transform duration-300 ease-in-out',
          isDialogOpen ? 'translate-y-0' : 'translate-y-full'
        )}
      >
        {/* Mobile top bar — arrow-left + "Add Company" Geist 18/700 + X */}
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-border bg-card">
          <div className="flex items-center gap-3">
            <button type="button" onClick={handleCloseDialog}>
              <ArrowLeft className="h-5 w-5 text-foreground" />
            </button>
            <span className="font-geist text-lg font-bold text-foreground">
              {editingCompany ? 'Edit Company' : 'Add Company'}
            </span>
          </div>
          <button type="button" onClick={handleCloseDialog}>
            <X className="h-5 w-5 text-muted-foreground" />
          </button>
        </div>

        {/* Mobile form content — padding 24/20, gap-4 (16px) */}
        <form
          onSubmit={handleSubmit}
          className="flex flex-col flex-1 overflow-y-auto px-5 py-6 gap-4"
        >
          <InputGroup
            label="Company Name"
            id="m-name"
            value={formData.name}
            onChange={(e) => setFormData({ ...formData, name: e.target.value })}
            placeholder="Enter company name"
            required
          />
          <InputGroup
            label="Location"
            id="m-address"
            value={formData.address}
            onChange={(e) => setFormData({ ...formData, address: e.target.value })}
            placeholder="City, Country"
          />
          <div className="flex flex-col gap-1.5">
            <label className="font-geist text-sm font-medium text-foreground">
              Industry
            </label>
            <Select
              value={formData.code}
              onValueChange={(value) => setFormData({ ...formData, code: value })}
            >
              <SelectTrigger>
                <SelectValue placeholder="Select industry..." />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="TECH">Technology</SelectItem>
                <SelectItem value="FIN">Finance</SelectItem>
                <SelectItem value="HEALTH">Healthcare</SelectItem>
                <SelectItem value="EDU">Education</SelectItem>
                <SelectItem value="RETAIL">Retail</SelectItem>
                <SelectItem value="MFG">Manufacturing</SelectItem>
                <SelectItem value="OTHER">Other</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <InputGroup
            label="Contact Email"
            id="m-email"
            type="email"
            value=""
            onChange={() => {}}
            placeholder="contact@company.com"
          />
          <InputGroup
            label="Contact Phone"
            id="m-phone"
            type="tel"
            value=""
            onChange={() => {}}
            placeholder="+91 00000 00000"
          />
          <InputGroup
            label="Website"
            id="m-website"
            value={formData.website || ''}
            onChange={(e) => setFormData({ ...formData, website: e.target.value })}
            placeholder="https://company.com"
          />
          <TextareaGroup
            label="Description"
            id="m-description"
            value={formData.description || ''}
            onChange={(e) => setFormData({ ...formData, description: e.target.value })}
            placeholder="Brief description of the company"
            rows={3}
          />

          {/* Spacer pushes actions to bottom */}
          <div className="flex-1" />

          {/* Mobile Actions — both full width, gap-3 (12px) */}
          <div className="flex items-center gap-3 pt-4">
            <Button
              type="button"
              variant="outline"
              size="lg"
              className="flex-1"
              onClick={handleCloseDialog}
            >
              Cancel
            </Button>
            <Button type="submit" size="lg" className="flex-1" disabled={isSubmitting}>
              {isSubmitting && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              Save Company
            </Button>
          </div>
        </form>
      </div>

      {/* ── Delete Confirm ── */}
      <AlertDialog
        open={!!deletingCompany}
        onOpenChange={() => setDeletingCompany(null)}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete Company</AlertDialogTitle>
            <AlertDialogDescription>
              Are you sure you want to delete{' '}
              <strong>{deletingCompany?.name}</strong>? This action cannot be
              undone and will also delete all associated data including
              {deletingCompany?._count.users
                ? ` ${deletingCompany._count.users} managers & associates,`
                : ''}
              {deletingCompany?._count.teams
                ? ` ${deletingCompany._count.teams} teams,`
                : ''}
              {deletingCompany?._count.tasks
                ? ` ${deletingCompany._count.tasks} tasks`
                : ''}
              .
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={() =>
                deletingCompany && deleteMutation.mutate(deletingCompany.id)
              }
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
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
  );
}

export default function CompaniesPage() {
  return (
    <Suspense
      fallback={
        <div className="flex flex-col gap-6 lg:p-8">
          <div className="hidden h-10 lg:block lg:ml-auto lg:w-40">
            <Skeleton className="h-10 w-full rounded-full" />
          </div>
          <div className="hidden lg:grid grid-cols-3 gap-4">
            {[...Array(6)].map((_, i) => (
              <Skeleton key={i} className="h-[200px] rounded-lg" />
            ))}
          </div>
        </div>
      }
    >
      <CompaniesPageContent />
    </Suspense>
  );
}

/* ─────────────────── Desktop Company Card ─────────────────── */
/* Pencil spec: cornerRadius 8, bg $T:--card, border $T:--border,
   shadow blur 1.75 color #0000000d offset y:1, padding 24, gap 16
   Top: 44×44 icon box (rounded-8) + name (Inter 15/600) + location (Inter 12/400 muted)
   Stats: Employees (Inter 18/700) + Revenue (Inter 18/700) | labels (Inter 11/400 muted), gap 24
   Bottom: StatusBadge (pill, p-2, JetBrains 14/400) + "View Details →" (JetBrains 14/500 foreground) */

function DesktopCompanyCard({
  company,
  colorIndex,
}: {
  company: Company;
  colorIndex: number;
}) {
  const employeeCount = company._count.users;
  const revenue = formatRevenue(employeeCount);
  const spec = getCardSpec(colorIndex);
  const IconComponent = spec.icon;

  return (
    <div
      className={cn(
        'flex flex-col gap-4 rounded-lg p-6',
        'bg-card border border-border',
        'shadow-[0_1px_1.75px_rgba(0,0,0,0.05)]'
      )}
    >
      {/* Top — 44px icon box + company name + location (Inter 12px muted) */}
      <div className="flex items-center gap-3.5">
        <div
          className={cn(
            'flex items-center justify-center h-11 w-11 rounded-lg shrink-0',
            spec.bg
          )}
        >
          <IconComponent className="h-5 w-5 text-white" />
        </div>
        <div className="flex flex-col gap-0.5 min-w-0">
          <span className="font-inter text-[15px] font-semibold leading-tight text-foreground truncate">
            {company.name}
          </span>
          <span className="font-inter text-xs font-normal text-muted-foreground">
            {company.address || '—'}
          </span>
        </div>
      </div>

      {/* Stats — Employees (Inter 18/700) + Revenue (Inter 18/700), gap-6 (24px) */}
      <div className="flex items-start gap-6">
        <div className="flex flex-col gap-0.5">
          <span className="font-inter text-[18px] font-bold leading-tight text-foreground">
            {employeeCount}
          </span>
          <span className="font-inter text-[11px] font-normal text-muted-foreground">
            Employees
          </span>
        </div>
        <div className="flex flex-col gap-0.5">
          <span className="font-inter text-[18px] font-bold leading-tight text-foreground">
            {revenue}
          </span>
          <span className="font-inter text-[11px] font-normal text-muted-foreground">
            Revenue
          </span>
        </div>
      </div>

      {/* Bottom — StatusBadge (pill, p-2, JetBrains 14) + "View Details →" (JetBrains 14/500 foreground) */}
      <div className="flex items-center justify-between">
        <StatusBadge status={company.status} />
        <Link
          href={`/dashboard/companies/${company.id}`}
          className="font-jetbrains-mono text-sm font-medium text-foreground transition-opacity hover:opacity-80"
        >
          View Details →
        </Link>
      </div>
    </div>
  );
}

/* ─────────────────── Mobile Company Card ─────────────────── */
/* Pencil spec: Card ref (rounded-lg, bg card, border border),
   Header: 36×36 icon + name (Inter 15/600) + location (Inter 11/400 muted) + StatusBadge
   Stats: count (Inter 20/700) + label (Inter 11/400 muted), gap-4 (16px) */

function MobileCompanyCard({
  company,
  colorIndex,
}: {
  company: Company;
  colorIndex: number;
}) {
  const employeeCount = company._count.users;
  const revenue = formatRevenue(employeeCount);
  const spec = getMobileCardSpec(colorIndex);
  const IconComponent = spec.icon;

  return (
    <Link
      href={`/dashboard/companies/${company.id}`}
      className={cn(
        'flex flex-col bg-card border border-border rounded-lg overflow-hidden',
        'shadow-[0_1px_1.75px_rgba(0,0,0,0.05)] transition-opacity hover:opacity-95'
      )}
    >
      {/* Header row — icon(36) + name/location + badge */}
      <div className="flex items-center gap-3 px-4 py-3.5">
        <div
          className={cn(
            'flex items-center justify-center h-9 w-9 rounded-lg shrink-0',
            spec.bg
          )}
        >
          <IconComponent className="h-[18px] w-[18px] text-white" />
        </div>
        <div className="flex flex-col gap-0.5 min-w-0 flex-1">
          <span className="font-inter text-[15px] font-semibold leading-tight text-foreground truncate">
            {company.name}
          </span>
          <span className="font-inter text-[11px] font-normal text-muted-foreground">
            {company.address || '—'}
          </span>
        </div>
        <StatusBadge status={company.status} />
      </div>

      {/* Stats row — Employees (Inter 20/700) + Revenue (Inter 20/700), gap-4 (16px) */}
      <div className="flex items-start gap-4 px-4 pb-3.5">
        <div className="flex flex-col gap-0.5">
          <span className="font-inter text-xl font-bold leading-tight text-foreground">
            {employeeCount}
          </span>
          <span className="font-inter text-[11px] font-normal text-muted-foreground">
            Employees
          </span>
        </div>
        <div className="flex flex-col gap-0.5">
          <span className="font-inter text-xl font-bold leading-tight text-foreground">
            {revenue}
          </span>
          <span className="font-inter text-[11px] font-normal text-muted-foreground">
            Revenue
          </span>
        </div>
      </div>
    </Link>
  );
}
