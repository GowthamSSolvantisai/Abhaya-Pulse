'use client';

import { useEffect, useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Building2,
  ChevronDown,
  ChevronRight,
  Loader2,
  Pencil,
  Plus,
  Trash2,
  X,
  ArrowLeft,
} from 'lucide-react';
import { toast } from 'sonner';

import { Button } from '@/components/ui/button';
import { InputGroup } from '@/components/ui/input';
import { Checkbox } from '@/components/ui/checkbox';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';
import { SearchBox } from '@/components/ui/search-box';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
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
import { getInitials, cn } from '@/lib/utils';
import { useAuthStore } from '@/store/auth-store';

interface User {
  id: string;
  email: string;
  firstName: string;
  lastName: string;
  avatar: string | null;
  phone: string | null;
  role: 'SUPER_ADMIN' | 'ADMIN' | 'MANAGER' | 'ASSOCIATE';
  isActive: boolean;
  createdAt: string;
  company: {
    id: string;
    name: string;
    code: string;
  } | null;
  teamMembership: {
    id: string;
    name: string;
  } | null;
  managedTeam: {
    id: string;
    name: string;
  } | null;
}

interface Company {
  id: string;
  name: string;
  code: string;
  isActive: boolean;
}

interface UsersResponse {
  data: User[];
  meta: {
    total: number;
    page: number;
    limit: number;
  };
}

interface CompaniesResponse {
  data: Company[];
}

interface UserFormData {
  firstName: string;
  lastName: string;
  email: string;
  password: string;
  phone: string;
  whatsapp: string;
  role: string;
  companyId: string;
  teamId: string;
}

interface TeamsListResponse {
  data: { id: string; name: string }[];
}

const roleLabels: Record<string, string> = {
  SUPER_ADMIN: 'Super Admin',
  ADMIN: 'Managing Director',
  MANAGER: 'Manager',
  ASSOCIATE: 'Associate',
};

function fullNameFromParts(first: string, last: string) {
  return [first, last].filter(Boolean).join(' ').trim();
}

function parseFullName(full: string): { firstName: string; lastName: string } {
  const t = full.trim();
  const parts = t.split(/\s+/);
  if (parts.length === 0) return { firstName: '', lastName: '' };
  if (parts.length === 1) return { firstName: parts[0], lastName: '' };
  return { firstName: parts[0], lastName: parts.slice(1).join(' ') };
}

function EmployeeStatusBadge({ isActive }: { isActive: boolean }) {
  if (isActive) {
    return (
      <span className="inline-flex items-center justify-center rounded-full bg-success px-2 py-0.5 font-jetbrains-mono text-[11px] font-normal leading-none text-success-foreground">
        Active
      </span>
    );
  }
  return (
    <span className="inline-flex items-center justify-center rounded-full bg-secondary px-2 py-0.5 font-jetbrains-mono text-[11px] font-normal leading-none text-secondary-foreground">
      Inactive
    </span>
  );
}

