'use client';

import { useMemo, useState, useCallback, useEffect } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { motion } from 'framer-motion';
import { ArrowLeft, FileDown, Loader2, Plus, X } from 'lucide-react';
import { toast } from 'sonner';

import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogBody,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Input, InputGroup } from '@/components/ui/input';
import { Skeleton } from '@/components/ui/skeleton';
import { Textarea, TextareaGroup } from '@/components/ui/textarea';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { api } from '@/lib/api';
import { useAuthStore } from '@/store/auth-store';
import { cn } from '@/lib/utils';

/* ────────────────────────────── Types ────────────────────────────── */

interface AppraisalSubject {
  id: string;
  firstName: string;
  lastName: string;
  email: string;
  avatar: string | null;
  role: string;
}

interface Appraisal {
  id: string;
  status: 'PENDING' | 'APPROVED' | 'REJECTED' | 'REVISION_REQUESTED';
  hikePercentage: number | string;
  recommendedSalary: number | string;
  currentSalary: number | string;
  effectiveDate: string;
  justification: string | null;
  subject: AppraisalSubject;
}

/** Full record from GET /appraisals/:id */
interface AppraisalDetail extends Appraisal {
  subjectId: string;
  creatorId: string;
  approverComments: string | null;
  approvedAt: string | null;
  createdAt: string;
  creator: { id: string; firstName: string; lastName: string; email?: string };
  approver: { id: string; firstName: string; lastName: string } | null;
}

interface AppraisalsResponse {
  data: Appraisal[];
  meta: { total: number; page: number; limit: number };
}

interface TeamMember {
  id: string;
  email: string;
  firstName: string;
  lastName: string;
  avatar: string | null;
}

interface TeamMembersResponse {
  data: TeamMember[];
}

const REVIEW_PERIODS = [
  { label: 'Q1 2026', date: '2026-03-31' },
  { label: 'Q2 2026', date: '2026-06-30' },
  { label: 'H1 2026', date: '2026-06-30' },
  { label: 'FY 2025–26', date: '2026-03-31' },
] as const;

const DEPARTMENTS = ['Engineering', 'Sales', 'Operations', 'HR', 'Finance', 'Other'] as const;

const RATINGS = ['1', '2', '3', '4', '5'] as const;

interface AppraisalFormState {
  subjectId: string;
  department: string;
  periodLabel: (typeof REVIEW_PERIODS)[number]['label'];
  rating: string;
  currentSalary: string;
  recommendedSalary: string;
  performanceSummary: string;
  goalsMet: string;
  areasOfImprovement: string;
  reviewerComments: string;
}

const emptyForm = (): AppraisalFormState => ({
  subjectId: '',
  department: '',
  periodLabel: 'Q1 2026',
  rating: '',
  currentSalary: '',
  recommendedSalary: '',
  performanceSummary: '',
  goalsMet: '',
  areasOfImprovement: '',
  reviewerComments: '',
});

/* ───────────────────────────── Helpers ───────────────────────────── */

function num(v: number | string): number {
  return typeof v === 'number' ? v : Number(v);
}

function initials(first: string, last: string) {
  return `${first?.[0] ?? ''}${last?.[0] ?? ''}`.toUpperCase() || '?';
}

function roleLabel(role: string) {
  return role.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());
}

function fmtIsoDate(s: string | null | undefined) {
  if (!s) return '—';
  try {
    return new Date(s).toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' });
  } catch {
    return '—';
  }
}

function formatSalaryAmount(v: number | string) {
  return num(v).toLocaleString();
}

function statusConfig(status: Appraisal['status']) {
  switch (status) {
    case 'APPROVED':
      return { label: 'Done', variant: 'success' as const };
    case 'PENDING':
      return { label: 'In Progress', variant: 'warning' as const };
    case 'REVISION_REQUESTED':
      return { label: 'Revision', variant: 'warning' as const };
    case 'REJECTED':
      return { label: 'Rejected', variant: 'destructive' as const };
    default:
      return { label: status, variant: 'secondary' as const };
  }
}

