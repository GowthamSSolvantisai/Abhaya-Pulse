'use client';

import { useLayoutEffect, useMemo, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { motion } from 'framer-motion';
import {
  Calendar,
  CheckSquare,
  Download,
  Loader2,
  Paperclip,
  Trash2,
} from 'lucide-react';
import { toast } from 'sonner';

import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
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
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import { api } from '@/lib/api';
import { cn, formatRelativeTime, getInitials } from '@/lib/utils';
import { useAuthStore } from '@/store/auth-store';

/* ── Pencil-aligned tokens (match dashboard tasks / companies) ───────── */

const STATUS_TAG: Record<
  string,
  { bg: string; text: string; label: string }
> = {
  PENDING: { bg: 'bg-secondary', text: 'text-secondary-foreground', label: 'To Do' },
  IN_PROGRESS: { bg: 'bg-warning', text: 'text-warning-foreground', label: 'Working' },
  REVIEW: { bg: 'bg-info', text: 'text-info-foreground', label: 'Review' },
  DELAYED: { bg: 'bg-warning', text: 'text-warning-foreground', label: 'Delayed' },
  COMPLETED: { bg: 'bg-success', text: 'text-success-foreground', label: 'Done' },
};

const PRIORITY_TAG: Record<
  string,
  { bg: string; text: string; label: string }
> = {
  LOW: { bg: 'bg-success', text: 'text-success-foreground', label: 'Low' },
  MEDIUM: { bg: 'bg-secondary', text: 'text-secondary-foreground', label: 'Medium' },
  HIGH: { bg: 'bg-warning', text: 'text-warning-foreground', label: 'High' },
  CRITICAL: { bg: 'bg-destructive/15', text: 'text-destructive', label: 'Critical' },
};

const CARD =
  'rounded-lg border border-[#CBCCC9] bg-white p-3.5 dark:border-[#2E2E2E] dark:bg-[#1A1A1A]';

const STATUS_ORDER = [
  'PENDING',
  'IN_PROGRESS',
  'REVIEW',
  'DELAYED',
  'COMPLETED',
] as const;

const PRIORITY_ORDER = ['LOW', 'MEDIUM', 'HIGH', 'CRITICAL'] as const;

type TaskStatus = (typeof STATUS_ORDER)[number];
type TaskPriority = (typeof PRIORITY_ORDER)[number];

/** Single active inline editor; blur commits the previous field via native focus order. */
type EditFocus =
  | null
  | 'title'
  | 'description'
  | 'assignee'
  | 'dueDate'
  | 'progress';

interface TaskDetail {
  id: string;
  title: string;
  description: string | null;
  status: TaskStatus;
  priority: TaskPriority;
  progress: number;
  dueDate: string | null;
  createdAt: string;
  completedAt: string | null;
  creatorId: string;
  assigneeId: string | null;
  company: { id: string; name: string };
  assignee: {
    id: string;
    firstName: string;
    lastName: string;
    avatar: string | null;
  } | null;
  creator: {
    id: string;
    firstName: string;
    lastName: string;
    avatar: string | null;
  };
  updates: Array<{
    id: string;
    content: string;
    progress: number | null;
    createdAt: string;
    author: {
      id: string;
      firstName: string;
      lastName: string;
      avatar: string | null;
    };
  }>;
  attachments: Array<{
    id: string;
    fileName: string;
    fileUrl: string;
    fileSize: number;
    mimeType: string;
    createdAt: string;
  }>;
}

interface UserOption {
  id: string;
  firstName: string;
  lastName: string;
}

interface UsersResponse {
  data: UserOption[];
}

function fmtShort(iso: string | null): string {
  if (!iso) return '—';
  return new Date(iso).toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}

function fmtFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function personName(p: { firstName: string; lastName: string }): string {
  return `${p.firstName} ${p.lastName}`.trim();
}

function StatusBadge({ status }: { status: string }) {
  const s = STATUS_TAG[status] ?? STATUS_TAG.PENDING;
  return (
    <span
      className={cn(
        'inline-flex items-center justify-center rounded-full px-2.5 py-1 font-inter text-xs font-normal',
        s.bg,
        s.text,
      )}
    >
      {s.label}
    </span>
  );
}

function PriorityBadge({ priority }: { priority: string }) {
  const p = PRIORITY_TAG[priority] ?? PRIORITY_TAG.MEDIUM;
  return (
    <span
      className={cn(
        'inline-flex items-center justify-center rounded-full px-2.5 py-1 font-inter text-xs font-normal',
        p.bg,
        p.text,
      )}
    >
      {p.label}
    </span>
  );
}

/** Mobile task header — soft pills (layout ref: title, status, priority, Due: on canvas) */
const HERO_STATUS_TONE: Record<string, string> = {
  PENDING: 'bg-[#EFEFF0] text-[#52525B] dark:bg-[#27272A] dark:text-[#E4E4E7]',
  IN_PROGRESS:
    'bg-[#F5F1EA] text-[#57534E] dark:bg-[#292524] dark:text-[#E7E5E4]',
  REVIEW: 'bg-[#EDE9FE] text-[#5B21B6] dark:bg-[#3730A3]/40 dark:text-[#DDD6FE]',
  DELAYED: 'bg-[#FFE8DB] text-[#9A3412] dark:bg-[#431407] dark:text-[#FDBA74]',
  COMPLETED: 'bg-[#DCFCE7] text-[#166534] dark:bg-[#14532D] dark:text-[#BBF7D0]',
};

const HERO_PRIORITY_TONE: Record<string, string> = {
  LOW: 'bg-[#DCFCE7] text-[#166534] dark:bg-[#14532D] dark:text-[#BBF7D0]',
  MEDIUM: 'bg-[#F4F4F5] text-[#52525B] dark:bg-[#27272A] dark:text-[#E4E4E7]',
  HIGH: 'bg-[#FFE8D6] text-[#C2410C] dark:bg-[#431407] dark:text-[#FDBA74]',
  CRITICAL: 'bg-[#FEE2E2] text-[#991B1B] dark:bg-[#450A0A] dark:text-[#FECACA]',
};

function MobileHeroStatusPill({ status }: { status: string }) {
  const s = STATUS_TAG[status] ?? STATUS_TAG.PENDING;
  return (
    <span
      className={cn(
        'inline-flex items-center rounded-full px-2.5 py-1 font-inter text-[13px] font-medium leading-none',
        HERO_STATUS_TONE[status] ?? HERO_STATUS_TONE.PENDING,
      )}
    >
      {s.label}
    </span>
  );
}

function MobileHeroPriorityPill({ priority }: { priority: string }) {
  const p = PRIORITY_TAG[priority] ?? PRIORITY_TAG.MEDIUM;
  return (
    <span
      className={cn(
        'inline-flex items-center rounded-full px-2.5 py-1 font-inter text-[13px] font-medium leading-none',
        HERO_PRIORITY_TONE[priority] ?? HERO_PRIORITY_TONE.MEDIUM,
      )}
    >
      {p.label}
    </span>
  );
}

function AvatarCircle({
  user,
  className,
}: {
  user: { firstName: string; lastName: string; avatar: string | null };
  className?: string;
}) {
  const name = personName(user);
  return (
    <Avatar className={cn('h-9 w-9 shrink-0', className)}>
      <AvatarImage src={user.avatar ?? undefined} alt="" />
      <AvatarFallback>{getInitials(name)}</AvatarFallback>
    </Avatar>
  );
}

export default function TaskDetailPage() {
  const params = useParams();
  const router = useRouter();
  const queryClient = useQueryClient();
  const taskId = params.id as string;
  const user = useAuthStore((s) => s.user);

  const [focusField, setFocusField] = useState<EditFocus>(null);
  const [titleDraft, setTitleDraft] = useState('');
  const [descriptionDraft, setDescriptionDraft] = useState('');
  const [dueDraft, setDueDraft] = useState('');
  const [progressDraft, setProgressDraft] = useState(0);
  const [comment, setComment] = useState('');
  const [deleteOpen, setDeleteOpen] = useState(false);

  const attachmentFileInputRef = useRef<HTMLInputElement>(null);

  const titleDesktopTextareaRef = useRef<HTMLTextAreaElement>(null);
  const titleMobileTextareaRef = useRef<HTMLTextAreaElement>(null);
  const descriptionTextareaRef = useRef<HTMLTextAreaElement>(null);
  const titleSelectionRef = useRef<{ start: number; end: number } | null>(
    null,
  );
  const descriptionSelectionRef = useRef<{ start: number; end: number } | null>(
    null,
  );

  /** Controlled textareas lose caret after re-render; restore selection after each commit. */
  useLayoutEffect(() => {
    if (focusField !== 'title') {
      titleSelectionRef.current = null;
      return;
    }
    const isLg =
      typeof window !== 'undefined' &&
      window.matchMedia('(min-width: 1024px)').matches;
    const el = isLg ?
        titleDesktopTextareaRef.current
      : titleMobileTextareaRef.current;
    if (!el) return;
    if (document.activeElement !== el) {
      el.focus();
    }
    const saved = titleSelectionRef.current;
    if (saved) {
      const start = Math.min(saved.start, el.value.length);
      const end = Math.min(saved.end, el.value.length);
      el.setSelectionRange(start, end);
    } else {
      const len = el.value.length;
      el.setSelectionRange(len, len);
      titleSelectionRef.current = { start: len, end: len };
    }
  }, [focusField, titleDraft]);

  useLayoutEffect(() => {
    if (focusField !== 'description') {
      descriptionSelectionRef.current = null;
      return;
    }
    const el = descriptionTextareaRef.current;
    if (!el) return;
    if (document.activeElement !== el) {
      el.focus();
    }
    const saved = descriptionSelectionRef.current;
    if (saved) {
      const start = Math.min(saved.start, el.value.length);
      const end = Math.min(saved.end, el.value.length);
      el.setSelectionRange(start, end);
    } else {
      const len = el.value.length;
      el.setSelectionRange(len, len);
      descriptionSelectionRef.current = { start: len, end: len };
    }
  }, [focusField, descriptionDraft]);

  const taskQuery = useQuery({
    queryKey: ['task', taskId],
    queryFn: () => api.get<TaskDetail>(`/tasks/${taskId}`),
    enabled: !!taskId,
  });

  const task = taskQuery.data;

  const fullEdit = useMemo(() => {
    if (!task || !user) return false;
    if (user.role === 'ADMIN' || user.role === 'SUPER_ADMIN') return true;
    if (user.role !== 'ASSOCIATE') return true;
    return task.creatorId === user.id;
  }, [task, user]);

  const limitedEdit = useMemo(() => {
    if (!task || !user) return false;
    if (fullEdit) return false;
    return user.role === 'ASSOCIATE' && task.creatorId !== user.id;
  }, [task, user, fullEdit]);

  const { data: usersData, isLoading: usersLoading } = useQuery({
    queryKey: ['team-members', task?.company?.id],
    queryFn: () =>
      api.get<UsersResponse>('/users/team-members', {
        companyId: task!.company.id,
      }),
    enabled: !!task?.company?.id && fullEdit,
  });

  const canComment = !!task && !!user;

  const canDelete = useMemo(() => {
    if (!task || !user) return false;
    if (user.role === 'SUPER_ADMIN' || user.role === 'ADMIN') return true;
    return task.creatorId === user.id;
  }, [task, user]);

  const canDeleteAttachment = useMemo(() => {
    if (!task || !user) return false;
    if (user.role === 'SUPER_ADMIN' || user.role === 'ADMIN') return true;
    if (user.role === 'MANAGER') return true;
    return task.creatorId === user.id;
  }, [task, user]);

  const saveTaskMutation = useMutation({
    mutationFn: (body: Record<string, unknown>) => api.put(`/tasks/${taskId}`, body),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['task', taskId] });
      queryClient.invalidateQueries({ queryKey: ['tasks'] });
    },
    onError: (e: Error) => toast.error(e.message || 'Update failed'),
  });

  const commentMutation = useMutation({
    mutationFn: (content: string) =>
      api.post(`/tasks/${taskId}/comments`, { content }),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['task', taskId] });
      await queryClient.invalidateQueries({ queryKey: ['tasks'] });
      setComment('');
      toast.success('Comment added');
    },
    onError: (e: Error) => toast.error(e.message || 'Failed to add comment'),
  });

  const deleteCommentMutation = useMutation({
    mutationFn: (commentId: string) =>
      api.delete(`/tasks/${taskId}/comments/${commentId}`),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['task', taskId] });
      await queryClient.invalidateQueries({ queryKey: ['tasks'] });
      toast.success('Comment removed');
    },
    onError: (e: Error) =>
      toast.error(e.message || 'Could not delete comment'),
  });

  const deleteMutation = useMutation({
    mutationFn: () => api.delete(`/tasks/${taskId}`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['tasks'] });
      toast.success('Task deleted');
      router.replace('/dashboard/tasks');
    },
    onError: (e: Error) => toast.error(e.message || 'Delete failed'),
  });

  const uploadAttachmentMutation = useMutation({
    mutationFn: (file: File) => {
      const fd = new FormData();
      fd.append('file', file);
      return api.postMultipart<TaskDetail['attachments'][number]>(
        `/tasks/${taskId}/attachments`,
        fd,
      );
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['task', taskId] });
      queryClient.invalidateQueries({ queryKey: ['tasks'] });
      toast.success('Attachment uploaded');
    },
    onError: (e: Error) => toast.error(e.message || 'Upload failed'),
  });

  const deleteAttachmentMutation = useMutation({
    mutationFn: (attachmentId: string) =>
      api.delete(`/tasks/${taskId}/attachments/${attachmentId}`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['task', taskId] });
      queryClient.invalidateQueries({ queryKey: ['tasks'] });
      toast.success('Attachment removed');
    },
    onError: (e: Error) => toast.error(e.message || 'Could not remove attachment'),
  });

  const downloadAttachment = async (att: TaskDetail['attachments'][number]) => {
    try {
      const blob = await api.downloadBlob(att.fileUrl);
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = att.fileName;
      a.rel = 'noopener';
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : 'Download failed');
    }
  };

  const submitComment = () => {
    const c = comment.trim();
    if (c.length < 1) return;
    commentMutation.mutate(c);
  };

  const userCanDeleteComment = (c: TaskDetail['updates'][number]) => {
    if (!user || !task) return false;
    if (user.role === 'SUPER_ADMIN' || user.role === 'ADMIN') return true;
    if (task.creatorId === user.id) return true;
    return c.author.id === user.id;
  };

  const commentsChrono = useMemo(() => {
    if (!task?.updates?.length) return [];
    return [...task.updates].sort(
      (a, b) =>
        new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime(),
    );
  }, [task?.updates]);

  if (taskQuery.isLoading) {
    return (
      <div className="flex flex-1 items-center justify-center py-24">
        <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
      </div>
    );
  }

  if (taskQuery.isError || !task) {
    return (
      <div className="flex flex-col items-center justify-center gap-4 py-24">
        <CheckSquare className="h-12 w-12 text-muted-foreground" />
        <p className="font-inter text-sm text-muted-foreground">Task not found</p>
        <Button variant="outline" asChild>
          <Link href="/dashboard/tasks">Back to Tasks</Link>
        </Button>
      </div>
    );
  }

  const showEditControls = fullEdit || limitedEdit;

  const detailRows = (
    <>
      {/* Column 1 */}
      <div className="flex flex-col gap-3 lg:gap-4">
        <DetailRow
          label="Organization"
          value={
            <Link
              href={`/dashboard/companies/${task.company.id}`}
              className="font-inter text-[13px] font-medium text-[#E8941A] underline-offset-2 hover:underline dark:text-[#F5A623]"
            >
              {task.company.name}
            </Link>
          }
        />
        <DetailRow
          label="Created By"
          value={
            <div className="flex items-center gap-2">
              <AvatarCircle user={task.creator} />
              <span className="font-inter text-[13px] font-medium text-[#111111] dark:text-white">
                {personName(task.creator)}
              </span>
            </div>
          }
        />
        <DetailRow
          label="Assigned To"
          value={
            <button
              type="button"
              disabled={!fullEdit}
              onClick={() => {
                if (!fullEdit) return;
                setFocusField('assignee');
              }}
              className={cn(
                'flex min-w-0 max-w-full items-center justify-end gap-2 text-right',
                fullEdit &&
                  'cursor-pointer rounded-md py-0.5 outline-none ring-offset-2 hover:bg-black/[0.04] focus-visible:ring-2 focus-visible:ring-ring dark:hover:bg-white/[0.06]',
                !fullEdit && 'cursor-default',
              )}
            >
              {task.assignee ? (
                <>
                  <AvatarCircle user={task.assignee} />
                  <span className="font-inter text-[13px] font-medium text-[#111111] dark:text-white">
                    {personName(task.assignee)}
                  </span>
                </>
              ) : (
                <span className="font-inter text-[13px] font-medium text-muted-foreground">
                  {fullEdit ? 'Unassigned' : '—'}
                </span>
              )}
            </button>
          }
          edit={
            focusField === 'assignee' &&
            fullEdit &&
            (usersLoading ? (
              <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
            ) : usersData?.data ? (
              <Select
                open
                onOpenChange={(open) => {
                  if (!open) setFocusField(null);
                }}
                value={task.assigneeId ?? 'none'}
                onValueChange={(v) => {
                  const id = v === 'none' ? null : v;
                  saveTaskMutation.mutate({ assigneeId: id });
                  setFocusField(null);
                }}
              >
                <SelectTrigger className="ml-auto h-9 w-full max-w-[220px] rounded-full border-[#CBCCC9] bg-[#F2F3F0] font-inter text-xs dark:border-[#2E2E2E] dark:bg-[#111111]">
                  <SelectValue placeholder="Unassigned" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">Unassigned</SelectItem>
                  {usersData.data.map((u) => (
                    <SelectItem key={u.id} value={u.id}>
                      {personName(u)}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            ) : null)
          }
        />
      </div>

      {/* Column 2 */}
      <div className="flex flex-col gap-3 lg:gap-4">
        <DetailRow
          label="Created On"
          value={
            <span className="font-inter text-[13px] font-medium text-[#111111] dark:text-white">
              {fmtShort(task.createdAt)}
            </span>
          }
        />
        <DetailRow
          label="Due Date"
          value={
            <button
              type="button"
              disabled={!fullEdit}
              onClick={() => {
                if (!fullEdit) return;
                setDueDraft(task.dueDate ? task.dueDate.slice(0, 10) : '');
                setFocusField('dueDate');
              }}
              className={cn(
                'flex w-full items-center justify-end gap-1.5 font-inter text-[13px] font-medium text-[#111111] dark:text-white',
                fullEdit &&
                  'cursor-pointer rounded-md py-0.5 outline-none ring-offset-2 hover:bg-black/[0.04] focus-visible:ring-2 focus-visible:ring-ring dark:hover:bg-white/[0.06]',
                !fullEdit && 'cursor-default',
              )}
            >
              <Calendar className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />
              {fmtShort(task.dueDate)}
            </button>
          }
          edit={
            focusField === 'dueDate' &&
            fullEdit && (
              <Input
                type="date"
                value={dueDraft}
                onChange={(e) => setDueDraft(e.target.value)}
                onBlur={() => {
                  const next = dueDraft || '';
                  const prev = task.dueDate ? task.dueDate.slice(0, 10) : '';
                  if (next !== prev) {
                    saveTaskMutation.mutate({
                      dueDate: next || null,
                    });
                  }
                  setFocusField(null);
                }}
                autoFocus
                className="ml-auto h-9 w-full max-w-[200px] rounded-full border-[#CBCCC9] bg-[#F2F3F0] font-inter text-xs dark:border-[#2E2E2E] dark:bg-[#111111]"
              />
            )
          }
        />
        <DetailRow
          label="Progress"
          value={
            <button
              type="button"
              disabled={!(fullEdit || limitedEdit)}
              onClick={() => {
                if (!(fullEdit || limitedEdit)) return;
                setProgressDraft(task.progress);
                setFocusField('progress');
              }}
              className={cn(
                'font-inter text-[13px] font-medium tabular-nums text-[#111111] dark:text-white',
                (fullEdit || limitedEdit) &&
                  'cursor-pointer rounded-md px-1 py-0.5 outline-none ring-offset-2 hover:bg-black/[0.04] focus-visible:ring-2 focus-visible:ring-ring dark:hover:bg-white/[0.06]',
              )}
            >
              {task.progress}%
            </button>
          }
          edit={
            focusField === 'progress' &&
            (fullEdit || limitedEdit) && (
              <div
                className="ml-auto flex w-full max-w-[220px] flex-col gap-2 outline-none"
                tabIndex={-1}
                onBlur={(e) => {
                  const rt = e.relatedTarget as Node | null;
                  if (rt && e.currentTarget.contains(rt)) return;
                  if (progressDraft !== task.progress) {
                    saveTaskMutation.mutate({
                      progress: progressDraft,
                    });
                  }
                  setFocusField(null);
                }}
              >
                <input
                  type="range"
                  min={0}
                  max={100}
                  value={progressDraft}
                  onChange={(e) =>
                    setProgressDraft(Number(e.target.value))
                  }
                  className="accent-[#F5A623]"
                />
                <span className="font-inter text-xs tabular-nums text-muted-foreground">
                  {progressDraft}%
                </span>
              </div>
            )
          }
        />
      </div>
    </>
  );

  return (
    <>
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        className="flex w-full min-h-0 flex-col gap-4 lg:gap-6"
      >
        {/* Desktop breadcrumb + actions */}
        <div className="hidden flex-col gap-4 lg:flex">
          <nav className="flex items-center gap-2" aria-label="Breadcrumb">
            <Link
              href="/dashboard/tasks"
              className="font-inter text-[13px] font-normal text-muted-foreground hover:text-foreground"
            >
              Tasks
            </Link>
            <span className="font-inter text-[13px] text-muted-foreground">/</span>
            <span className="line-clamp-1 font-inter text-[13px] font-medium text-foreground">
              {task.title}
            </span>
          </nav>

          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="flex min-w-0 flex-1 flex-col gap-2">
              {focusField === 'title' && fullEdit ? (
                <textarea
                  ref={titleDesktopTextareaRef}
                  value={titleDraft}
                  onChange={(e) => {
                    const el = e.target;
                    titleSelectionRef.current = {
                      start: el.selectionStart ?? 0,
                      end: el.selectionEnd ?? 0,
                    };
                    setTitleDraft(el.value);
                  }}
                  onBlur={() => {
                    const t = titleDraft
                      .replace(/\r?\n/g, ' ')
                      .replace(/\s+/g, ' ')
                      .trim();
                    if (t.length < 3) {
                      toast.error('Title must be at least 3 characters');
                      setTitleDraft(task.title);
                    } else if (t !== task.title) {
                      saveTaskMutation.mutate({ title: t });
                    }
                    setFocusField(null);
                  }}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && !e.shiftKey) {
                      e.preventDefault();
                      (e.target as HTMLTextAreaElement).blur();
                    }
                  }}
                  rows={1}
                  aria-label="Task title"
                  className="box-border max-w-2xl min-h-0 min-w-0 w-full resize-none rounded-none border-0 bg-transparent px-0 pb-[1lh] pt-0 font-inter text-2xl font-bold leading-tight tracking-tight text-[#111111] shadow-none outline-none ring-0 ring-offset-0 [field-sizing:content] placeholder:text-muted-foreground focus:border-0 focus:outline-none focus:ring-0 focus:shadow-none focus-visible:border-0 focus-visible:outline-none focus-visible:ring-0 focus-visible:ring-offset-0 focus-visible:shadow-none dark:text-white"
                />
              ) : (
                <h1
                  role={fullEdit ? 'button' : undefined}
                  tabIndex={fullEdit ? 0 : undefined}
                  onClick={() => {
                    if (!fullEdit) return;
                    setTitleDraft(task.title);
                    setFocusField('title');
                  }}
                  onKeyDown={(e) => {
                    if (!fullEdit) return;
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      setTitleDraft(task.title);
                      setFocusField('title');
                    }
                  }}
                  className={cn(
                    'min-w-0 max-w-full select-none break-words font-inter text-2xl font-bold leading-tight tracking-tight text-[#111111] dark:text-white',
                    fullEdit &&
                      'cursor-pointer rounded-none border-0 shadow-none outline-none ring-0 hover:no-underline focus:outline-none focus-visible:outline-none focus-visible:ring-0 focus-visible:ring-offset-0 [-webkit-tap-highlight-color:transparent]',
                  )}
                >
                  {task.title}
                </h1>
              )}
              <div className="flex flex-wrap items-center gap-2">
                {showEditControls ? (
                  <>
                    <Select
                      value={task.status}
                      onValueChange={(v) => {
                        if (v !== task.status) {
                          saveTaskMutation.mutate({
                            status: v,
                          });
                        }
                      }}
                    >
                      <SelectTrigger
                        className={cn(
                          'h-9 min-h-9 w-auto gap-1 rounded-full border-0 px-2.5 py-1 font-inter text-xs font-normal shadow-none outline-none ring-0 ring-offset-0 focus:outline-none focus:ring-0 focus:ring-offset-0 focus-visible:outline-none focus-visible:ring-0 focus-visible:ring-offset-0 [&>svg]:hidden',
                          STATUS_TAG[task.status]?.bg,
                          STATUS_TAG[task.status]?.text,
                        )}
                      >
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {STATUS_ORDER.map((s) => (
                          <SelectItem key={s} value={s}>
                            {STATUS_TAG[s].label}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    {fullEdit ? (
                      <Select
                        value={task.priority}
                        onValueChange={(v) => {
                          if (v !== task.priority) {
                            saveTaskMutation.mutate({
                              priority: v,
                            });
                          }
                        }}
                      >
                        <SelectTrigger
                          className={cn(
                            'h-9 min-h-9 w-auto gap-1 rounded-full border-0 px-2.5 py-1 font-inter text-xs font-normal shadow-none outline-none ring-0 ring-offset-0 focus:outline-none focus:ring-0 focus:ring-offset-0 focus-visible:outline-none focus-visible:ring-0 focus-visible:ring-offset-0 [&>svg]:hidden',
                            PRIORITY_TAG[task.priority]?.bg,
                            PRIORITY_TAG[task.priority]?.text,
                          )}
                        >
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          {PRIORITY_ORDER.map((p) => (
                            <SelectItem key={p} value={p}>
                              {PRIORITY_TAG[p].label}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    ) : (
                      <PriorityBadge priority={task.priority} />
                    )}
                  </>
                ) : (
                  <>
                    <StatusBadge status={task.status} />
                    <PriorityBadge priority={task.priority} />
                  </>
                )}
              </div>
            </div>

            <div className="flex shrink-0 items-center gap-2">
              {canDelete && (
                <Button
                  type="button"
                  variant="destructive"
                  size="icon-lg"
                  className="rounded-full"
                  aria-label="Delete task"
                  onClick={() => setDeleteOpen(true)}
                >
                  <Trash2 className="h-4 w-4" aria-hidden />
                </Button>
              )}
            </div>
          </div>
        </div>

        {/* Scroll region: mobile stacks; desktop flows */}
        <div className="flex flex-col gap-5 pb-6 lg:gap-4 lg:pb-0">
          {/* Mobile — title + meta */}
          <div className="flex w-full items-start gap-3 lg:hidden">
            <div className="flex min-w-0 flex-1 flex-col gap-4">
            {focusField === 'title' && fullEdit ? (
              <textarea
                ref={titleMobileTextareaRef}
                value={titleDraft}
                onChange={(e) => {
                  const el = e.target;
                  titleSelectionRef.current = {
                    start: el.selectionStart ?? 0,
                    end: el.selectionEnd ?? 0,
                  };
                  setTitleDraft(el.value);
                }}
                onBlur={() => {
                  const t = titleDraft
                    .replace(/\r?\n/g, ' ')
                    .replace(/\s+/g, ' ')
                    .trim();
                  if (t.length < 3) {
                    toast.error('Title must be at least 3 characters');
                    setTitleDraft(task.title);
                  } else if (t !== task.title) {
                    saveTaskMutation.mutate({ title: t });
                  }
                  setFocusField(null);
                }}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && !e.shiftKey) {
                    e.preventDefault();
                    (e.target as HTMLTextAreaElement).blur();
                  }
                }}
                rows={1}
                aria-label="Task title"
                className="box-border min-h-0 min-w-0 w-full resize-none rounded-none border-0 bg-transparent px-0 pb-[1lh] pt-0 font-inter text-[22px] font-bold leading-tight tracking-tight text-[#111111] shadow-none outline-none ring-0 ring-offset-0 [field-sizing:content] placeholder:text-muted-foreground focus:border-0 focus:outline-none focus:ring-0 focus:shadow-none focus-visible:border-0 focus-visible:outline-none focus-visible:ring-0 focus-visible:ring-offset-0 focus-visible:shadow-none dark:text-white"
              />
            ) : (
              <h1
                role={fullEdit ? 'button' : undefined}
                tabIndex={fullEdit ? 0 : undefined}
                onClick={() => {
                  if (!fullEdit) return;
                  setTitleDraft(task.title);
                  setFocusField('title');
                }}
                onKeyDown={(e) => {
                  if (!fullEdit) return;
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    setTitleDraft(task.title);
                    setFocusField('title');
                  }
                }}
                className={cn(
                  'min-w-0 max-w-full select-none break-words font-inter text-[22px] font-bold leading-tight tracking-tight text-[#111111] dark:text-white',
                  fullEdit &&
                    'cursor-pointer rounded-none border-0 shadow-none outline-none ring-0 hover:no-underline focus:outline-none focus-visible:outline-none focus-visible:ring-0 focus-visible:ring-offset-0 [-webkit-tap-highlight-color:transparent]',
                )}
              >
                {task.title}
              </h1>
            )}
            <div className="flex flex-wrap items-center gap-2.5">
              {showEditControls ? (
                <>
                  <Select
                    value={task.status}
                    onValueChange={(v) => {
                      if (v !== task.status) {
                        saveTaskMutation.mutate({ status: v });
                      }
                    }}
                  >
                    <SelectTrigger
                      className={cn(
                        'h-8 min-h-8 w-auto gap-1 rounded-full border-0 px-2.5 py-1 font-inter text-[13px] font-medium leading-none shadow-none outline-none ring-0 ring-offset-0 focus:outline-none focus:ring-0 focus:ring-offset-0 focus-visible:outline-none focus-visible:ring-0 focus-visible:ring-offset-0 [&>svg]:hidden',
                        HERO_STATUS_TONE[task.status] ?? HERO_STATUS_TONE.PENDING,
                      )}
                    >
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {STATUS_ORDER.map((s) => (
                        <SelectItem key={s} value={s}>
                          {STATUS_TAG[s].label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  {fullEdit ? (
                    <Select
                      value={task.priority}
                      onValueChange={(v) => {
                        if (v !== task.priority) {
                          saveTaskMutation.mutate({
                            priority: v,
                          });
                        }
                      }}
                    >
                      <SelectTrigger
                        className={cn(
                          'h-8 min-h-8 w-auto gap-1 rounded-full border-0 px-2.5 py-1 font-inter text-[13px] font-medium leading-none shadow-none outline-none ring-0 ring-offset-0 focus:outline-none focus:ring-0 focus:ring-offset-0 focus-visible:outline-none focus-visible:ring-0 focus-visible:ring-offset-0 [&>svg]:hidden',
                          HERO_PRIORITY_TONE[task.priority] ??
                            HERO_PRIORITY_TONE.MEDIUM,
                        )}
                      >
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {PRIORITY_ORDER.map((p) => (
                          <SelectItem key={p} value={p}>
                            {PRIORITY_TAG[p].label}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  ) : (
                    <MobileHeroPriorityPill priority={task.priority} />
                  )}
                </>
              ) : (
                <>
                  <MobileHeroStatusPill status={task.status} />
                  <MobileHeroPriorityPill priority={task.priority} />
                </>
              )}
            </div>
            </div>
            {canDelete && (
              <Button
                type="button"
                variant="destructive"
                size="icon-lg"
                className="shrink-0 rounded-full"
                aria-label="Delete task"
                onClick={() => setDeleteOpen(true)}
              >
                <Trash2 className="h-4 w-4" aria-hidden />
              </Button>
            )}
          </div>

          <div className="grid grid-cols-1 gap-5 lg:grid-cols-2 lg:items-stretch lg:gap-6">
          {/* Description + Attachments (single card) */}
          <section
            className={cn(
              CARD,
              'min-w-0 flex h-full min-h-0 flex-col gap-3 max-lg:rounded-xl max-lg:p-4',
            )}
          >
            <div className="flex min-h-0 flex-1 flex-col gap-2.5">
            <h2 className="min-w-0 w-full shrink-0 break-words font-inter text-sm font-semibold leading-snug text-[#111111] dark:text-white">
              Description
            </h2>
            <div className="flex min-h-0 flex-1 flex-col">
            {focusField === 'description' && fullEdit ? (
              <textarea
                ref={descriptionTextareaRef}
                value={descriptionDraft}
                onChange={(e) => {
                  const el = e.target;
                  const caret = el.selectionStart ?? 0;
                  descriptionSelectionRef.current = {
                    start: caret,
                    end: el.selectionEnd ?? 0,
                  };
                  setDescriptionDraft(el.value);
                }}
                onSelect={(e) => {
                  const el = e.target as HTMLTextAreaElement;
                  const caret = el.selectionStart ?? 0;
                  descriptionSelectionRef.current = {
                    start: caret,
                    end: el.selectionEnd ?? 0,
                  };
                }}
                onKeyUp={(e) => {
                  const el = e.currentTarget;
                  const caret = el.selectionStart ?? 0;
                  descriptionSelectionRef.current = {
                    start: caret,
                    end: el.selectionEnd ?? 0,
                  };
                }}
                onBlur={() => {
                  const normalizedDraft = descriptionDraft.replace(/\r\n/g, '\n');
                  const trimmed = normalizedDraft.trim();
                  const next = trimmed.length > 0 ? trimmed : null;
                  const prevNormalized =
                    task.description?.replace(/\r\n/g, '\n').trim() ?? '';
                  const prev =
                    prevNormalized.length > 0 ? prevNormalized : null;
                  if (next !== prev) {
                    saveTaskMutation.mutate({
                      description: next,
                    });
                  }
                  setFocusField(null);
                }}
                rows={1}
                aria-label="Description"
                className="box-border min-h-[7.5rem] min-w-0 w-full flex-1 resize-none whitespace-pre-wrap rounded-none border-0 bg-transparent px-0 pb-[1lh] pt-0 text-left font-inter text-[13px] font-normal leading-relaxed text-[#666666] shadow-none outline-none ring-0 ring-offset-0 [field-sizing:content] focus:border-0 focus:outline-none focus:ring-0 focus-visible:border-0 focus-visible:outline-none focus-visible:ring-0 focus-visible:ring-offset-0 dark:text-[#B8B9B6] lg:min-h-0"
              />
            ) : (
              <p
                role={fullEdit ? 'button' : undefined}
                tabIndex={fullEdit ? 0 : undefined}
                onClick={() => {
                  if (!fullEdit) return;
                  setDescriptionDraft(task.description ?? '');
                  setFocusField('description');
                }}
                onKeyDown={(e) => {
                  if (!fullEdit) return;
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    setDescriptionDraft(task.description ?? '');
                    setFocusField('description');
                  }
                }}
                className={cn(
                  'min-w-0 max-w-full flex-1 whitespace-pre-wrap text-left font-inter text-[13px] font-normal leading-relaxed break-words text-[#666666] dark:text-[#B8B9B6]',
                  fullEdit &&
                    'cursor-pointer rounded-none border-0 p-0 shadow-none outline-none outline-0 ring-0 ring-offset-0 focus:border-0 focus:shadow-none focus:outline-none focus:ring-0 focus-visible:border-0 focus-visible:shadow-none focus-visible:outline-none focus-visible:ring-0 focus-visible:ring-offset-0 [-webkit-tap-highlight-color:transparent]',
                )}
              >
                {task.description?.trim()
                  ? task.description
                  : 'No description provided.'}
              </p>
            )}
            </div>
            </div>

            <div className="shrink-0">
              <div className="flex items-center justify-between gap-2">
                <h2 className="font-inter text-sm font-semibold text-[#111111] dark:text-white">
                  Attachments
                </h2>
                <input
                  ref={attachmentFileInputRef}
                  type="file"
                  className="sr-only"
                  accept="*/*"
                  tabIndex={-1}
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    e.target.value = '';
                    if (file) uploadAttachmentMutation.mutate(file);
                  }}
                />
                <Button
                  type="button"
                  size="sm"
                  className="h-9 rounded-full px-4 font-inter text-sm font-semibold"
                  disabled={uploadAttachmentMutation.isPending}
                  onClick={() => attachmentFileInputRef.current?.click()}
                >
                  {uploadAttachmentMutation.isPending ? (
                    <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
                  ) : (
                    '+ New'
                  )}
                </Button>
              </div>
              {task.attachments.length === 0 ? (
                <p className="mt-3 rounded-lg border border-dashed border-[#CBCCC9] py-6 text-center font-inter text-xs text-[#666666] dark:border-[#2E2E2E] dark:text-[#B8B9B6]">
                  No attachments yet
                </p>
              ) : (
                <ul className="mt-3 flex flex-col gap-2">
                  {task.attachments.map((att) => (
                    <li
                      key={att.id}
                      className="flex items-center justify-between gap-3 rounded-lg border border-[#CBCCC9] bg-[#FAFAFA] px-3 py-2 dark:border-[#2E2E2E] dark:bg-[#141414]"
                    >
                      <div className="flex min-w-0 items-center gap-2">
                        <Paperclip className="h-4 w-4 shrink-0 text-muted-foreground" />
                        <button
                          type="button"
                          onClick={() => downloadAttachment(att)}
                          className="min-w-0 truncate text-left font-inter text-[13px] font-medium text-[#111111] underline-offset-2 hover:underline dark:text-white"
                        >
                          {att.fileName}
                        </button>
                      </div>
                      <div className="flex shrink-0 items-center gap-0.5">
                        <span className="mr-1 font-inter text-[11px] text-[#666666] dark:text-[#B8B9B6]">
                          {fmtFileSize(att.fileSize)}
                        </span>
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          className="h-8 w-8 shrink-0 text-muted-foreground hover:text-foreground"
                          aria-label={`Download ${att.fileName}`}
                          onClick={() => downloadAttachment(att)}
                        >
                          <Download className="h-4 w-4" />
                        </Button>
                        {canDeleteAttachment ? (
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon"
                            className="h-8 w-8 shrink-0 text-muted-foreground hover:text-destructive"
                            disabled={deleteAttachmentMutation.isPending}
                            aria-label={`Remove ${att.fileName}`}
                            onClick={() => deleteAttachmentMutation.mutate(att.id)}
                          >
                            <Trash2 className="h-4 w-4" />
                          </Button>
                        ) : null}
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </section>

          {/* Details */}
          <section className={cn(CARD, 'flex h-full min-h-0 flex-col gap-3')}>
            <h2 className="shrink-0 font-inter text-sm font-semibold text-[#111111] dark:text-white">
              Details
            </h2>
            <div className="grid min-h-0 flex-1 grid-cols-1 gap-3">
              {detailRows}
            </div>
          </section>
          </div>

          {/* Comments */}
          <section className={cn(CARD, 'flex flex-col gap-3')}>
            <h2 className="font-inter text-sm font-semibold text-[#111111] dark:text-white">
              Comments
            </h2>
            {commentsChrono.length === 0 ? (
              <p className="rounded-lg border border-dashed border-[#CBCCC9] py-6 text-center font-inter text-xs text-[#666666] dark:border-[#2E2E2E] dark:text-[#B8B9B6]">
                No comments yet
              </p>
            ) : (
              <ul className="flex flex-col gap-3 border-b border-[#CBCCC9] pb-3 dark:border-[#2E2E2E]">
                {commentsChrono.map((c) => (
                  <li key={c.id} className="flex gap-3">
                    <AvatarCircle user={c.author} className="h-8 w-8" />
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
                          <span className="font-inter text-xs font-semibold text-[#111111] dark:text-white">
                            {personName(c.author)}
                          </span>
                          <span className="font-inter text-[10px] text-[#666666] dark:text-[#B8B9B6]">
                            {formatRelativeTime(c.createdAt)}
                          </span>
                        </div>
                        {userCanDeleteComment(c) ? (
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon"
                            className="-mr-1 -mt-0.5 h-8 w-8 shrink-0 text-muted-foreground hover:text-destructive"
                            aria-label={`Delete comment`}
                            disabled={deleteCommentMutation.isPending}
                            onClick={() => deleteCommentMutation.mutate(c.id)}
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </Button>
                        ) : null}
                      </div>
                      <p className="mt-1 font-inter text-xs font-normal leading-relaxed text-[#666666] dark:text-[#B8B9B6]">
                        {c.content}
                      </p>
                    </div>
                  </li>
                ))}
              </ul>
            )}

            {canComment && (
              <div className="flex flex-col gap-2 pt-2">
                <Label htmlFor="task-comment" className="sr-only">
                  Add a comment
                </Label>
                <Textarea
                  id="task-comment"
                  value={comment}
                  onChange={(e) => setComment(e.target.value)}
                  placeholder="Write a comment…"
                  rows={3}
                  className="resize-none rounded-lg border-[#CBCCC9] bg-white font-inter text-[13px] text-[#111111] dark:border-[#2E2E2E] dark:bg-[#1A1A1A] dark:text-white"
                />
                <div className="flex justify-end">
                  <Button
                    type="button"
                    size="sm"
                    className="rounded-full"
                    onClick={submitComment}
                    disabled={
                      commentMutation.isPending ||
                      deleteCommentMutation.isPending ||
                      !comment.trim()
                    }
                  >
                    {commentMutation.isPending ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      'Post'
                    )}
                  </Button>
                </div>
              </div>
            )}
          </section>
        </div>
      </motion.div>

      <AlertDialog open={deleteOpen} onOpenChange={setDeleteOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete task</AlertDialogTitle>
            <AlertDialogDescription>
              Delete <strong>{task.title}</strong>? This cannot be undone.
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
    </>
  );
}

function DetailRow({
  label,
  value,
  edit,
  className,
}: {
  label: string;
  value: ReactNode;
  edit?: ReactNode;
  className?: string;
}) {
  const content =
    edit !== undefined && edit !== null && edit !== false ? edit : value;

  return (
    <div
      className={cn(
        'flex min-h-9 shrink-0 flex-row items-center justify-between gap-3 py-0.5',
        className,
      )}
    >
      <span className="shrink-0 font-inter text-xs font-normal leading-none text-[#666666] dark:text-[#B8B9B6]">
        {label}
      </span>
      <div className="flex min-w-0 flex-1 items-center justify-end text-right">
        {content}
      </div>
    </div>
  );
}