export default function TeamsPage() {
  const [search, setSearch] = useState('');
  const [selectedCompanyId, setSelectedCompanyId] = useState<string | null>(null);
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingUser, setEditingUser] = useState<User | null>(null);
  const [deleteUser, setDeleteUser] = useState<User | null>(null);
  const [fullNameInput, setFullNameInput] = useState('');
  const [sameAsPhone, setSameAsPhone] = useState(false);
  const [formData, setFormData] = useState<UserFormData>({
    firstName: '',
    lastName: '',
    email: '',
    password: '',
    phone: '',
    whatsapp: '',
    role: 'ASSOCIATE',
    companyId: '',
    teamId: '',
  });

  const { user: currentUser } = useAuthStore();
  const queryClient = useQueryClient();

  const isSuperAdmin = currentUser?.role === 'SUPER_ADMIN';
  const isAdmin = currentUser?.role === 'ADMIN';
  const isManager = currentUser?.role === 'MANAGER';
  const canAdmin = isSuperAdmin || isAdmin;
  const canOnboard = canAdmin || isManager;

  const { data: companiesData, isLoading: companiesLoading } = useQuery({
    queryKey: ['companies', 'active'],
    queryFn: () => api.get<CompaniesResponse>('/companies', { limit: 100, status: 'ACTIVE' }),
  });

  const { data: usersData, isLoading: usersLoading } = useQuery({
    queryKey: ['all-users', search, 'active'],
    queryFn: () => api.get<UsersResponse>('/users', { search, limit: 100, isActive: true }),
  });

  const { data: teamsForCompany } = useQuery({
    queryKey: ['teams', formData.companyId, 'dialog'],
    queryFn: () =>
      api.get<TeamsListResponse>('/teams', {
        companyId: formData.companyId,
        limit: 100,
      }),
    enabled:
      !!formData.companyId &&
      formData.role === 'ASSOCIATE' &&
      (isSuperAdmin || isAdmin || isManager) &&
      isFormOpen,
  });

  const companies = companiesData?.data ?? [];

  useEffect(() => {
    if (!companies.length) return;
    if (!selectedCompanyId || !companies.some((c) => c.id === selectedCompanyId)) {
      setSelectedCompanyId(companies[0].id);
    }
  }, [companies, selectedCompanyId]);

  const createMutation = useMutation({
    mutationFn: (data: UserFormData) => {
      const phoneVal = (data.phone || data.whatsapp || '').trim() || undefined;
      const payload: Record<string, unknown> = {
        firstName: data.firstName,
        lastName: data.lastName,
        email: data.email,
        password: data.password,
        role: data.role,
        companyId: data.companyId || undefined,
        ...(phoneVal ? { phone: phoneVal } : {}),
      };
      if (!isManager && (isSuperAdmin || isAdmin) && data.role === 'ASSOCIATE' && data.teamId) {
        payload.teamId = data.teamId;
      }
      return api.post('/users', payload);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['all-users'] });
      queryClient.invalidateQueries({ queryKey: ['companies'] });
      toast.success('Employee onboarded successfully');
      handleCloseForm();
    },
    onError: (error: Error) => {
      toast.error(error.message || 'Failed to onboard employee');
    },
  });

  const updateMutation = useMutation({
    mutationFn: ({ id, data }: { id: string; data: Record<string, unknown> }) =>
      api.put(`/users/${id}`, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['all-users'] });
      toast.success('Employee updated successfully');
      handleCloseForm();
    },
    onError: (error: Error) => {
      toast.error(error.message || 'Failed to update employee');
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => api.delete(`/users/${id}`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['all-users'] });
      queryClient.invalidateQueries({ queryKey: ['companies'] });
      toast.success('Employee removed successfully');
      setDeleteUser(null);
    },
    onError: (error: Error) => {
      toast.error(error.message || 'Failed to remove employee');
    },
  });

  useEffect(() => {
    if (sameAsPhone) {
      setFormData((prev) => ({ ...prev, whatsapp: prev.phone }));
    }
  }, [sameAsPhone, formData.phone]);

  const handleOpenCreate = () => {
    setEditingUser(null);
    const defaultCompany =
      (isManager ? currentUser?.companyId : selectedCompanyId) ||
      currentUser?.companyId ||
      companies[0]?.id ||
      '';
    setFullNameInput('');
    setSameAsPhone(false);
    setFormData({
      firstName: '',
      lastName: '',
      email: '',
      password: '',
      phone: '',
      whatsapp: '',
      role: 'ASSOCIATE',
      companyId: defaultCompany || '',
      teamId: '',
    });
    setIsFormOpen(true);
  };

  const handleOpenEdit = (user: User) => {
    setEditingUser(user);
    setFullNameInput(fullNameFromParts(user.firstName, user.lastName));
    setSameAsPhone(false);
    setFormData({
      firstName: user.firstName,
      lastName: user.lastName,
      email: user.email,
      password: '',
      phone: user.phone || '',
      whatsapp: user.phone || '',
      role: user.role,
      companyId: user.company?.id || '',
      teamId: user.teamMembership?.id || '',
    });
    if (user.company?.id) setSelectedCompanyId(user.company.id);
    setIsFormOpen(true);
  };

  const handleCloseForm = () => {
    setIsFormOpen(false);
    setEditingUser(null);
    setFullNameInput('');
    setSameAsPhone(false);
    setFormData({
      firstName: '',
      lastName: '',
      email: '',
      password: '',
      phone: '',
      whatsapp: '',
      role: 'ASSOCIATE',
      companyId: '',
      teamId: '',
    });
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const { firstName, lastName } = parseFullName(fullNameInput);
    if (!firstName.trim() || !lastName.trim()) {
      toast.error('Enter full name (first and last name)');
      return;
    }
    if (!editingUser && !formData.password.trim()) {
      toast.error('Password is required for new employees');
      return;
    }
    const fd = { ...formData, firstName: firstName.trim(), lastName: lastName.trim() };
    if (editingUser) {
      const updatePayload: Record<string, unknown> = {
        firstName: fd.firstName,
        lastName: fd.lastName,
        phone: fd.phone || undefined,
        role: fd.role,
        companyId: fd.companyId || undefined,
      };
      if (!isManager && (isSuperAdmin || isAdmin) && editingUser.role === 'ASSOCIATE') {
        updatePayload.teamId = fd.teamId || '';
      }
      updateMutation.mutate({ id: editingUser.id, data: updatePayload });
    } else {
      createMutation.mutate(fd);
    }
  };

  const getCompanyUsers = (companyId: string) => {
    const companyUsers = usersData?.data?.filter((user) => user.company?.id === companyId) || [];
    const managers = companyUsers.filter((u) => u.role === 'MANAGER');
    const associates = companyUsers.filter((u) => u.role === 'ASSOCIATE');
    const admins = companyUsers.filter((u) => u.role === 'ADMIN' || u.role === 'SUPER_ADMIN');
    return [...admins, ...managers, ...associates];
  };

  const isSubmitting = createMutation.isPending || updateMutation.isPending;
  const isLoading = companiesLoading || usersLoading;

  const selectedCompany = companies.find((c) => c.id === selectedCompanyId);
  const tableUsers = selectedCompany ? getCompanyUsers(selectedCompany.id) : [];

  const formBody = (
    <>
      <div className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto">
        <InputGroup
          label="Full Name"
          id="fullName"
          value={fullNameInput}
          onChange={(e) => {
            setFullNameInput(e.target.value);
            const p = parseFullName(e.target.value);
            setFormData((prev) => ({ ...prev, firstName: p.firstName, lastName: p.lastName }));
          }}
          placeholder="Enter full name"
          required
        />
        <InputGroup
          label="Email Address"
          id="email"
          type="email"
          value={formData.email}
          onChange={(e) => setFormData({ ...formData, email: e.target.value })}
          placeholder="employee@company.com"
          required
          disabled={!!editingUser}
        />
        {!editingUser && (
          <InputGroup
            label="Password"
            id="password"
            type="password"
            value={formData.password}
            onChange={(e) => setFormData({ ...formData, password: e.target.value })}
            placeholder="••••••"
            required
            minLength={6}
          />
        )}
        <div className="flex flex-col gap-1.5">
          <label className="font-geist text-sm font-medium text-foreground">Role / Position</label>
          <Select
            value={formData.role}
            disabled={isManager}
            onValueChange={(value) =>
              setFormData({
                ...formData,
                role: value,
                ...(value !== 'ASSOCIATE' ? { teamId: '' } : {}),
              })
            }
          >
            <SelectTrigger>
              <SelectValue placeholder="Select role..." />
            </SelectTrigger>
            <SelectContent>
              {isSuperAdmin && <SelectItem value="ADMIN">Managing Director</SelectItem>}
              <SelectItem value="MANAGER">Manager</SelectItem>
              <SelectItem value="ASSOCIATE">Associate</SelectItem>
            </SelectContent>
          </Select>
        </div>
        {canAdmin && (
          <div className="flex flex-col gap-1.5">
            <label className="font-geist text-sm font-medium text-foreground">Organization</label>
            <Select
              value={formData.companyId}
              onValueChange={(value) => setFormData({ ...formData, companyId: value, teamId: '' })}
            >
              <SelectTrigger>
                <SelectValue placeholder="Select organization..." />
              </SelectTrigger>
              <SelectContent>
                {companies.map((company) => (
                  <SelectItem key={company.id} value={company.id}>
                    {company.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        )}
        {canAdmin &&
          formData.role === 'ASSOCIATE' &&
          !!formData.companyId && (
            <div className="flex flex-col gap-1.5">
              <label className="font-geist text-sm font-medium text-foreground">Department</label>
              <Select
                value={formData.teamId || '__none__'}
                onValueChange={(value) =>
                  setFormData({
                    ...formData,
                    teamId: value === '__none__' ? '' : value,
                  })
                }
              >
                <SelectTrigger>
                  <SelectValue placeholder="Select department..." />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="__none__">None</SelectItem>
                  {teamsForCompany?.data?.map((team) => (
                    <SelectItem key={team.id} value={team.id}>
                      {team.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          )}
        <InputGroup
          label="Phone Number"
          id="phone"
          type="tel"
          value={formData.phone}
          onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
          placeholder="+91 98765 43210"
        />
        <InputGroup
          label="WhatsApp Number"
          id="whatsapp"
          type="tel"
          value={sameAsPhone ? formData.phone : formData.whatsapp}
          onChange={(e) =>
            !sameAsPhone && setFormData({ ...formData, whatsapp: e.target.value })
          }
          placeholder="+91 98765 43210"
          disabled={sameAsPhone}
        />
        <div className="flex items-center gap-2">
          <Checkbox
            id="same-phone"
            checked={sameAsPhone}
            onCheckedChange={(v) => setSameAsPhone(!!v)}
          />
          <label
            htmlFor="same-phone"
            className="cursor-pointer font-geist text-[13px] font-normal text-muted-foreground"
          >
            Same as Phone Number
          </label>
        </div>
      </div>
      <div className="flex items-center justify-end gap-3 pt-2">
        <Button type="button" variant="outline" size="lg" onClick={handleCloseForm}>
          Cancel
        </Button>
        <Button type="submit" size="lg" disabled={isSubmitting}>
          {isSubmitting && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
          Save Employee
        </Button>
      </div>
    </>
  );

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      className="flex flex-col gap-4 p-4 pb-24 max-lg:pb-28 lg:gap-6 lg:px-8 lg:py-6 lg:pb-8"
    >
      {/* ── Desktop: org tree + employee table (Pencil V2/Teams) ── */}
      <div className="hidden lg:flex gap-6">
        <aside className="flex w-[340px] shrink-0 flex-col overflow-hidden rounded-lg border border-border bg-card">
          <div className="flex items-center border-b border-border px-5 py-4">
            <span className="font-inter text-sm font-semibold text-foreground">Organization Tree</span>
          </div>
          <div className="flex flex-col gap-2 overflow-y-auto px-4 py-3">
            {isLoading ? (
              <div className="flex justify-center py-8">
                <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
              </div>
            ) : (
              companies.map((company) => {
                const companyUsers = getCompanyUsers(company.id);
                const isSelected = selectedCompanyId === company.id;
                const isExpanded = isSelected;
                return (
                  <div key={company.id} className="flex flex-col">
                    <button
                      type="button"
                      onClick={() => setSelectedCompanyId(company.id)}
                      className={cn(
                        'flex w-full items-center gap-2 rounded px-2 py-2.5 text-left transition-colors',
                        /* Pencil org1hdr: fill $T:--input, name + icons $T:--primary when active */
                        isSelected
                          ? 'bg-input ring-1 ring-primary/40'
                          : 'bg-muted/45 text-muted-foreground hover:bg-muted/80 hover:text-foreground dark:bg-input/35 dark:hover:bg-input/60'
                      )}
                    >
                      {isExpanded ? (
                        <ChevronDown
                          className={cn(
                            'h-3.5 w-3.5 shrink-0',
                            isSelected ? 'text-primary' : 'text-muted-foreground'
                          )}
                        />
                      ) : (
                        <ChevronRight
                          className={cn(
                            'h-3.5 w-3.5 shrink-0',
                            isSelected ? 'text-primary' : 'text-muted-foreground'
                          )}
                        />
                      )}
                      <Building2
                        className={cn(
                          'h-3.5 w-3.5 shrink-0',
                          isSelected ? 'text-primary' : 'text-muted-foreground'
                        )}
                      />
                      <span
                        className={cn(
                          'min-w-0 flex-1 truncate font-inter text-[13px] font-semibold',
                          isSelected ? 'text-primary' : 'text-muted-foreground'
                        )}
                      >
                        {company.name}
                      </span>
                    </button>
                    <AnimatePresence initial={false}>
                      {isExpanded && (
                        <motion.div
                          initial={{ height: 0, opacity: 0 }}
                          animate={{ height: 'auto', opacity: 1 }}
                          exit={{ height: 0, opacity: 0 }}
                          className="overflow-hidden"
                        >
                          <div className="flex flex-col gap-1 py-1 pl-9">
                            {companyUsers.map((u) => (
                              <button
                                key={u.id}
                                type="button"
                                onClick={() => setSelectedCompanyId(company.id)}
                                className="flex items-center gap-2.5 rounded py-2 text-left hover:bg-muted/50 dark:hover:bg-muted/25"
                              >
                                <Avatar className="h-7 w-7">
                                  <AvatarFallback className="bg-muted font-inter text-[10px] font-medium text-foreground">
                                    {getInitials(`${u.firstName} ${u.lastName}`)}
                                  </AvatarFallback>
                                </Avatar>
                                <div className="flex min-w-0 flex-col gap-1">
                                  {/* Pencil e1info: name Inter 12/500 $foreground, role Inter 10 muted */}
                                  <span className="font-inter text-xs font-medium text-foreground">
                                    {u.firstName} {u.lastName}
                                  </span>
                                  <span className="font-inter text-[10px] font-normal text-muted-foreground">
                                    {roleLabels[u.role] || u.role}
                                  </span>
                                </div>
                              </button>
                            ))}
                          </div>
                        </motion.div>
                      )}
                    </AnimatePresence>
                  </div>
                );
              })
            )}
          </div>
        </aside>

        <section className="flex min-w-0 flex-1 flex-col gap-5">
          {selectedCompany && (
            <>
              <div className="flex items-start justify-between gap-4">
                <div className="flex flex-col gap-1">
                  <h2 className="font-inter text-lg font-semibold leading-tight text-foreground">
                    {selectedCompany.name} — Employees
                  </h2>
                  <p className="font-inter text-[13px] font-normal text-muted-foreground">
                    {tableUsers.length}{' '}
                    {tableUsers.length === 1 ? 'team member' : 'team members'}
                  </p>
                </div>
                {canOnboard && (
                  <Button size="lg" className="shrink-0" onClick={handleOpenCreate}>
                    + Add Employee
                  </Button>
                )}
              </div>
              <div className="flex flex-col overflow-hidden rounded-lg border border-border bg-card">
                <div className="grid grid-cols-[minmax(0,1fr)_minmax(0,1fr)_120px_100px] gap-2 border-b border-border px-5 py-3">
                  <span className="font-inter text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
                    Employee
                  </span>
                  <span className="font-inter text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
                    Role
                  </span>
                  <span className="font-inter text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
                    Status
                  </span>
                  <span className="font-inter text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
                    Actions
                  </span>
                </div>
                <div className="max-h-[min(560px,calc(100vh-280px))] overflow-y-auto">
                  {tableUsers.length === 0 ? (
                    <p className="px-5 py-10 text-center font-inter text-sm text-muted-foreground">
                      No employees in this organization
                    </p>
                  ) : (
                    tableUsers.map((u) => (
                      <div
                        key={u.id}
                        className="grid grid-cols-[minmax(0,1fr)_minmax(0,1fr)_120px_100px] items-center gap-2 border-b border-border px-5 py-3.5 last:border-b-0"
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <Avatar className="h-7 w-7 shrink-0">
                            <AvatarFallback className="bg-muted font-inter text-[10px] font-medium text-foreground">
                              {getInitials(`${u.firstName} ${u.lastName}`)}
                            </AvatarFallback>
                          </Avatar>
                          <span className="truncate font-inter text-[13px] font-medium text-foreground">
                            {u.firstName} {u.lastName}
                          </span>
                        </div>
                        <span className="truncate font-inter text-[13px] text-foreground">
                          {roleLabels[u.role] || u.role}
                        </span>
                        <div>
                          <EmployeeStatusBadge isActive={u.isActive} />
                        </div>
                        <div className="flex items-center gap-3">
                          {canOnboard && (
                            <>
                              <button
                                type="button"
                                className="text-muted-foreground transition-colors hover:text-foreground"
                                onClick={() => handleOpenEdit(u)}
                                aria-label="Edit"
                              >
                                <Pencil className="h-4 w-4" />
                              </button>
                              <button
                                type="button"
                                className="text-destructive transition-opacity hover:opacity-80"
                                onClick={() => setDeleteUser(u)}
                                aria-label="Delete"
                              >
                                <Trash2 className="h-4 w-4" />
                              </button>
                            </>
                          )}
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </div>
            </>
          )}
        </section>
      </div>

      {/* ── Mobile: search + org cards + FAB (Pencil V2/M-Teams light/dark) ── */}
      <div className="flex flex-col gap-4 lg:hidden">
        <SearchBox
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          onClear={() => setSearch('')}
          placeholder="Search..."
          className="h-11 w-full rounded-full border border-border bg-background px-4 py-0 shadow-none"
        />
        {isLoading ? (
          <div className="flex justify-center py-12">
            <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
          </div>
        ) : (
          <div className="flex flex-col gap-3">
            {companies.map((company) => {
              const companyUsers = getCompanyUsers(company.id);
              const isSelected = selectedCompanyId === company.id;
              const isExpanded = isSelected;
              return (
                <div
                  key={company.id}
                  className={cn(
                    'flex flex-col overflow-hidden rounded-xl border bg-card transition-colors',
                    isSelected ? 'border-primary' : 'border-border',
                  )}
                >
                  <button
                    type="button"
                    onClick={() => setSelectedCompanyId(company.id)}
                    className="flex w-full items-center gap-3 p-4 text-left"
                  >
                    <div
                      className={cn(
                        'flex h-10 w-10 shrink-0 items-center justify-center rounded-[10px]',
                        isSelected ? 'bg-primary' : 'bg-secondary dark:bg-muted',
                      )}
                    >
                      <Building2
                        className={cn(
                          'h-[18px] w-[18px]',
                          isSelected ? 'text-primary-foreground' : 'text-muted-foreground',
                        )}
                      />
                    </div>
                    <div className="flex min-w-0 flex-1 flex-col gap-0.5">
                      <span
                        className={cn(
                          'truncate font-inter text-sm font-semibold',
                          isSelected ? 'text-primary' : 'text-foreground',
                        )}
                      >
                        {company.name}
                      </span>
                      <span className="font-inter text-[11px] font-normal text-muted-foreground">
                        {companyUsers.length} {companyUsers.length === 1 ? 'member' : 'members'}
                      </span>
                    </div>
                    {isExpanded ? (
                      <ChevronDown
                        className={cn(
                          'h-5 w-5 shrink-0',
                          isSelected ? 'text-primary' : 'text-muted-foreground',
                        )}
                      />
                    ) : (
                      <ChevronRight className="h-5 w-5 shrink-0 text-muted-foreground" />
                    )}
                  </button>
                  <AnimatePresence initial={false}>
                    {isExpanded && (
                      <motion.div
                        initial={{ height: 0, opacity: 0 }}
                        animate={{ height: 'auto', opacity: 1 }}
                        exit={{ height: 0, opacity: 0 }}
                        className="overflow-hidden border-t border-border"
                      >
                        <div className="flex flex-col divide-y divide-border px-4 pb-3 pt-0">
                          {companyUsers.map((u) => (
                            <button
                              key={u.id}
                              type="button"
                              disabled={!canOnboard}
                              onClick={() => handleOpenEdit(u)}
                              className={cn(
                                'flex w-full items-center gap-3 py-3 text-left transition-colors',
                                canOnboard
                                  ? 'cursor-pointer hover:bg-muted/60 active:bg-muted/80 dark:hover:bg-muted/25'
                                  : 'cursor-default opacity-80',
                              )}
                            >
                              <Avatar className="h-8 w-8 shrink-0">
                                <AvatarFallback className="bg-muted font-inter text-[10px] font-medium text-foreground">
                                  {getInitials(`${u.firstName} ${u.lastName}`)}
                                </AvatarFallback>
                              </Avatar>
                              <div className="flex min-w-0 flex-1 items-baseline gap-2">
                                <span className="truncate font-inter text-[13px] font-semibold text-foreground">
                                  {u.firstName} {u.lastName}
                                </span>
                                <span className="shrink-0 font-inter text-[11px] font-normal text-muted-foreground">
                                  {roleLabels[u.role] || u.role}
                                </span>
                              </div>
                            </button>
                          ))}
                        </div>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>
              );
            })}
          </div>
        )}
        {canOnboard && (
          <button
            type="button"
            onClick={handleOpenCreate}
            className="fixed bottom-[80px] right-[24px] z-40 flex items-center gap-1.5 rounded-full bg-primary px-4 py-3 text-primary-foreground shadow-lg lg:hidden"
          >
            <Plus className="h-4 w-4" strokeWidth={2.5} />
            <span className="font-inter text-sm font-semibold">New</span>
          </button>
        )}
      </div>

      {/* ── Desktop form overlay (Pencil V2/Teams-NewEmployee) ── */}
      {isFormOpen && (
        <div
          className="fixed inset-0 z-30 hidden bg-black/20 lg:block"
          onClick={handleCloseForm}
          aria-hidden
        />
      )}
      <div
        className={cn(
          'fixed inset-y-0 right-0 z-40 hidden w-[420px] flex-col border-l border-border bg-card transition-transform duration-300 ease-in-out lg:flex',
          isFormOpen ? 'translate-x-0' : 'pointer-events-none translate-x-full'
        )}
      >
        <form onSubmit={handleSubmit} className="flex h-full flex-col gap-6 px-7 py-6">
          <div className="flex items-center justify-between">
            <span className="font-geist text-lg font-semibold text-foreground">
              {editingUser ? 'Edit Employee' : 'Add New Employee'}
            </span>
            <button type="button" onClick={handleCloseForm} aria-label="Close">
              <X className="h-5 w-5 text-muted-foreground hover:text-foreground" />
            </button>
          </div>
          {formBody}
        </form>
      </div>

      {/* ── Mobile full-screen form (Pencil V2/M-Teams-Add) ── */}
      <div
        className={cn(
          'fixed inset-0 z-50 flex flex-col bg-card lg:hidden',
          'transition-transform duration-300 ease-in-out',
          isFormOpen ? 'translate-y-0' : 'translate-y-full pointer-events-none'
        )}
      >
        <header className="flex items-center gap-3 border-b border-border bg-card/95 px-5 py-3.5 backdrop-blur-[30px]">
          <button type="button" onClick={handleCloseForm} aria-label="Back">
            <ArrowLeft className="h-5 w-5 text-foreground" />
          </button>
          <span className="font-geist text-lg font-bold text-foreground">
            {editingUser ? 'Edit Employee' : 'Add Employee'}
          </span>
        </header>
        <form onSubmit={handleSubmit} className="flex flex-1 flex-col gap-4 overflow-y-auto px-5 py-5">
          <InputGroup
            label="Full Name"
            id="m-fullName"
            value={fullNameInput}
            onChange={(e) => {
              setFullNameInput(e.target.value);
              const p = parseFullName(e.target.value);
              setFormData((prev) => ({ ...prev, firstName: p.firstName, lastName: p.lastName }));
            }}
            placeholder="Enter full name"
            required
          />
          <InputGroup
            label="Email Address"
            id="m-email"
            type="email"
            value={formData.email}
            onChange={(e) => setFormData({ ...formData, email: e.target.value })}
            placeholder="employee@company.com"
            required
            disabled={!!editingUser}
          />
          {!editingUser && (
            <InputGroup
              label="Password"
              id="m-password"
              type="password"
              value={formData.password}
              onChange={(e) => setFormData({ ...formData, password: e.target.value })}
              placeholder="••••••"
              required
              minLength={6}
            />
          )}
          <div className="flex flex-col gap-1.5">
            <label className="font-geist text-sm font-medium text-foreground">Role / Position</label>
            <Select
              value={formData.role}
              disabled={isManager}
              onValueChange={(value) =>
                setFormData({
                  ...formData,
                  role: value,
                  ...(value !== 'ASSOCIATE' ? { teamId: '' } : {}),
                })
              }
            >
              <SelectTrigger>
                <SelectValue placeholder="Select role..." />
              </SelectTrigger>
              <SelectContent>
                {isSuperAdmin && <SelectItem value="ADMIN">Managing Director</SelectItem>}
                <SelectItem value="MANAGER">Manager</SelectItem>
                <SelectItem value="ASSOCIATE">Associate</SelectItem>
              </SelectContent>
            </Select>
          </div>
          {canAdmin && (
            <div className="flex flex-col gap-1.5">
              <label className="font-geist text-sm font-medium text-foreground">Organization</label>
              <Select
                value={formData.companyId}
                onValueChange={(value) => setFormData({ ...formData, companyId: value, teamId: '' })}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Select organization..." />
                </SelectTrigger>
                <SelectContent>
                  {companies.map((company) => (
                    <SelectItem key={company.id} value={company.id}>
                      {company.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          )}
          {canAdmin &&
            formData.role === 'ASSOCIATE' &&
            !!formData.companyId && (
              <div className="flex flex-col gap-1.5">
                <label className="font-geist text-sm font-medium text-foreground">Department</label>
                <Select
                  value={formData.teamId || '__none__'}
                  onValueChange={(value) =>
                    setFormData({
                      ...formData,
                      teamId: value === '__none__' ? '' : value,
                    })
                  }
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Select department..." />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="__none__">None</SelectItem>
                    {teamsForCompany?.data?.map((team) => (
                      <SelectItem key={team.id} value={team.id}>
                        {team.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            )}
          <InputGroup
            label="Phone Number"
            id="m-phone"
            type="tel"
            value={formData.phone}
            onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
            placeholder="+91 98765 43210"
          />
          <InputGroup
            label="WhatsApp Number"
            id="m-whatsapp"
            type="tel"
            value={sameAsPhone ? formData.phone : formData.whatsapp}
            onChange={(e) =>
              !sameAsPhone && setFormData({ ...formData, whatsapp: e.target.value })
            }
            placeholder="+91 98765 43210"
            disabled={sameAsPhone}
          />
          <div className="flex items-center gap-2">
            <Checkbox
              id="m-same-phone"
              checked={sameAsPhone}
              onCheckedChange={(v) => setSameAsPhone(!!v)}
            />
            <label
              htmlFor="m-same-phone"
              className="cursor-pointer font-geist text-[13px] font-normal text-muted-foreground"
            >
              Same as Phone Number
            </label>
          </div>
          <div className="flex-1" />
          <div className="flex items-center gap-3 pt-2">
            <Button type="button" variant="outline" size="lg" className="flex-1" onClick={handleCloseForm}>
              Cancel
            </Button>
            <Button type="submit" size="lg" className="flex-1" disabled={isSubmitting}>
              {isSubmitting && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              Save Employee
            </Button>
          </div>
        </form>
      </div>

      <AlertDialog open={!!deleteUser} onOpenChange={() => setDeleteUser(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Remove Employee</AlertDialogTitle>
            <AlertDialogDescription>
              Are you sure you want to remove {deleteUser?.firstName} {deleteUser?.lastName}? This action
              cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => deleteUser && deleteMutation.mutate(deleteUser.id)}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              {deleteMutation.isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              Remove
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </motion.div>
  );
}