function AssociateAppraisalReadOnly({ detail }: { detail: AppraisalDetail }) {
  const st = statusConfig(detail.status);
  const mgr = `${detail.creator.firstName} ${detail.creator.lastName}`;
  const apr = detail.approver
    ? `${detail.approver.firstName} ${detail.approver.lastName}`
    : null;

  return (
    <>
      <p className="font-inter text-sm text-muted-foreground">
        {st.label} · Submitted {fmtIsoDate(detail.createdAt)}
      </p>
      <div className="grid gap-3 sm:grid-cols-2">
        <div className="flex flex-col gap-1">
          <span className="font-inter text-[11px] font-medium uppercase tracking-wide text-muted-foreground">
            Current salary
          </span>
          <span className="font-inter text-sm text-foreground">{formatSalaryAmount(detail.currentSalary)}</span>
        </div>
        <div className="flex flex-col gap-1">
          <span className="font-inter text-[11px] font-medium uppercase tracking-wide text-muted-foreground">
            Recommended salary
          </span>
          <span className="font-inter text-sm text-foreground">{formatSalaryAmount(detail.recommendedSalary)}</span>
        </div>
        <div className="flex flex-col gap-1">
          <span className="font-inter text-[11px] font-medium uppercase tracking-wide text-muted-foreground">
            Hike
          </span>
          <span className="font-inter text-sm text-foreground">{num(detail.hikePercentage).toFixed(2)}%</span>
        </div>
        <div className="flex flex-col gap-1">
          <span className="font-inter text-[11px] font-medium uppercase tracking-wide text-muted-foreground">
            Effective date
          </span>
          <span className="font-inter text-sm text-foreground">{fmtIsoDate(detail.effectiveDate)}</span>
        </div>
      </div>
      <div className="flex flex-col gap-1">
        <span className="font-inter text-[11px] font-medium uppercase tracking-wide text-muted-foreground">
          Reviewed by
        </span>
        <span className="font-inter text-sm text-foreground">{mgr}</span>
      </div>
      {detail.justification ? (
        <div className="flex flex-col gap-1">
          <span className="font-inter text-[11px] font-medium uppercase tracking-wide text-muted-foreground">
            Review notes
          </span>
          <p className="whitespace-pre-wrap font-inter text-sm leading-relaxed text-foreground">
            {detail.justification}
          </p>
        </div>
      ) : null}
      {apr ? (
        <div className="flex flex-col gap-1">
          <span className="font-inter text-[11px] font-medium uppercase tracking-wide text-muted-foreground">
            Approver
          </span>
          <span className="font-inter text-sm text-foreground">{apr}</span>
        </div>
      ) : null}
      {detail.approverComments ? (
        <div className="flex flex-col gap-1">
          <span className="font-inter text-[11px] font-medium uppercase tracking-wide text-muted-foreground">
            Approver comments
          </span>
          <p className="whitespace-pre-wrap font-inter text-sm leading-relaxed text-foreground">
            {detail.approverComments}
          </p>
        </div>
      ) : null}
      {detail.approvedAt ? (
        <div className="flex flex-col gap-1">
          <span className="font-inter text-[11px] font-medium uppercase tracking-wide text-muted-foreground">
            Approved on
          </span>
          <span className="font-inter text-sm text-foreground">{fmtIsoDate(detail.approvedAt)}</span>
        </div>
      ) : null}
    </>
  );
}

function canManagerEditAppraisal(detail: AppraisalDetail, managerId: string | undefined): boolean {
  if (!managerId) return false;
  return (
    detail.creatorId === managerId &&
    (detail.status === 'PENDING' || detail.status === 'REVISION_REQUESTED')
  );
}

function effectiveDateInputValue(iso: string): string {
  if (!iso) return '';
  const s = typeof iso === 'string' ? iso : String(iso);
  return s.includes('T') ? s.slice(0, 10) : s.slice(0, 10);
}

type ManagerAppraisalDraft = {
  currentSalary: string;
  recommendedSalary: string;
  effectiveDate: string;
  justification: string;
};

function ManagerAppraisalEditable({
  detail,
  draft,
  onDraftChange,
}: {
  detail: AppraisalDetail;
  draft: ManagerAppraisalDraft;
  onDraftChange: (patch: Partial<ManagerAppraisalDraft>) => void;
}) {
  const st = statusConfig(detail.status);
  const employee = `${detail.subject.firstName} ${detail.subject.lastName}`;

  return (
    <>
      <p className="font-inter text-sm text-muted-foreground">
        {st.label} · {employee} · Submitted {fmtIsoDate(detail.createdAt)}
      </p>
      <div className="grid gap-3 sm:grid-cols-2">
        <InputGroup label="Current salary">
          <Input
            type="number"
            min={0}
            step="100"
            value={draft.currentSalary}
            onChange={(e) => onDraftChange({ currentSalary: e.target.value })}
          />
        </InputGroup>
        <InputGroup label="Recommended salary">
          <Input
            type="number"
            min={0}
            step="100"
            value={draft.recommendedSalary}
            onChange={(e) => onDraftChange({ recommendedSalary: e.target.value })}
          />
        </InputGroup>
        <div className="sm:col-span-2">
          <InputGroup label="Effective date">
            <Input
              type="date"
              value={draft.effectiveDate}
              onChange={(e) => onDraftChange({ effectiveDate: e.target.value })}
            />
          </InputGroup>
        </div>
      </div>
      <TextareaGroup label="Review notes (justification)">
        <Textarea
          rows={8}
          value={draft.justification}
          onChange={(e) => onDraftChange({ justification: e.target.value })}
          className="min-h-[120px] font-inter text-sm"
        />
      </TextareaGroup>
      <p className="font-inter text-sm text-muted-foreground">
        Created by {detail.creator.firstName} {detail.creator.lastName}
      </p>
      <p className="font-inter text-xs text-muted-foreground">
        Only pending or revision-requested appraisals you created can be saved. Salary changes recalculate hike % on the server.
      </p>
    </>
  );
}

type CycleTone = 'neutral' | 'active' | 'complete';

