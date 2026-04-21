'use client';

import { useState, useLayoutEffect } from 'react';
import { createPortal } from 'react-dom';
import { useRouter } from 'next/navigation';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Plus, Loader2, CheckSquare, X } from 'lucide-react';
import {
  DndContext,
  DragOverlay,
  closestCorners,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
  DragStartEvent,
  DragEndEvent,
} from '@dnd-kit/core';
import { SortableContext, useSortable, verticalListSortingStrategy } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { useDroppable } from '@dnd-kit/core';
import { toast } from 'sonner';

import { Button } from '@/components/ui/button';
import { Input, InputGroup } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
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

interface Task {
  id: string;
  title: string;
  description: string | null;
  status: 'PENDING' | 'IN_PROGRESS' | 'REVIEW' | 'COMPLETED' | 'DELAYED';
  priority: 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL';
  progress: number;
  dueDate: string | null;
  createdAt: string;
  completedAt: string | null;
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
  };
  editedBy: {
    id: string;
    firstName: string;
    lastName: string;
  } | null;
  company: {
    id: string;
    name: string;
    code: string;
  };
}

interface TasksResponse {
  data: Task[];
  meta: { total: number; page: number; limit: number };
}

interface User {
  id: string;
  firstName: string;
  lastName: string;
  email: string;
}

interface UsersResponse { data: User[] }
interface Company { id: string; name: string; code: string }
interface CompaniesResponse { data: Company[] }

interface TaskFormData {
  title: string;
  description: string;
  priority: string;
  dueDate: string;
  assigneeId: string;
  companyId: string;
  status?: string;
  progress?: number;
  tags?: string;
}

type TaskUpdatePayload = Partial<Omit<TaskFormData, 'assigneeId'>> & {
  assigneeId?: string | null;
};

/* ────────────────────────── Design tokens ─────────────────────────── */

const COLUMN_DOT: Record<string, string> = {
  PENDING: 'bg-muted-foreground',
  IN_PROGRESS: 'bg-[#F5A623]',
  REVIEW: 'bg-[#8B5CF6]',
  DELAYED: 'bg-[#EF4444]',
  COMPLETED: 'bg-[#5DAE3B]',
};

const PRIORITY_TAG: Record<string, { bg: string; text: string; label: string }> = {
  LOW:      { bg: 'bg-success',  text: 'text-success-foreground',  label: 'Low' },
  MEDIUM:   { bg: 'bg-secondary', text: 'text-secondary-foreground', label: 'Medium' },
  HIGH:     { bg: 'bg-warning',  text: 'text-warning-foreground',  label: 'High' },
  CRITICAL: { bg: 'bg-destructive/15', text: 'text-destructive', label: 'Critical' },
};

const STATUS_TAG: Record<string, { bg: string; text: string; label: string }> = {
  PENDING:     { bg: 'bg-secondary', text: 'text-secondary-foreground', label: 'To Do' },
  IN_PROGRESS: { bg: 'bg-warning',  text: 'text-warning-foreground',  label: 'Working' },
  REVIEW:      { bg: 'bg-info',     text: 'text-info-foreground',     label: 'Review' },
  DELAYED:     { bg: 'bg-warning',  text: 'text-warning-foreground',  label: 'Delayed' },
  COMPLETED:   { bg: 'bg-success',  text: 'text-success-foreground',  label: 'Done' },
};

const PRIORITY_STYLE = PRIORITY_TAG;
const STATUS_LABEL = STATUS_TAG;

const kanbanColumns = [
  { id: 'PENDING',     title: 'To Do' },
  { id: 'IN_PROGRESS', title: 'In Progress' },
  { id: 'REVIEW',      title: 'Review' },
  { id: 'DELAYED',     title: 'Delayed' },
  { id: 'COMPLETED',   title: 'Done' },
] as const;

/* ──────────────────────────── Component ──────────────────────────── */