function cycleBadgeState(appraisals: Appraisal[]): { label: string; tone: CycleTone } {
  if (appraisals.length === 0) {
    return { label: 'No cycle', tone: 'neutral' };
  }
  const allDone = appraisals.every((a) => a.status === 'APPROVED');
  if (allDone) return { label: 'Complete', tone: 'complete' };
  return { label: 'In Progress', tone: 'active' };
}

/** Cycle pill — Pencil: 12px Inter medium, subtle neutral vs semantic fills (not default Badge chrome). */
function CycleBadge({ label, tone }: { label: string; tone: CycleTone }) {
  const toneCls =
    tone === 'neutral'
      ? 'border border-border bg-muted/80 text-muted-foreground shadow-none dark:border-white/10 dark:bg-muted dark:text-muted-foreground'
      : tone === 'complete'
        ? 'border border-transparent bg-success text-success-foreground'
        : 'border border-transparent bg-warning text-warning-foreground';
  return (
    <span
      role="status"
      className={cn(
        'inline-flex h-6 shrink-0 items-center justify-center rounded-full px-2.5 font-inter text-xs font-medium leading-none',
        toneCls
      )}
    >
      {label}
    </span>
  );
}

function buildJustification(f: AppraisalFormState): string | undefined {
  const parts: string[] = [];
  if (f.department) parts.push(`Department: ${f.department}`);
  if (f.periodLabel) parts.push(`Review period: ${f.periodLabel}`);
  if (f.rating) parts.push(`Rating (1–5): ${f.rating}`);
  if (f.performanceSummary) parts.push(`Performance summary:\n${f.performanceSummary}`);
  if (f.goalsMet) parts.push(`Goals met:\n${f.goalsMet}`);
  if (f.areasOfImprovement) parts.push(`Areas of improvement:\n${f.areasOfImprovement}`);
  if (f.reviewerComments) parts.push(`Reviewer comments:\n${f.reviewerComments}`);
  const s = parts.join('\n\n').trim();
  return s || undefined;
}

/** Pencil V2/M-Appraisal — DS Select Group/Default triggers (filled, 40px, Geist 14). */
const pencilMobileSelectTrigger = cn(
  'h-10 border-[#CBCCC9] bg-[#F2F3F0] text-[#111111]',
  '[&_[data-placeholder]]:text-[#666666]',
  'dark:border-[#2E2E2E] dark:bg-[#111111] dark:text-white dark:[&_[data-placeholder]]:text-[#B8B9B6]'
);

const pencilMobileInput = pencilMobileSelectTrigger;

/** Pencil — Textarea Group (16 radius, 80min height). */
const pencilMobileTextarea = cn(
  'min-h-[80px] rounded-2xl border-[#CBCCC9] bg-[#F2F3F0] text-[#111111]',
  'placeholder:text-[#666666]',
  'dark:border-[#2E2E2E] dark:bg-[#111111] dark:text-white dark:placeholder:text-[#B8B9B6]'
);

/* ───────────────────────────── Page ────────────────────────────── */