export default function TasksPage() {
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [priorityFilter, setPriorityFilter] = useState<string>('all');
  const [companyFilter, setCompanyFilter] = useState<string>('all');
  const [taskViewFilter, setTaskViewFilter] = useState<string>('team');
  const [viewMode, setViewMode] = useState<'list' | 'kanban'>('kanban');
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [editingTask, setEditingTask] = useState<Task | null>(null);
  const [mobileTab, setMobileTab] = useState<string>('All');
  const [mobileSubheaderEl, setMobileSubheaderEl] = useState<HTMLElement | null>(null);

  useLayoutEffect(() => {
    setMobileSubheaderEl(document.getElementById('dashboard-mobile-subheader'));
  }, []);
  const [formData, setFormData] = useState<TaskFormData>({
    title: '', description: '', priority: 'MEDIUM', dueDate: '', assigneeId: '', companyId: '',
  });

  const { user: currentUser } = useAuthStore();
  const queryClient = useQueryClient();
  const router = useRouter();
  const isAssociate = currentUser?.role === 'ASSOCIATE';
  const isManager = currentUser?.role === 'MANAGER';
  const isAdmin = currentUser?.role === 'ADMIN';
  const isSuperAdmin = currentUser?.role === 'SUPER_ADMIN';
  const canAssignToOthers = !isAssociate;
  const canSelectCompany = isAdmin || isSuperAdmin;
  const showTaskViewFilter = isAssociate || isManager;

  /* ── Queries ── */
  const tasksQueryKey = ['tasks', search, statusFilter, priorityFilter, companyFilter] as const;

  const { data, isLoading } = useQuery({
    queryKey: tasksQueryKey,
    queryFn: () =>
      api.get<TasksResponse>('/tasks', {
        search,
        status: statusFilter !== 'all' ? statusFilter : undefined,
        priority: priorityFilter !== 'all' ? priorityFilter : undefined,
        companyId: companyFilter !== 'all' ? companyFilter : undefined,
        limit: 100,
      }),
  });

  const { data: companiesData } = useQuery({
    queryKey: ['companies'],
    queryFn: () => api.get<CompaniesResponse>('/companies', { limit: 100 }),
    enabled: canSelectCompany,
  });

  const { data: usersData } = useQuery({
    queryKey: ['team-members', formData.companyId],
    queryFn: () => api.get<UsersResponse>('/users/team-members', {
      companyId: formData.companyId || undefined,
    }),
    enabled: canAssignToOthers,
  });

  /* ── Mutations ── */
  const createMutation = useMutation({
    mutationFn: (d: TaskFormData) => api.post('/tasks', d),
    onSuccess: () => { queryClient.invalidateQueries({ queryKey: ['tasks'] }); toast.success('Task created'); handleCloseDialog(); },
    onError: (e: Error) => { toast.error(e.message || 'Failed to create task'); },
  });

  const updateMutation = useMutation({
    mutationFn: ({ id, data: d }: { id: string; data: TaskUpdatePayload }) => api.put(`/tasks/${id}`, d),
    onSuccess: (_d, { id }) => {
      queryClient.invalidateQueries({ queryKey: ['tasks'] });
      queryClient.invalidateQueries({ queryKey: ['task', id] });
      toast.success('Task updated');
      handleCloseDialog();
    },
    onError: (e: Error) => { toast.error(e.message || 'Failed to update task'); },
  });

  const updateStatusMutation = useMutation({
    mutationFn: ({ id, status }: { id: string; status: string }) =>
      api.put<Task>(`/tasks/${id}`, { status }),
    onMutate: async ({ id, status }) => {
      await queryClient.cancelQueries({ queryKey: tasksQueryKey, exact: true });
      const previous = queryClient.getQueryData<TasksResponse>(tasksQueryKey);
      queryClient.setQueryData<TasksResponse>(tasksQueryKey, old => {
        if (!old?.data) return old;
        return {
          ...old,
          data: old.data.map(t => (t.id === id ? { ...t, status: status as Task['status'] } : t)),
        };
      });
      queryClient.setQueryData<Task | undefined>(['task', id], old =>
        old ? { ...old, status: status as Task['status'] } : old,
      );
      return { previous };
    },
    onError: (e: Error, { id }, ctx) => {
      if (ctx?.previous) queryClient.setQueryData(tasksQueryKey, ctx.previous);
      queryClient.invalidateQueries({ queryKey: ['task', id] });
      toast.error(e.message || 'Failed to update status');
    },
    onSuccess: (updated, { id }) => {
      if (updated && typeof updated === 'object' && 'status' in updated) {
        const u = updated as Task;
        queryClient.setQueryData<TasksResponse>(tasksQueryKey, old => {
          if (!old?.data) return old;
          return {
            ...old,
            data: old.data.map(t =>
              t.id === id
                ? {
                    ...t,
                    status: u.status,
                    progress: u.progress ?? t.progress,
                    completedAt: u.completedAt ?? t.completedAt,
                  }
                : t,
            ),
          };
        });
      }
      queryClient.setQueryData<Task | undefined>(['task', id], old => {
        if (!old || !updated || typeof updated !== 'object' || !('status' in updated)) return old;
        const u = updated as Task;
        return { ...old, status: u.status, progress: u.progress ?? old.progress, completedAt: u.completedAt ?? old.completedAt };
      });
      queryClient.invalidateQueries({ queryKey: ['tasks'] });
      queryClient.invalidateQueries({ queryKey: ['task', id] });
      toast.success('Status updated');
    },
  });

  /* ── Handlers ── */
  const handleOpenCreate = () => {
    setEditingTask(null);
    setFormData({ title: '', description: '', priority: 'MEDIUM', dueDate: '', assigneeId: '', companyId: '', tags: '' });
    setIsDialogOpen(true);
  };

  const handleOpenEdit = (task: Task) => {
    setEditingTask(task);
    setFormData({
      title: task.title, description: task.description || '', priority: task.priority,
      dueDate: task.dueDate ? task.dueDate.split('T')[0] : '', assigneeId: task.assignee?.id || '',
      companyId: '', status: task.status, progress: task.progress, tags: '',
    });
    setIsDialogOpen(true);
  };

  const handleCloseDialog = () => {
    setIsDialogOpen(false); setEditingTask(null);
    setFormData({ title: '', description: '', priority: 'MEDIUM', dueDate: '', assigneeId: '', companyId: '', tags: '' });
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (editingTask) {
      const d: TaskUpdatePayload = {
        title: formData.title, description: formData.description || undefined, priority: formData.priority,
        dueDate: formData.dueDate || undefined,
        assigneeId: formData.assigneeId && formData.assigneeId !== '_none' ? formData.assigneeId : null,
        status: formData.status, progress: formData.progress,
      };
      updateMutation.mutate({ id: editingTask.id, data: d });
    } else {
      const assignee =
        formData.assigneeId && formData.assigneeId !== '_none' ?
          formData.assigneeId
        : undefined;
      createMutation.mutate({
        title: formData.title,
        description: formData.description || '',
        priority: formData.priority,
        dueDate: formData.dueDate || '',
        companyId: canSelectCompany && formData.companyId ? formData.companyId : '',
        ...(assignee ? { assigneeId: assignee } : {}),
      } as TaskFormData);
    }
  };

  /* ── Helpers ── */
  const getTasksByStatus = (status: string) => tasks.filter(t => t.status === status);

  const fmtDate = (s: string) => new Date(s).toLocaleDateString('en-US', { month: 'short', day: '2-digit' });

  const allTasks = data?.data || [];
  const tasks = showTaskViewFilter && taskViewFilter === 'my'
    ? allTasks.filter(t => t.assignee?.id === currentUser?.id) : allTasks;
  const visibleColumns = kanbanColumns;

  const isSubmitting = createMutation.isPending || updateMutation.isPending;

  /* ── DnD ── */
  const [activeTask, setActiveTask] = useState<Task | null>(null);
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 8 } }),
    useSensor(KeyboardSensor),
  );
  const handleDragStart = (e: DragStartEvent) => { setActiveTask(tasks.find(t => t.id === e.active.id) || null); };
  const handleDragEnd = (e: DragEndEvent) => {
    const { active, over } = e;
    setActiveTask(null);
    if (!over) return;
    const taskId = active.id as string;
    let targetLane = over.id as string;
    const valid = ['PENDING', 'IN_PROGRESS', 'REVIEW', 'COMPLETED', 'DELAYED'];
    if (!valid.includes(targetLane)) {
      const ot = tasks.find(t => t.id === targetLane);
      if (ot) targetLane = ot.status;
      else return;
    }
    const task = tasks.find(t => t.id === taskId);
    if (!task) return;
    if (task.status === targetLane) return;
    updateStatusMutation.mutate({ id: taskId, status: targetLane });
  };

  /* ── Mobile filter tabs ── */
  const mobileTabs = ['All', 'Working', 'Review', 'Delayed', 'Done'];
  const mobileStatusMap: Record<string, string | null> = {
    All: null, Working: 'IN_PROGRESS', Review: 'REVIEW', Delayed: 'DELAYED', Done: 'COMPLETED',
  };

  const getMobileFilteredTasks = () => {
    const status = mobileStatusMap[mobileTab];
    if (!status) return tasks;
    return tasks.filter(t => t.status === status);
  };

  const getMobileGroupedTasks = () => {
    const filtered = getMobileFilteredTasks();
    const groups: { label: string; status: string; tasks: Task[] }[] = [];
    const working = filtered.filter(t => t.status === 'IN_PROGRESS');
    const review = filtered.filter(t => t.status === 'REVIEW');
    const delayed = filtered.filter(t => t.status === 'DELAYED');
    const completed = filtered.filter(t => t.status === 'COMPLETED');
    const pending = filtered.filter(t => t.status === 'PENDING');
    if (working.length) groups.push({ label: 'WORKING', status: 'IN_PROGRESS', tasks: working });
    if (review.length) groups.push({ label: 'REVIEW', status: 'REVIEW', tasks: review });
    if (delayed.length) groups.push({ label: 'DELAYED', status: 'DELAYED', tasks: delayed });
    if (completed.length) groups.push({ label: 'COMPLETED', status: 'COMPLETED', tasks: completed });
    if (pending.length) groups.push({ label: 'TO DO', status: 'PENDING', tasks: pending });
    return groups;
  };

  /* ────────────────── Subcomponents ────────────────── */

  const PriorityTag = ({ priority, size = 'sm' }: { priority: string; size?: 'sm' | 'md' }) => {
    const s = PRIORITY_TAG[priority] || PRIORITY_TAG.MEDIUM;
    return (
      <span className={cn(
        'inline-flex items-center justify-center rounded-full font-inter font-normal whitespace-nowrap',
        size === 'md' ? 'px-2 py-1 text-sm' : 'px-2 py-0.5 text-xs',
        s.bg, s.text,
      )}>
        {s.label}
      </span>
    );
  };

  const StatusTag = ({ status, size = 'sm' }: { status: string; size?: 'sm' | 'md' }) => {
    const s = STATUS_TAG[status] || STATUS_TAG.PENDING;
    return (
      <span className={cn(
        'inline-flex items-center justify-center rounded-full font-inter font-normal whitespace-nowrap',
        size === 'md' ? 'px-2 py-1 text-sm' : 'px-2 py-0.5 text-xs',
        s.bg, s.text,
      )}>
        {s.label}
      </span>
    );
  };

  /* ── Kanban card (web) ── */
  const KanbanCard = ({ task }: { task: Task }) => {
    const done = task.status === 'COMPLETED';
    const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id: task.id });
    const style = { transform: CSS.Transform.toString(transform), transition, opacity: isDragging ? 0.5 : done ? 0.7 : 1 };

    return (
      <div
        ref={setNodeRef} style={style} {...attributes} {...listeners}
        onClick={() => { if (!isDragging) router.push(`/dashboard/tasks/${task.id}`); }}
        className={cn(
          'rounded-lg border border-border bg-card p-3.5 flex flex-col gap-2.5 cursor-grab active:cursor-grabbing touch-none transition-shadow hover:shadow-md',
          isDragging && 'shadow-lg ring-2 ring-primary',
        )}
      >
        <p className="font-inter text-[13px] font-semibold text-foreground leading-5">{task.title}</p>
        <div className="flex items-center gap-1.5 text-[11px] font-inter text-muted-foreground">
          <span>{task.company.name}</span>
          <span>·</span>
          <span>
            {task.dueDate ? fmtDate(task.dueDate) : fmtDate(task.createdAt)}
          </span>
        </div>
        <div className="flex items-center justify-between">
          <PriorityTag priority={task.priority} />
          <span className="font-inter text-[11px] text-muted-foreground">
            {task.assignee ? `${task.assignee.firstName} ${task.assignee.lastName[0]}.` : ''}
          </span>
        </div>
      </div>
    );
  };

  const CardOverlay = ({ task }: { task: Task }) => (
    <div className={cn(
      'rounded-lg border border-border bg-card p-3.5 shadow-xl ring-2 ring-primary cursor-grabbing',
    )}>
      <p className="font-inter text-[13px] font-semibold text-foreground">{task.title}</p>
    </div>
  );

  const DroppableCol = ({ col, taskCount, children }: { col: typeof kanbanColumns[number]; taskCount: number; children: React.ReactNode }) => {
    const { setNodeRef, isOver } = useDroppable({ id: col.id });
    return (
      <div ref={setNodeRef} className={cn(
        'flex flex-col rounded-lg p-3 min-w-[200px] flex-1',
        'bg-[var(--col-bg)]',
        isOver && 'ring-2 ring-primary/20',
      )} style={{ '--col-bg': 'color-mix(in srgb, var(--tw-shadow-color, hsl(var(--secondary))) 50%, transparent)' } as React.CSSProperties}>
        <div className="flex items-center justify-between mb-3">
          <div className="flex items-center gap-2">
            <div className={cn('h-2.5 w-2.5 rounded-full', COLUMN_DOT[col.id])} />
            <span className="font-inter text-sm font-semibold text-foreground">{col.title}</span>
          </div>
          <span className="flex items-center justify-center h-6 w-6 rounded-full bg-border text-muted-foreground font-inter text-xs font-medium">
            {taskCount}
          </span>
        </div>
        <div className="flex flex-col gap-2.5 flex-1 min-h-[120px]">
          {children}
        </div>
      </div>
    );
  };

  /* ── Mobile card ── */
  const MobileTaskCard = ({ task }: { task: Task }) => (
      <div
        onClick={() => router.push(`/dashboard/tasks/${task.id}`)}
        className="rounded-lg border border-border bg-card p-3.5 flex flex-col gap-2 cursor-pointer"
      >
        <div className="flex items-center justify-between gap-2">
          <p className="font-inter text-sm font-semibold text-foreground flex-1 truncate">{task.title}</p>
          <StatusTag status={task.status} />
        </div>
        <div className="flex items-center justify-between text-[11px] font-inter text-muted-foreground">
          <span>{task.company.name} · {task.assignee ? `${task.assignee.firstName} ${task.assignee.lastName[0]}.` : ''}</span>
          <span>
            {task.dueDate ? fmtDate(task.dueDate) : fmtDate(task.createdAt)}
          </span>
        </div>
      </div>
  );

  /* ────────────────────────── Render ────────────────────────── */
  const mobileFilterBar =
    mobileSubheaderEl &&
    createPortal(
      <div className="border-b border-border/50 bg-background px-5 py-3">
        <div
          role="tablist"
          aria-label="Filter tasks by status"
          className="flex h-10 w-full items-stretch gap-0.5 rounded-full border border-border/60 bg-secondary p-1 dark:border-border/40 dark:bg-muted"
        >
          {mobileTabs.map(t => (
            <button
              key={t}
              type="button"
              role="tab"
              aria-selected={mobileTab === t}
              onClick={() => setMobileTab(t)}
              className={cn(
                'flex min-w-0 flex-1 items-center justify-center rounded-full px-1 text-center font-inter text-[13px] font-medium leading-tight transition-colors sm:px-2 sm:text-sm',
                mobileTab === t
                  ? 'bg-card text-foreground shadow-[0_1px_3px_rgba(0,0,0,0.1)] dark:bg-[#0a0a0a] dark:text-white dark:shadow-none'
                  : 'bg-transparent text-muted-foreground hover:text-foreground/80',
              )}
            >
              {t}
            </button>
          ))}
        </div>
      </div>,
      mobileSubheaderEl,
    );

  return (
    <>
      {mobileFilterBar}
      <div className="flex min-h-0 flex-col gap-6 max-lg:pb-20">
      {/* ── Desktop toolbar ── */}
      <div className="hidden lg:flex items-center gap-3">
        {/* Tabs: Kanban / List — Pencil Tab Item/Active & Tab Item/Inactive */}
        <div className="flex items-center gap-3">
          <button
            onClick={() => setViewMode('kanban')}
            className={cn(
              'rounded-full px-3 py-1.5 font-geist text-sm font-medium transition-all',
              viewMode === 'kanban'
                ? 'bg-background text-foreground shadow-[0_1px_3.5px_-1px_rgba(0,0,0,0.06)]'
                : 'text-muted-foreground',
            )}
          >
            Kanban
          </button>
          <button
            onClick={() => setViewMode('list')}
            className={cn(
              'rounded-full px-3 py-1.5 font-geist text-sm font-medium transition-all',
              viewMode === 'list'
                ? 'bg-background text-foreground shadow-[0_1px_3.5px_-1px_rgba(0,0,0,0.06)]'
                : 'text-muted-foreground',
            )}
          >
            List
          </button>
        </div>

        {/* Filter buttons — always visible, gap-2 (8px) */}
        <div className="flex items-center gap-2">
          <Button variant="outline" onClick={() => setTaskViewFilter(taskViewFilter === 'my' ? 'team' : 'my')}>
            {taskViewFilter === 'my' ? 'My Tasks' : 'All Employees'}  ▾
          </Button>
          {canSelectCompany ? (
            <Select value={companyFilter} onValueChange={setCompanyFilter}>
              <SelectTrigger className="h-10 w-auto min-w-[170px]">
                <SelectValue placeholder="All Organizations" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Organizations</SelectItem>
                {companiesData?.data?.map(c => <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>)}
              </SelectContent>
            </Select>
          ) : (
            <Button variant="outline">
              All Organizations  ▾
            </Button>
          )}
          <Button variant="outline">
            Sprint 14  ▾
          </Button>
        </div>

        <div className="flex-1" />

        <Button onClick={handleOpenCreate}>
          + New Task
        </Button>
      </div>

      {/* ── Content ── */}
      {isLoading ? (
        <div className="flex gap-4 flex-1">
          {[...Array(5)].map((_, i) => <Skeleton key={i} className="flex-1 min-h-[300px] rounded-lg" />)}
        </div>
      ) : (
        <>
          {/* Desktop Kanban */}
          {viewMode === 'kanban' && (
            <div className="hidden lg:flex gap-4 flex-1 overflow-x-auto">
              <DndContext sensors={sensors} collisionDetection={closestCorners} onDragStart={handleDragStart} onDragEnd={handleDragEnd}>
                {visibleColumns.map(col => {
                  const colTasks = getTasksByStatus(col.id);
                  return (
                    <DroppableCol key={col.id} col={col} taskCount={colTasks.length}>
                      <SortableContext items={colTasks.map(t => t.id)} strategy={verticalListSortingStrategy}>
                        {colTasks.length === 0 ? (
                          <div className="flex items-center justify-center h-20 text-xs text-muted-foreground">No tasks</div>
                        ) : (
                          colTasks.map(t => <KanbanCard key={t.id} task={t} />)
                        )}
                      </SortableContext>
                    </DroppableCol>
                  );
                })}
                <DragOverlay>{activeTask && <CardOverlay task={activeTask} />}</DragOverlay>
              </DndContext>
            </div>
          )}

          {/* Desktop List — Pencil table layout */}
          {viewMode === 'list' && (
            <div className="hidden lg:flex flex-col gap-2.5 rounded-lg bg-secondary p-3">
              {/* Header row */}
              <div className="flex items-center rounded-lg bg-secondary px-3.5 py-3">
                <span className="flex-1 px-3 font-inter text-[13px] font-semibold text-muted-foreground">Task</span>
                <span className="w-[130px] px-3 font-inter text-[13px] font-semibold text-muted-foreground">Organization</span>
                <span className="w-[120px] px-3 font-inter text-[13px] font-semibold text-muted-foreground">Assigned To</span>
                <span className="w-[110px] px-3 font-inter text-[13px] font-semibold text-muted-foreground">Created By</span>
                <span className="w-[90px] px-3 font-inter text-[13px] font-semibold text-muted-foreground">Due Date</span>
                <span className="w-[80px] px-3 font-inter text-[13px] font-semibold text-muted-foreground">Priority</span>
                <span className="w-[90px] px-3 font-inter text-[13px] font-semibold text-muted-foreground">Status</span>
              </div>

              {tasks.length === 0 ? (
                <div className="flex flex-col items-center justify-center py-20 rounded-lg bg-card border border-border">
                  <CheckSquare className="h-10 w-10 text-muted-foreground mb-3" />
                  <p className="font-inter text-sm text-muted-foreground">No tasks found</p>
                </div>
              ) : (
                tasks.map(task => (
                    <div
                      key={task.id}
                      onClick={() => router.push(`/dashboard/tasks/${task.id}`)}
                      className="flex items-center rounded-lg border border-border bg-card px-3.5 py-2.5 cursor-pointer hover:shadow-md transition-shadow"
                    >
                      <div className="flex-1 px-3 min-w-0">
                        <p className="font-inter text-[13px] text-foreground truncate">{task.title}</p>
                      </div>
                      <div className="w-[130px] px-3">
                        <p className="font-inter text-[13px] text-muted-foreground truncate">{task.company.name}</p>
                      </div>
                      <div className="w-[120px] px-3">
                        <p className="font-inter text-[13px] text-muted-foreground truncate">
                          {task.assignee ? `${task.assignee.firstName} ${task.assignee.lastName[0]}.` : '—'}
                        </p>
                      </div>
                      <div className="w-[110px] px-3">
                        <p className="font-inter text-[13px] text-muted-foreground truncate">
                          {`${task.creator.firstName} ${task.creator.lastName[0]}.`}
                        </p>
                      </div>
                      <div className="w-[90px] px-3">
                        <p className="font-inter text-[13px] text-muted-foreground">
                          {task.dueDate ? fmtDate(task.dueDate) : '—'}
                        </p>
                      </div>
                      <div className="w-[80px] px-3">
                        <PriorityTag priority={task.priority} size="md" />
                      </div>
                      <div className="w-[90px] px-3">
                        <StatusTag status={task.status} size="md" />
                      </div>
                    </div>
                  ))
              )}
            </div>
          )}

          {/* Mobile list (grouped) */}
          <div className="flex flex-col gap-4 pb-5 lg:hidden">
            {getMobileGroupedTasks().length === 0 ? (
              <div className="flex flex-col items-center justify-center py-20">
                <CheckSquare className="h-10 w-10 text-muted-foreground mb-3" />
                <p className="font-inter text-sm text-muted-foreground">No tasks found</p>
              </div>
            ) : (
              getMobileGroupedTasks().map(group => (
                <div key={group.label} className="flex flex-col gap-2">
                  <div className="flex items-center gap-2 px-1">
                    <div className={cn('h-2 w-2 rounded-full', COLUMN_DOT[group.status] || 'bg-muted-foreground')} />
                    <span className="font-inter text-[11px] font-semibold tracking-wider text-muted-foreground uppercase">
                      {group.label}
                    </span>
                  </div>
                  {group.tasks.map(t => <MobileTaskCard key={t.id} task={t} />)}
                </div>
              ))
            )}
          </div>
        </>
      )}

      {/* Mobile FAB */}
      <button
        onClick={handleOpenCreate}
        className="fixed bottom-[80px] right-[24px] z-40 flex items-center gap-1.5 rounded-full bg-primary px-4 py-3 text-primary-foreground shadow-lg lg:hidden"
      >
        <Plus className="h-4 w-4" strokeWidth={2.5} />
        <span className="font-inter text-sm font-semibold">New</span>
      </button>

      {/* ── Side Panel (New / Edit Task) ── */}
      {/* Desktop: fixed right panel matching Pencil — 420px, card bg, left border, shadow */}
      <div
        className={cn(
          'fixed inset-y-0 right-0 z-40 hidden lg:flex w-[420px] flex-col bg-card border-l border-border shadow-[-8px_0_40px_rgba(0,0,0,0.17)] transition-transform duration-300 ease-in-out',
          isDialogOpen ? 'translate-x-0' : 'translate-x-full',
        )}
      >
        <form onSubmit={handleSubmit} className="flex flex-col gap-5 h-full px-7 py-6 overflow-y-auto">
          {/* Header */}
          <div className="flex items-center justify-between">
            <h2 className="font-geist text-lg font-semibold text-foreground">
              {editingTask ? 'Edit Task' : 'New Task'}
            </h2>
            <button type="button" onClick={handleCloseDialog} className="text-muted-foreground hover:text-foreground transition-colors">
              <X className="h-5 w-5" />
            </button>
          </div>

          {/* Fields */}
          <div className="flex flex-col gap-3.5 flex-1">
            <InputGroup label="Task Title">
              <Input
                value={formData.title}
                onChange={e => setFormData({ ...formData, title: e.target.value })}
                placeholder="Enter task title..."
                required
              />
            </InputGroup>

            <TextareaGroup label="Description">
              <Textarea
                value={formData.description}
                onChange={e => setFormData({ ...formData, description: e.target.value })}
                placeholder="Describe the task..."
                rows={3}
              />
            </TextareaGroup>

            {/* Assigned To + Created By row */}
            <div className="grid grid-cols-2 gap-3">
              {canAssignToOthers ? (
                <div className="flex flex-col gap-1.5">
                  <Label className="font-inter text-sm">Assigned To</Label>
                  <Select
                    value={formData.assigneeId}
                    onValueChange={v => setFormData({ ...formData, assigneeId: v })}
                    disabled={canSelectCompany && !formData.companyId && !editingTask}
                  >
                    <SelectTrigger>
                      <SelectValue placeholder={canSelectCompany && !formData.companyId && !editingTask ? 'Select company first' : 'Select employee...'} />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="_none">Unassigned</SelectItem>
                      {usersData?.data?.map(u => (
                        <SelectItem key={u.id} value={u.id}>{u.firstName} {u.lastName}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              ) : (
                <div className="flex flex-col gap-1.5">
                  <Label className="font-inter text-sm">Assigned To</Label>
                  <Input
                    value={currentUser ? `${currentUser.firstName} ${currentUser.lastName}` : ''}
                    disabled
                  />
                </div>
              )}
              <InputGroup label="Created By">
                <Input
                  value={editingTask
                    ? `${editingTask.creator.firstName} ${editingTask.creator.lastName}`
                    : currentUser ? `${currentUser.firstName} ${currentUser.lastName}` : ''
                  }
                  disabled
                />
              </InputGroup>
            </div>

            {/* Organization */}
            {canSelectCompany && !editingTask && (
              <div className="flex flex-col gap-1.5">
                <Label className="font-inter text-sm">Organization</Label>
                <Select value={formData.companyId} onValueChange={v => setFormData({ ...formData, companyId: v, assigneeId: '' })}>
                  <SelectTrigger>
                    <SelectValue placeholder="Select organization..." />
                  </SelectTrigger>
                  <SelectContent>
                    {companiesData?.data?.map(c => (
                      <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            )}

            {/* Due Date + Status row */}
            <div className="grid grid-cols-2 gap-3">
              <div className="flex flex-col gap-1.5">
                <Label className="font-inter text-sm">Due Date</Label>
                <Input
                  type="date"
                  value={formData.dueDate}
                  onChange={e => setFormData({ ...formData, dueDate: e.target.value })}
                />
              </div>
              <div className="flex flex-col gap-1.5">
                <Label className="font-inter text-sm">Status</Label>
                <Select
                  value={editingTask ? formData.status : 'PENDING'}
                  onValueChange={v => setFormData({ ...formData, status: v })}
                  disabled={!editingTask}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Backlog" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="PENDING">To Do</SelectItem>
                    <SelectItem value="IN_PROGRESS">In Progress</SelectItem>
                    <SelectItem value="REVIEW">Review</SelectItem>
                    <SelectItem value="DELAYED">Delayed</SelectItem>
                    <SelectItem value="COMPLETED">Done</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>

            {/* Priority */}
            <div className="flex flex-col gap-1.5">
              <Label className="font-inter text-sm">Priority</Label>
              <Select value={formData.priority} onValueChange={v => setFormData({ ...formData, priority: v })}>
                <SelectTrigger>
                  <SelectValue placeholder="Medium" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="LOW">Low</SelectItem>
                  <SelectItem value="MEDIUM">Medium</SelectItem>
                  <SelectItem value="HIGH">High</SelectItem>
                  <SelectItem value="CRITICAL">Critical</SelectItem>
                </SelectContent>
              </Select>
            </div>

            {/* Tags (text input) */}
            <InputGroup label="Tags">
              <Input
                value={formData.tags ?? ''}
                onChange={e => setFormData({ ...formData, tags: e.target.value })}
                placeholder="Backend, Frontend, Design..."
              />
            </InputGroup>

            {/* Progress (edit mode only) */}
            {editingTask && (
              <div className="flex flex-col gap-1.5">
                <Label className="font-inter text-sm">Progress ({formData.progress || 0}%)</Label>
                <Input
                  type="range"
                  min="0"
                  max="100"
                  value={formData.progress || 0}
                  onChange={e => setFormData({ ...formData, progress: parseInt(e.target.value) })}
                  className="rounded-none border-none px-0 focus-visible:ring-0"
                />
              </div>
            )}
          </div>

          {/* Footer buttons */}
          <div className="flex items-center justify-end gap-3">
            <Button type="button" variant="outline" size="lg" onClick={handleCloseDialog}>
              Cancel
            </Button>
            <Button type="submit" size="lg" disabled={isSubmitting}>
              {isSubmitting && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              {editingTask ? 'Update Task' : 'Create Task'}
            </Button>
          </div>
        </form>
      </div>

      {/* Mobile: full-screen slide-up panel */}
      <div
        className={cn(
          'fixed inset-0 z-50 flex lg:hidden flex-col bg-card transition-transform duration-300 ease-in-out',
          isDialogOpen ? 'translate-y-0' : 'translate-y-full',
        )}
      >
        {/* Mobile top bar */}
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-border">
          <button type="button" onClick={handleCloseDialog} className="text-muted-foreground hover:text-foreground transition-colors">
            <X className="h-5 w-5" />
          </button>
          <h2 className="font-geist text-lg font-semibold text-foreground">
            {editingTask ? 'Edit Task' : 'New Task'}
          </h2>
          <div className="w-5" />
        </div>

        <form
          onSubmit={handleSubmit}
          className="flex flex-1 flex-col gap-4 overflow-y-auto px-5 py-5 pb-[max(1.25rem,env(safe-area-inset-bottom,0px))]"
        >
          <InputGroup label="Task Title">
            <Input
              value={formData.title}
              onChange={e => setFormData({ ...formData, title: e.target.value })}
              placeholder="Enter task title..."
              required
            />
          </InputGroup>

          <TextareaGroup label="Description">
            <Textarea
              value={formData.description}
              onChange={e => setFormData({ ...formData, description: e.target.value })}
              placeholder="Describe the task..."
              rows={3}
            />
          </TextareaGroup>

          {canAssignToOthers ? (
            <div className="flex flex-col gap-1.5">
              <Label className="font-inter text-sm">Assigned To</Label>
              <Select
                value={formData.assigneeId}
                onValueChange={v => setFormData({ ...formData, assigneeId: v })}
                disabled={canSelectCompany && !formData.companyId && !editingTask}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Select employee..." />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="_none">Unassigned</SelectItem>
                  {usersData?.data?.map(u => (
                    <SelectItem key={u.id} value={u.id}>{u.firstName} {u.lastName}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          ) : (
            <InputGroup label="Assigned To">
              <Input value={currentUser ? `${currentUser.firstName} ${currentUser.lastName}` : ''} disabled />
            </InputGroup>
          )}

          {canSelectCompany && !editingTask && (
            <div className="flex flex-col gap-1.5">
              <Label className="font-inter text-sm">Organization</Label>
              <Select value={formData.companyId} onValueChange={v => setFormData({ ...formData, companyId: v, assigneeId: '' })}>
                <SelectTrigger>
                  <SelectValue placeholder="Select organization..." />
                </SelectTrigger>
                <SelectContent>
                  {companiesData?.data?.map(c => (
                    <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          )}

          <div className="flex flex-col gap-1.5">
            <Label className="font-inter text-sm">Due Date</Label>
            <Input
              type="date"
              value={formData.dueDate}
              onChange={e => setFormData({ ...formData, dueDate: e.target.value })}
            />
          </div>

          <div className="flex flex-col gap-1.5">
            <Label className="font-inter text-sm">Status</Label>
            <Select
              value={editingTask ? formData.status : 'PENDING'}
              onValueChange={v => setFormData({ ...formData, status: v })}
              disabled={!editingTask}
            >
              <SelectTrigger>
                <SelectValue placeholder="Backlog" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="PENDING">To Do</SelectItem>
                <SelectItem value="IN_PROGRESS">In Progress</SelectItem>
                <SelectItem value="REVIEW">Review</SelectItem>
                <SelectItem value="DELAYED">Delayed</SelectItem>
                <SelectItem value="COMPLETED">Done</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <div className="flex flex-col gap-1.5">
            <Label className="font-inter text-sm">Priority</Label>
            <Select value={formData.priority} onValueChange={v => setFormData({ ...formData, priority: v })}>
              <SelectTrigger>
                <SelectValue placeholder="Medium" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="LOW">Low</SelectItem>
                <SelectItem value="MEDIUM">Medium</SelectItem>
                <SelectItem value="HIGH">High</SelectItem>
                <SelectItem value="CRITICAL">Critical</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <InputGroup label="Tags">
            <Input
              value={formData.tags ?? ''}
              onChange={e => setFormData({ ...formData, tags: e.target.value })}
              placeholder="Backend, Frontend, Design..."
            />
          </InputGroup>

          {editingTask && (
            <div className="flex flex-col gap-1.5">
              <Label className="font-inter text-sm">Progress ({formData.progress || 0}%)</Label>
              <Input
                type="range"
                min="0"
                max="100"
                value={formData.progress || 0}
                onChange={e => setFormData({ ...formData, progress: parseInt(e.target.value) })}
                className="rounded-none border-none px-0 focus-visible:ring-0"
              />
            </div>
          )}

          <div className="flex-1" />

          <div className="flex items-center justify-end gap-3 pb-2">
            <Button type="button" variant="outline" size="lg" onClick={handleCloseDialog}>
              Cancel
            </Button>
            <Button type="submit" size="lg" disabled={isSubmitting}>
              {isSubmitting && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              {editingTask ? 'Update Task' : 'Create Task'}
            </Button>
          </div>
        </form>
      </div>

      {/* Backdrop overlay when panel is open */}
      {isDialogOpen && (
        <div
          className="fixed inset-0 z-30 hidden lg:block bg-black/20"
          onClick={handleCloseDialog}
        />
      )}
    </div>
    </>
  );
}