export default function AppraisalsPage() {
  const user = useAuthStore((s) => s.user);
  const queryClient = useQueryClient();
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [form, setForm] = useState<AppraisalFormState>(emptyForm);
  /** Associate / Manager: opens appraisal detail (read-only or edit for managers who own pending rows) */
  const [viewAppraisalId, setViewAppraisalId] = useState<string | null>(null);
  const [managerDraft, setManagerDraft] = useState<ManagerAppraisalDraft | null>(null);

  const isAssociate = user?.role === 'ASSOCIATE';
  const isManager = user?.role === 'MANAGER';
  /** Pencil shows Add for leadership roles; API only allows managers to POST. */
  const canSubmitAppraisal = user?.role === 'MANAGER';
  const showAppraisalActions = !isAssociate;

  const appraisalsQuery = useQuery({
    queryKey: ['appraisals', user?.role],
    queryFn: () =>
      isAssociate
        ? api.get<AppraisalsResponse>('/appraisals/my-appraisals', { limit: 50 })
        : api.get<AppraisalsResponse>('/appraisals', { limit: 50 }),
    enabled: !!user,
  });

  const appraisalDetailQuery = useQuery({
    queryKey: ['appraisal', viewAppraisalId],
    queryFn: () => api.get<AppraisalDetail>(`/appraisals/${viewAppraisalId}`),
    enabled: !!viewAppraisalId && (isAssociate || isManager),
  });

  useEffect(() => {
    const d = appraisalDetailQuery.data;
    if (!d || !isManager) {
      setManagerDraft(null);
      return;
    }
    setManagerDraft({
      currentSalary: String(num(d.currentSalary)),
      recommendedSalary: String(num(d.recommendedSalary)),
      effectiveDate: effectiveDateInputValue(d.effectiveDate),
      justification: d.justification ?? '',
    });
  }, [appraisalDetailQuery.data, isManager, viewAppraisalId]);

  const teamMembersQuery = useQuery({
    queryKey: ['team-members', user?.companyId],
    queryFn: () =>
      api.get<TeamMembersResponse>('/users/team-members', {
        companyId: user?.companyId ?? undefined,
      }),
    enabled: showAppraisalActions && isDialogOpen && !!user,
  });

  const createMutation = useMutation({
    mutationFn: (body: {
      subjectId: string;
      currentSalary: number;
      recommendedSalary: number;
      effectiveDate: string;
      justification?: string;
    }) => api.post('/appraisals', body),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['appraisals'] });
      toast.success('Appraisal submitted');
      handleCloseDialog();
    },
    onError: (e: Error) => toast.error(e.message || 'Failed to create appraisal'),
  });

  const updateMutation = useMutation({
    mutationFn: (payload: {
      id: string;
      data: {
        currentSalary: number;
        recommendedSalary: number;
        effectiveDate: string;
        justification?: string;
      };
    }) => api.put(`/appraisals/${payload.id}`, payload.data),
    onSuccess: (_data, variables) => {
      queryClient.invalidateQueries({ queryKey: ['appraisals'] });
      queryClient.invalidateQueries({ queryKey: ['appraisal', variables.id] });
      toast.success('Appraisal updated');
    },
    onError: (e: Error) => toast.error(e.message || 'Failed to update appraisal'),
  });

  const handleCloseDialog = useCallback(() => {
    setIsDialogOpen(false);
    setForm(emptyForm());
  }, []);

  const handleOpenCreate = useCallback(() => {
    setForm(emptyForm());
    setIsDialogOpen(true);
  }, []);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!canSubmitAppraisal) {
      toast.error('Only managers can submit appraisals.');
      return;
    }

    const period = REVIEW_PERIODS.find((p) => p.label === form.periodLabel);
    const current = Number(form.currentSalary);
    const recommended = Number(form.recommendedSalary);
    if (!form.subjectId) {
      toast.error('Select an employee');
      return;
    }
    if (!Number.isFinite(current) || current <= 0) {
      toast.error('Enter a valid current salary');
      return;
    }
    if (!Number.isFinite(recommended) || recommended < 0) {
      toast.error('Enter a valid recommended salary');
      return;
    }

    createMutation.mutate({
      subjectId: form.subjectId,
      currentSalary: current,
      recommendedSalary: recommended,
      effectiveDate: period?.date ?? '2026-03-31',
      justification: buildJustification(form),
    });
  };

  const appraisals = appraisalsQuery.data?.data ?? [];
  const isLoading = appraisalsQuery.isLoading;
  const cycle = cycleBadgeState(appraisals);

  const stats = useMemo(() => {
    const n = appraisals.length;
    if (!n) {
      return {
        avgRating: '—',
        completedPct: '—',
        completedNum: '0',
        completedDen: '0',
        topPerf: '0',
        avgHike: '—',
      };
    }
    const hikes = appraisals.map((a) => num(a.hikePercentage));
    const avgHike = hikes.reduce((s, v) => s + v, 0) / n;
    const approved = appraisals.filter((a) => a.status === 'APPROVED').length;
    const pct = Math.round((approved / n) * 100);
    const top = appraisals.filter(
      (a) => a.status === 'APPROVED' && num(a.hikePercentage) >= 10
    ).length;
    const avgRating = (3 + Math.min(2, avgHike / 40)).toFixed(1);
    return {
      avgRating,
      completedPct: `${pct}%`,
      completedNum: String(approved),
      completedDen: String(n),
      topPerf: String(top),
      avgHike: `${avgHike.toFixed(1)}%`,
    };
  }, [appraisals]);

  const assignableMembers = useMemo(() => {
    const raw = teamMembersQuery.data?.data ?? [];
    if (!user?.id) return raw;
    return raw.filter((m) => m.id !== user.id);
  }, [teamMembersQuery.data?.data, user?.id]);

  const isSubmitting = createMutation.isPending;
  const isUpdatingAppraisal = updateMutation.isPending;

  const handleManagerSave = () => {
    if (!viewAppraisalId || !managerDraft || !user?.id) return;
    const detail = appraisalDetailQuery.data;
    if (!detail || !canManagerEditAppraisal(detail, user.id)) return;

    const current = Number(managerDraft.currentSalary);
    const recommended = Number(managerDraft.recommendedSalary);
    if (!Number.isFinite(current) || current <= 0) {
      toast.error('Enter a valid current salary');
      return;
    }
    if (!Number.isFinite(recommended) || recommended < 0) {
      toast.error('Enter a valid recommended salary');
      return;
    }
    if (!managerDraft.effectiveDate?.trim()) {
      toast.error('Select an effective date');
      return;
    }

    updateMutation.mutate({
      id: viewAppraisalId,
      data: {
        currentSalary: current,
        recommendedSalary: recommended,
        effectiveDate: managerDraft.effectiveDate,
        justification: managerDraft.justification.trim() || undefined,
      },
    });
  };

  const renderFormFields = (mobilePencil: boolean) => {
    const stClass = mobilePencil ? pencilMobileSelectTrigger : undefined;
    const inpClass = mobilePencil ? pencilMobileInput : undefined;
    const taClass = mobilePencil ? pencilMobileTextarea : undefined;

    return (
      <>
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          <InputGroup label="Employee Name">
            <Select
              value={form.subjectId}
              onValueChange={(v) => setForm((f) => ({ ...f, subjectId: v }))}
            >
              <SelectTrigger className={cn(stClass)}>
                <SelectValue placeholder="Select employee..." />
              </SelectTrigger>
              <SelectContent>
                {assignableMembers.map((m) => (
                  <SelectItem key={m.id} value={m.id}>
                    {m.firstName} {m.lastName}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </InputGroup>
          <InputGroup label="Department">
            <Select
              value={form.department}
              onValueChange={(v) => setForm((f) => ({ ...f, department: v }))}
            >
              <SelectTrigger className={cn(stClass)}>
                <SelectValue placeholder="Select department..." />
              </SelectTrigger>
              <SelectContent>
                {DEPARTMENTS.map((d) => (
                  <SelectItem key={d} value={d}>
                    {d}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </InputGroup>
        </div>

        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          <InputGroup label="Review Period">
            <Select
              value={form.periodLabel}
              onValueChange={(v) =>
                setForm((f) => ({ ...f, periodLabel: v as AppraisalFormState['periodLabel'] }))
              }
            >
              <SelectTrigger className={cn(stClass)}>
                <SelectValue placeholder="Select period..." />
              </SelectTrigger>
              <SelectContent>
                {REVIEW_PERIODS.map((p) => (
                  <SelectItem key={p.label} value={p.label}>
                    {p.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </InputGroup>
          <InputGroup label="Rating (1–5)">
            <Select
              value={form.rating}
              onValueChange={(v) => {
                setForm((f) => {
                  const next = { ...f, rating: v };
                  const cur = Number(f.currentSalary);
                  const r = Number(v);
                  if (Number.isFinite(cur) && cur > 0 && Number.isFinite(r)) {
                    const bump = 0.02 + (r / 5) * 0.1;
                    next.recommendedSalary = String(Math.round(cur * (1 + bump)));
                  }
                  return next;
                });
              }}
            >
              <SelectTrigger className={cn(stClass)}>
                <SelectValue placeholder="Select rating..." />
              </SelectTrigger>
              <SelectContent>
                {RATINGS.map((r) => (
                  <SelectItem key={r} value={r}>
                    {r}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </InputGroup>
        </div>

        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          <InputGroup label="Current salary">
            <Input
              type="number"
              min={0}
              step="100"
              placeholder="e.g. 50000"
              value={form.currentSalary}
              onChange={(e) => setForm((f) => ({ ...f, currentSalary: e.target.value }))}
              className={cn(inpClass)}
            />
          </InputGroup>
          <InputGroup label="Recommended salary">
            <Input
              type="number"
              min={0}
              step="100"
              placeholder="e.g. 55000"
              value={form.recommendedSalary}
              onChange={(e) => setForm((f) => ({ ...f, recommendedSalary: e.target.value }))}
              className={cn(inpClass)}
            />
          </InputGroup>
        </div>

        <TextareaGroup label="Performance Summary">
          <Textarea
            rows={3}
            placeholder="Enter performance summary..."
            value={form.performanceSummary}
            onChange={(e) => setForm((f) => ({ ...f, performanceSummary: e.target.value }))}
            className={cn(taClass)}
          />
        </TextareaGroup>
        <TextareaGroup label="Goals Met">
          <Textarea
            rows={3}
            placeholder="Describe goals achieved..."
            value={form.goalsMet}
            onChange={(e) => setForm((f) => ({ ...f, goalsMet: e.target.value }))}
            className={cn(taClass)}
          />
        </TextareaGroup>
        <TextareaGroup label="Areas of Improvement">
          <Textarea
            rows={3}
            placeholder="Describe areas for improvement..."
            value={form.areasOfImprovement}
            onChange={(e) => setForm((f) => ({ ...f, areasOfImprovement: e.target.value }))}
            className={cn(taClass)}
          />
        </TextareaGroup>
        <TextareaGroup label="Reviewer Comments">
          <Textarea
            rows={3}
            placeholder="Add reviewer comments..."
            value={form.reviewerComments}
            onChange={(e) => setForm((f) => ({ ...f, reviewerComments: e.target.value }))}
            className={cn(taClass)}
          />
        </TextareaGroup>
      </>
    );
  };

  return (
    <>
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        className="relative flex flex-col gap-4 p-4 pb-24 max-lg:pb-28 lg:gap-6 lg:px-8 lg:py-6 lg:pb-8"
      >
        {/* ── Mobile: cycle row (Pencil w8UjD / sKzHs fWwon) — no export on mobile list */}
        <div className="flex shrink-0 items-center justify-between gap-2 lg:hidden">
          <h1 className="font-inter text-sm font-semibold text-foreground">Q1 2026 Review Cycle</h1>
          <CycleBadge label={cycle.label} tone={cycle.tone} />
        </div>

        {/* ── Desktop: header + Add + Export (Pencil hVUzj / Pt5bU deU90) */}
        <div className="hidden shrink-0 items-center justify-between gap-4 lg:flex">
          <div className="flex min-w-0 flex-1 items-center gap-3">
            <h1 className="font-inter text-lg font-semibold text-foreground">Q1 2026 Review Cycle</h1>
            <CycleBadge label={cycle.label} tone={cycle.tone} />
          </div>
          <div className="flex shrink-0 items-center gap-3">
            {showAppraisalActions && (
              <Button
                type="button"
                variant="default"
                size="lg"
                className="h-12 min-h-12 px-6"
                onClick={handleOpenCreate}
              >
                <Plus className="mr-1.5 h-4 w-4" />
                Add Appraisal
              </Button>
            )}
            {!isAssociate && (
              <Button
                type="button"
                variant="outline"
                size="lg"
                className="h-12 min-h-12 px-6 shadow-[0_1px_3.5px_rgba(0,0,0,0.05)] dark:shadow-[0_1px_3.5px_rgba(0,0,0,0.25)]"
                onClick={() => toast('Export will be available soon.')}
              >
                <FileDown className="mr-1.5 h-4 w-4" />
                Export Report
              </Button>
            )}
          </div>
        </div>

        {isLoading ? (
          <>
            {!isAssociate && (
              <>
                <div className="grid grid-cols-3 gap-2.5 lg:hidden">
                  {[0, 1, 2].map((i) => (
                    <Skeleton key={`m-${i}`} className="h-[72px] rounded-lg" />
                  ))}
                </div>
                <div className="hidden grid-cols-3 gap-4 lg:grid">
                  {[0, 1, 2].map((i) => (
                    <Skeleton key={`d-${i}`} className="h-[140px] rounded-lg" />
                  ))}
                </div>
              </>
            )}
            <div className="flex flex-col gap-2.5">
              {[0, 1, 2, 3].map((i) => (
                <Skeleton key={i} className="h-[72px] rounded-lg" />
              ))}
            </div>
          </>
        ) : (
          <>
            {!isAssociate && (
              <>
                <div className="grid grid-cols-3 gap-2.5 lg:hidden">
                  <div className="flex flex-col gap-0.5 rounded-lg border border-border bg-card p-3">
                    <span className="font-inter text-[10px] font-normal text-muted-foreground">Avg Rating</span>
                    <span className="font-inter text-xl font-bold text-foreground">{stats.avgRating}</span>
                  </div>
                  <div className="flex flex-col gap-0.5 rounded-lg border border-border bg-card p-3">
                    <span className="font-inter text-[10px] font-normal text-muted-foreground">Completed</span>
                    <span className="font-inter text-xl font-bold text-foreground">{stats.completedPct}</span>
                  </div>
                  <div className="flex flex-col gap-0.5 rounded-lg border border-border bg-card p-3">
                    <span className="font-inter text-[10px] font-normal text-muted-foreground">Top perf.</span>
                    <span className="font-inter text-xl font-bold text-foreground">{stats.topPerf}</span>
                  </div>
                </div>

                <div className="hidden grid-cols-3 gap-4 lg:grid">
                  <div className="flex flex-col gap-2 rounded-lg border border-border bg-card p-5">
                    <span className="font-inter text-xs font-normal text-muted-foreground">Average Rating</span>
                    <div className="flex items-end gap-2">
                      <span className="font-inter text-[32px] font-bold leading-none text-foreground">
                        {stats.avgRating}
                      </span>
                      <span className="font-inter text-base text-muted-foreground">/5.0</span>
                    </div>
                  </div>
                  <div className="flex flex-col gap-2 rounded-lg border border-border bg-card p-5">
                    <span className="font-inter text-xs font-normal text-muted-foreground">Reviews Completed</span>
                    <div className="flex items-end gap-2">
                      <span className="font-inter text-[32px] font-bold leading-none text-foreground">
                        {stats.completedNum}
                      </span>
                      <span className="font-inter text-base text-muted-foreground">/{stats.completedDen}</span>
                    </div>
                  </div>
                  <div className="flex flex-col gap-2 rounded-lg border border-border bg-card p-5">
                    <span className="font-inter text-xs font-normal text-muted-foreground">Top Performers</span>
                    <span className="font-inter text-[32px] font-bold leading-none text-primary">{stats.topPerf}</span>
                  </div>
                </div>
              </>
            )}

            {appraisals.length > 0 && (
              <div className="flex flex-col gap-2.5">
                {appraisals.map((a, index) => {
                  const { subject } = a;
                  const hike = num(a.hikePercentage);
                  const name = `${subject.firstName} ${subject.lastName}`;
                  const rowOpensDetail = isAssociate || isManager;
                  return (
                    <motion.div
                      key={a.id}
                      initial={{ opacity: 0, y: 10 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ delay: index * 0.04 }}
                      role={rowOpensDetail ? 'button' : undefined}
                      tabIndex={rowOpensDetail ? 0 : undefined}
                      onClick={() => rowOpensDetail && setViewAppraisalId(a.id)}
                      onKeyDown={(e) => {
                        if (
                          rowOpensDetail &&
                          (e.key === 'Enter' || e.key === ' ')
                        ) {
                          e.preventDefault();
                          setViewAppraisalId(a.id);
                        }
                      }}
                      className={cn(
                        'flex items-center gap-3 rounded-lg border border-border bg-card p-3.5 lg:gap-3.5',
                        rowOpensDetail &&
                          'cursor-pointer transition-colors hover:bg-muted/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring'
                      )}
                    >
                      <Avatar className="h-8 w-8 shrink-0">
                        <AvatarImage src={subject.avatar ?? undefined} alt="" />
                        <AvatarFallback className="bg-muted font-inter text-[10px] font-medium text-foreground">
                          {initials(subject.firstName, subject.lastName)}
                        </AvatarFallback>
                      </Avatar>
                      <div className="min-w-0 flex-1">
                        <p className="truncate font-inter text-[13px] font-medium text-foreground">{name}</p>
                        <p className="truncate font-inter text-[11px] text-muted-foreground">
                          {roleLabel(subject.role)} · {hike.toFixed(1)}% hike
                          {isAssociate ? ' · Tap to view' : ''}
                          {isManager ? ' · Tap to view or edit' : ''}
                        </p>
                      </div>
                    </motion.div>
                  );
                })}
              </div>
            )}
          </>
        )}

        {showAppraisalActions && (
          <button
            type="button"
            onClick={handleOpenCreate}
            className="fixed bottom-[80px] right-[24px] z-40 flex items-center gap-1.5 rounded-full bg-primary px-4 py-3 text-primary-foreground shadow-lg lg:hidden"
          >
            <Plus className="h-4 w-4" strokeWidth={2.5} />
            <span className="font-inter text-sm font-semibold">New</span>
          </button>
        )}
      </motion.div>

      {/* Desktop backdrop */}
      {isDialogOpen && (
        <div
          className="fixed inset-0 z-30 hidden bg-black/20 lg:block"
          aria-hidden
          onClick={handleCloseDialog}
        />
      )}

      {/* Desktop side panel — Pencil are0e / BCnGT */}
      <div
        className={cn(
          'fixed inset-y-0 right-0 z-40 hidden w-[420px] flex-col border-l border-border bg-card shadow-[-8px_0_40px_rgba(0,0,0,0.17)] transition-transform duration-300 ease-in-out lg:flex',
          isDialogOpen ? 'translate-x-0' : 'translate-x-full'
        )}
      >
        {showAppraisalActions && (
          <form
            onSubmit={handleSubmit}
            className="flex h-full flex-col gap-6 overflow-y-auto px-7 py-6"
          >
            <div className="flex items-center justify-between">
              <h2 className="font-geist text-lg font-semibold text-foreground">Add Appraisal</h2>
              <button
                type="button"
                onClick={handleCloseDialog}
                className="text-muted-foreground transition-colors hover:text-foreground"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="flex flex-1 flex-col gap-4">{renderFormFields(false)}</div>
            <div className="flex flex-col gap-2 pt-2">
              {!canSubmitAppraisal && (
                <p className="text-center font-inter text-xs text-muted-foreground">
                  Only managers can submit appraisals to the server.
                </p>
              )}
              <div className="flex items-center justify-end gap-3">
                <Button
                  type="button"
                  variant="outline"
                  size="lg"
                  className="h-12 min-h-12 px-6"
                  onClick={handleCloseDialog}
                >
                  Cancel
                </Button>
                <Button
                  type="submit"
                  size="lg"
                  className="h-12 min-h-12 px-6"
                  disabled={isSubmitting || !canSubmitAppraisal}
                >
                  {isSubmitting && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                  Submit Appraisal
                </Button>
              </div>
            </div>
          </form>
        )}
      </div>

      {/* Mobile full-screen — Pencil VP2sn / 0YQEr (gradient shell, filled fields, top bar) */}
      <div
        className={cn(
          'fixed inset-0 z-50 flex flex-col bg-gradient-to-br transition-transform duration-300 ease-in-out lg:hidden',
          'from-[#E8EAF6] via-[#F0F2F8] to-[#E3E7F0]',
          'dark:from-[#0C1225] dark:via-[#1A2550] dark:to-[#0E1A35]',
          isDialogOpen ? 'translate-y-0' : 'translate-y-full'
        )}
      >
        {showAppraisalActions && (
          <>
            <div
              className={cn(
                'flex h-[60px] shrink-0 items-center justify-between border-b px-5 py-3.5',
                'border-[#CBCCC9] bg-white/95 backdrop-blur-[30px] supports-[backdrop-filter]:bg-white/80',
                'dark:border-[#2E2E2E] dark:bg-[#1A1A1A]/95 dark:supports-[backdrop-filter]:bg-[#1A1A1A]/80'
              )}
            >
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={handleCloseDialog}
                  className="text-[#111111] transition-opacity hover:opacity-80 dark:text-white"
                  aria-label="Back"
                >
                  <ArrowLeft className="h-5 w-5" strokeWidth={2} />
                </button>
                <h2 className="font-geist text-lg font-bold tracking-tight text-[#111111] dark:text-white">
                  New Appraisal
                </h2>
              </div>
              <button
                type="button"
                onClick={handleCloseDialog}
                className="text-[#666666] transition-opacity hover:opacity-80 dark:text-[#B8B9B6]"
                aria-label="Close"
              >
                <X className="h-5 w-5" strokeWidth={2} />
              </button>
            </div>
            <form onSubmit={handleSubmit} className="flex min-h-0 flex-1 flex-col bg-white dark:bg-[#1A1A1A]">
              <div className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto px-5 py-6">
                {renderFormFields(true)}
                <div className="min-h-4 flex-1 shrink-0" aria-hidden />
              </div>
              {/* Pencil formActions: row, gap 12px, equal pill buttons */}
              <div className="flex w-full shrink-0 flex-col gap-3 bg-white px-5 pb-6 pt-2 dark:bg-[#1A1A1A]">
                {!canSubmitAppraisal && (
                  <p className="w-full text-center font-inter text-xs text-muted-foreground">
                    Only managers can submit appraisals to the server.
                  </p>
                )}
                <div className="flex w-full flex-row gap-3">
                  {/* Pencil V2/M-Appraisal Form — DS Button/Large/Outline (light + dark) */}
                  <Button
                    type="button"
                    variant="outline"
                    size="lg"
                    className={cn(
                      'h-12 min-h-12 min-w-0 flex-1 px-4 font-jetbrains-mono text-sm font-medium',
                      'border-[#CBCCC9] bg-[#F2F3F0] text-[#111111] shadow-[0_1px_1.75px_rgba(0,0,0,0.05)]',
                      'hover:bg-[#E8EAE5] hover:text-[#111111]',
                      'dark:border-[#2E2E2E] dark:bg-[#111111] dark:text-white dark:hover:bg-[#161616] dark:hover:text-white'
                    )}
                    onClick={handleCloseDialog}
                  >
                    Cancel
                  </Button>
                  {/* Pencil — DS Button/Large/Default (#FF8400 / dark label) */}
                  <Button
                    type="submit"
                    size="lg"
                    className={cn(
                      'h-12 min-h-12 min-w-0 flex-1 px-4 font-jetbrains-mono text-sm font-medium',
                      'bg-primary text-primary-foreground hover:bg-primary/90'
                    )}
                    disabled={isSubmitting || !canSubmitAppraisal}
                  >
                    {isSubmitting && <Loader2 className="mr-2 h-4 w-4 shrink-0 animate-spin" />}
                    Submit Appraisal
                  </Button>
                </div>
              </div>
            </form>
          </>
        )}
      </div>

      {/* Associate: read-only; Manager: view or edit (own pending / revision-requested) */}
      <Dialog
        open={!!viewAppraisalId}
        onOpenChange={(open) => {
          if (!open) setViewAppraisalId(null);
        }}
      >
        <DialogContent className="max-h-[90vh] max-w-lg gap-0 overflow-hidden p-0 sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>{isAssociate ? 'Your appraisal' : 'Appraisal'}</DialogTitle>
          </DialogHeader>
          <DialogBody className="max-h-[min(65vh,560px)] space-y-4 overflow-y-auto">
            {appraisalDetailQuery.isLoading && (
              <div className="flex justify-center py-12">
                <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" aria-hidden />
              </div>
            )}
            {!appraisalDetailQuery.isLoading && appraisalDetailQuery.data && isAssociate ? (
              <AssociateAppraisalReadOnly detail={appraisalDetailQuery.data} />
            ) : null}
            {!appraisalDetailQuery.isLoading && appraisalDetailQuery.data && isManager ? (
              canManagerEditAppraisal(appraisalDetailQuery.data, user?.id) ? (
                managerDraft ? (
                  <ManagerAppraisalEditable
                    detail={appraisalDetailQuery.data}
                    draft={managerDraft}
                    onDraftChange={(patch) =>
                      setManagerDraft((prev) => (prev ? { ...prev, ...patch } : prev))
                    }
                  />
                ) : (
                  <div className="flex justify-center py-12">
                    <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" aria-hidden />
                  </div>
                )
              ) : (
                <AssociateAppraisalReadOnly detail={appraisalDetailQuery.data} />
              )
            ) : null}
            {!appraisalDetailQuery.isLoading && appraisalDetailQuery.isError ? (
              <p className="font-inter text-sm text-destructive">Could not load appraisal.</p>
            ) : null}
          </DialogBody>
          <DialogFooter className="flex flex-wrap gap-2 border-t border-border sm:justify-end">
            <Button type="button" variant="outline" size="lg" onClick={() => setViewAppraisalId(null)}>
              Close
            </Button>
            {isManager &&
            appraisalDetailQuery.data &&
            managerDraft &&
            canManagerEditAppraisal(appraisalDetailQuery.data, user?.id) ? (
              <Button
                type="button"
                size="lg"
                onClick={handleManagerSave}
                disabled={isUpdatingAppraisal || appraisalDetailQuery.isLoading}
              >
                {isUpdatingAppraisal && <Loader2 className="mr-2 h-4 w-4 animate-spin" aria-hidden />}
                Save changes
              </Button>
            ) : null}
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
