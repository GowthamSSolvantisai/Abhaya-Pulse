'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useTheme } from 'next-themes';
import { motion } from 'framer-motion';
import { ChevronRight, Moon, Sun } from 'lucide-react';
import { toast } from 'sonner';

import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogTitle } from '@/components/ui/dialog';
import { Input, InputGroup } from '@/components/ui/input';
import { Switch } from '@/components/ui/switch';
import { useAuthStore } from '@/store/auth-store';
import { cn } from '@/lib/utils';

const LS_NOTIFICATIONS = 'abhaya-settings-notifications';
const LS_2FA = 'abhaya-settings-2fa';
const LS_PHONE = 'abhaya-settings-phone';

/** Pencil token `$danger`: light #DC2626, dark #EF4444 — outline, hug content, no icon. */
const signOutVisual =
  'self-start h-12 min-h-12 w-fit shrink-0 rounded-full border bg-transparent px-6 text-sm font-semibold shadow-none ' +
  'border-[#DC2626] text-[#DC2626] hover:bg-[#DC2626]/10 hover:text-[#DC2626] ' +
  'dark:border-[#EF4444] dark:text-[#EF4444] dark:hover:bg-[#EF4444]/10 dark:hover:text-[#EF4444]';

function initials(first: string, last: string) {
  return `${first?.[0] ?? ''}${last?.[0] ?? ''}`.toUpperCase() || '?';
}

function roleLabel(role: string) {
  return role.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());
}

function readNotifDefaults() {
  if (typeof window === 'undefined') {
    return { email: true, push: false, tasks: true };
  }
  try {
    const raw = localStorage.getItem(LS_NOTIFICATIONS);
    if (!raw) return { email: true, push: false, tasks: true };
    return { ...{ email: true, push: false, tasks: true }, ...JSON.parse(raw) };
  } catch {
    return { email: true, push: false, tasks: true };
  }
}

function ThemeSegment({ className }: { className?: string }) {
  const { setTheme, resolvedTheme } = useTheme();
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);

  if (!mounted) {
    return (
      <div
        className={cn('h-9 min-w-[132px] rounded-lg border border-border bg-muted/30', className)}
        aria-hidden
      />
    );
  }

  const darkOn = resolvedTheme === 'dark';

  return (
    <div
      className={cn(
        'inline-flex rounded-lg border border-border bg-background p-0.5 shadow-[0_1px_2px_rgba(0,0,0,0.04)] dark:shadow-none',
        className
      )}
      role="group"
      aria-label="Theme"
    >
      <button
        type="button"
        onClick={() => setTheme('dark')}
        className={cn(
          'inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 font-geist text-[13px] font-medium transition-colors',
          darkOn
            ? 'bg-primary text-primary-foreground'
            : 'text-muted-foreground hover:text-foreground'
        )}
      >
        <Moon className="h-3.5 w-3.5 shrink-0" aria-hidden />
        Dark
      </button>
      <button
        type="button"
        onClick={() => setTheme('light')}
        className={cn(
          'inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 font-geist text-[13px] font-medium transition-colors',
          !darkOn
            ? 'bg-primary text-primary-foreground'
            : 'text-muted-foreground hover:text-foreground'
        )}
      >
        <Sun className="h-3.5 w-3.5 shrink-0" aria-hidden />
        Light
      </button>
    </div>
  );
}

/** Mobile Pencil: compact Dark / Light chips (accent vs secondary). */
function ThemeSegmentMobile({ className }: { className?: string }) {
  const { setTheme, resolvedTheme } = useTheme();
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  if (!mounted) {
    return <div className={cn('h-8 w-[120px] rounded-md bg-muted/30', className)} aria-hidden />;
  }
  const darkOn = resolvedTheme === 'dark';
  return (
    <div className={cn('flex items-center gap-2', className)}>
      <button
        type="button"
        onClick={() => setTheme('dark')}
        className={cn(
          'inline-flex items-center gap-1 rounded-md px-3 py-1.5 font-inter text-xs font-semibold transition-colors',
          darkOn
            ? 'bg-primary text-primary-foreground'
            : 'bg-secondary text-muted-foreground'
        )}
      >
        <Moon className="h-3.5 w-3.5" aria-hidden />
        Dark
      </button>
      <button
        type="button"
        onClick={() => setTheme('light')}
        className={cn(
          'inline-flex items-center gap-1 rounded-md px-3 py-1.5 font-inter text-xs transition-colors',
          !darkOn
            ? 'bg-primary text-primary-foreground font-semibold'
            : 'bg-secondary text-muted-foreground font-normal'
        )}
      >
        <Sun className="h-3.5 w-3.5" aria-hidden />
        Light
      </button>
    </div>
  );
}

export default function SettingsPage() {
  const router = useRouter();
  const user = useAuthStore((s) => s.user);
  const logout = useAuthStore((s) => s.logout);

  const [firstName, setFirstName] = useState(user?.firstName ?? '');
  const [lastName, setLastName] = useState(user?.lastName ?? '');
  const [email, setEmail] = useState(user?.email ?? '');
  const [phone, setPhone] = useState('');
  const [twoFaEnabled, setTwoFaEnabled] = useState(true);
  const [notif, setNotif] = useState({ email: true, push: false, tasks: true });
  const [editOpen, setEditOpen] = useState(false);
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => {
    if (!user) return;
    setFirstName(user.firstName);
    setLastName(user.lastName);
    setEmail(user.email);
  }, [user]);

  useEffect(() => {
    setNotif(readNotifDefaults());
    try {
      const v = localStorage.getItem(LS_2FA);
      if (v !== null) setTwoFaEnabled(v === '1');
    } catch {
      /* ignore */
    }
    try {
      const p = localStorage.getItem(LS_PHONE);
      if (p) setPhone(p);
    } catch {
      /* ignore */
    }
    setHydrated(true);
  }, []);

  const persistNotif = useCallback((next: typeof notif) => {
    setNotif(next);
    try {
      localStorage.setItem(LS_NOTIFICATIONS, JSON.stringify(next));
    } catch {
      /* ignore */
    }
  }, []);

  const displayName = useMemo(
    () => `${firstName} ${lastName}`.trim() || 'User',
    [firstName, lastName]
  );

  const handleSaveProfile = () => {
    if (!user) return;
    useAuthStore.setState({
      user: {
        ...user,
        firstName: firstName.trim() || user.firstName,
        lastName: lastName.trim() || user.lastName,
        email: email.trim() || user.email,
      },
    });
    try {
      const u = useAuthStore.getState().user;
      if (u) localStorage.setItem('user', JSON.stringify(u));
      localStorage.setItem(LS_PHONE, phone);
    } catch {
      /* ignore */
    }
    toast.success('Profile updated');
    setEditOpen(false);
  };

  const handleSignOut = () => {
    logout();
    router.push('/login');
  };

  if (!user) return null;

  const profileCardDesktop = (
    <section className="flex flex-col gap-6 rounded-lg border border-border bg-card p-7">
      <div className="flex w-full flex-col gap-5 sm:flex-row sm:items-center">
        <Avatar className="h-[72px] w-[72px] shrink-0 rounded-full border-0 ring-2 ring-primary/25">
          <AvatarImage src={user.avatar ?? undefined} alt="" />
          <AvatarFallback className="rounded-full bg-primary text-2xl font-bold text-primary-foreground font-geist">
            {initials(user.firstName, user.lastName)}
          </AvatarFallback>
        </Avatar>
        <div className="min-w-0 flex-1 space-y-1">
          <h2 className="font-geist text-[22px] font-bold leading-tight text-foreground">{displayName}</h2>
          <p className="font-geist text-sm text-muted-foreground">{email}</p>
          <div className="flex flex-wrap gap-2 pt-1">
            <Badge variant="success" className="rounded-full px-2.5 py-0.5 font-inter text-xs font-normal">
              Active
            </Badge>
            <Badge variant="secondary" className="rounded-full px-2.5 py-0.5 font-inter text-xs font-normal">
              {roleLabel(user.role)}
            </Badge>
          </div>
        </div>
      </div>

      <div className="flex flex-col gap-4">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <InputGroup label="First Name">
            <Input value={firstName} onChange={(e) => setFirstName(e.target.value)} />
          </InputGroup>
          <InputGroup label="Last Name">
            <Input value={lastName} onChange={(e) => setLastName(e.target.value)} />
          </InputGroup>
        </div>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <InputGroup label="Email">
            <Input type="email" value={email} onChange={(e) => setEmail(e.target.value)} />
          </InputGroup>
          <InputGroup label="Phone">
            <Input value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="+91 98765 43210" />
          </InputGroup>
        </div>
        <div className="flex justify-end gap-3 pt-1">
          <Button
            type="button"
            variant="outline"
            size="lg"
            className="h-12 min-h-12 px-6"
            onClick={() => {
              setFirstName(user.firstName);
              setLastName(user.lastName);
              setEmail(user.email);
              try {
                setPhone(localStorage.getItem(LS_PHONE) ?? '');
              } catch {
                setPhone('');
              }
            }}
          >
            Cancel
          </Button>
          <Button type="button" size="lg" className="h-12 min-h-12 px-6" onClick={handleSaveProfile}>
            Save Changes
          </Button>
        </div>
      </div>
    </section>
  );

  const appearanceCardDesktop = (
    <section className="flex flex-col gap-5 rounded-lg border border-border bg-card p-7">
      <h3 className="font-geist text-base font-semibold text-foreground">Appearance</h3>
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="space-y-1">
          <p className="font-geist text-sm font-medium text-foreground">Theme</p>
          <p className="font-geist text-[13px] text-muted-foreground">Switch between dark and light mode</p>
        </div>
        <ThemeSegment className="shrink-0" />
      </div>
    </section>
  );

  const notifRows = (
    <>
      <div className="flex items-center justify-between gap-4">
        <div className="min-w-0 space-y-0.5">
          <p className="font-geist text-sm text-foreground">Email Notifications</p>
          <p className="hidden font-geist text-xs text-muted-foreground lg:block">Receive email updates</p>
        </div>
        <Switch
          checked={notif.email}
          onCheckedChange={(v) => persistNotif({ ...notif, email: v })}
          disabled={!hydrated}
          className="shrink-0"
        />
      </div>
      <div className="flex items-center justify-between gap-4">
        <div className="min-w-0 space-y-0.5">
          <p className="font-geist text-sm text-foreground">Push Notifications</p>
          <p className="hidden font-geist text-xs text-muted-foreground lg:block">Browser push alerts</p>
        </div>
        <Switch
          checked={notif.push}
          onCheckedChange={(v) => persistNotif({ ...notif, push: v })}
          disabled={!hydrated}
          className="shrink-0"
        />
      </div>
      <div className="flex items-center justify-between gap-4">
        <div className="min-w-0 space-y-0.5">
          <p className="font-geist text-sm text-foreground">Task Reminders</p>
          <p className="hidden font-geist text-xs text-muted-foreground lg:block">Daily task digest</p>
        </div>
        <Switch
          checked={notif.tasks}
          onCheckedChange={(v) => persistNotif({ ...notif, tasks: v })}
          disabled={!hydrated}
          className="shrink-0"
        />
      </div>
    </>
  );

  const notificationsCard = (
    <section className="flex flex-col gap-5 rounded-lg border border-border bg-card p-7 lg:gap-5 lg:p-7">
      <h3 className="font-geist text-base font-semibold text-foreground">Notifications</h3>
      <div className="flex flex-col gap-5">{notifRows}</div>
    </section>
  );

  const securityCardDesktop = (
    <section className="flex flex-col gap-5 rounded-lg border border-border bg-card p-7">
      <h3 className="font-geist text-base font-semibold text-foreground">Security</h3>
      <div className="flex flex-col gap-5">
        <div className="flex items-start justify-between gap-4">
          <div className="min-w-0 space-y-0.5">
            <p className="font-geist text-sm text-foreground">Two-Factor Auth</p>
            <p className="font-geist text-xs text-muted-foreground">Enabled via authenticator app</p>
          </div>
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="h-9 shrink-0 rounded-full px-4 font-geist text-sm font-medium"
            disabled
          >
            Enabled
          </Button>
        </div>
        <div className="flex items-start justify-between gap-4">
          <div className="min-w-0 space-y-0.5">
            <p className="font-geist text-sm text-foreground">Password</p>
            <p className="font-geist text-xs text-muted-foreground">Last changed 30 days ago</p>
          </div>
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="h-9 shrink-0 rounded-full px-4 font-geist text-sm font-medium"
            onClick={() => toast('Password change will be available soon.')}
          >
            Change
          </Button>
        </div>
      </div>
    </section>
  );

  /** Pencil: ref T:HXajN — intrinsic width, outline danger, no icon. */
  const signOutBar = (
    <div className="mt-6 hidden justify-start lg:flex">
      <Button
        type="button"
        variant="outline"
        size="lg"
        className={cn(signOutVisual, 'font-geist')}
        onClick={handleSignOut}
      >
        Sign Out
      </Button>
    </div>
  );

  /* —— Mobile-only cards (Pencil V2/M-Settings — Dark / Light) —— */
  const mobileProfileCard = (
    <section className="flex flex-col items-center gap-3 rounded-xl border border-border bg-card p-5 lg:hidden">
      <Avatar className="h-16 w-16 rounded-full border-0">
        <AvatarImage src={user.avatar ?? undefined} alt="" />
        <AvatarFallback className="rounded-full bg-primary text-xl font-bold text-primary-foreground font-inter">
          {initials(user.firstName, user.lastName)}
        </AvatarFallback>
      </Avatar>
      <h2 className="text-center font-inter text-lg font-semibold text-foreground">{displayName}</h2>
      <p className="text-center font-inter text-xs text-muted-foreground">
        {email} · {roleLabel(user.role)}
      </p>
      <Button
        type="button"
        variant="outline"
        size="lg"
        className="mt-1 h-12 w-full rounded-full px-6 font-inter text-sm font-semibold"
        onClick={() => setEditOpen(true)}
      >
        Edit Profile
      </Button>
    </section>
  );

  const mobileSecurityCard = (
    <section className="flex flex-col gap-3.5 rounded-xl border border-border bg-card p-5 lg:hidden">
      <h3 className="font-inter text-[15px] font-semibold text-foreground">Security</h3>
      <div className="flex items-center justify-between gap-3">
        <span className="font-inter text-[13px] text-foreground">Two-Factor Auth</span>
        <Switch
          checked={twoFaEnabled}
          onCheckedChange={(v) => {
            setTwoFaEnabled(v);
            try {
              localStorage.setItem(LS_2FA, v ? '1' : '0');
            } catch {
              /* ignore */
            }
          }}
          className="shrink-0"
        />
      </div>
      <button
        type="button"
        className="flex w-full items-center justify-between py-0.5 text-left"
        onClick={() => toast('Password change will be available soon.')}
      >
        <span className="font-inter text-[13px] text-foreground">Change Password</span>
        <ChevronRight className="h-[18px] w-[18px] shrink-0 text-muted-foreground" aria-hidden />
      </button>
    </section>
  );

  const mobileNotificationsCard = (
    <section className="flex flex-col gap-3.5 rounded-xl border border-border bg-card p-5 lg:hidden">
      <h3 className="font-inter text-[15px] font-semibold text-foreground">Notifications</h3>
      <div className="flex flex-col gap-3.5">
        <div className="flex items-center justify-between gap-3">
          <span className="font-inter text-[13px] text-foreground">Email Notifications</span>
          <Switch
            checked={notif.email}
            onCheckedChange={(v) => persistNotif({ ...notif, email: v })}
            className="shrink-0"
          />
        </div>
        <div className="flex items-center justify-between gap-3">
          <span className="font-inter text-[13px] text-foreground">Push Notifications</span>
          <Switch
            checked={notif.push}
            onCheckedChange={(v) => persistNotif({ ...notif, push: v })}
            className="shrink-0"
          />
        </div>
        <div className="flex items-center justify-between gap-3">
          <span className="font-inter text-[13px] text-foreground">Task Reminders</span>
          <Switch
            checked={notif.tasks}
            onCheckedChange={(v) => persistNotif({ ...notif, tasks: v })}
            className="shrink-0"
          />
        </div>
      </div>
    </section>
  );

  const mobileAppearanceCard = (
    <section className="flex flex-col gap-3.5 rounded-xl border border-border bg-card p-5 lg:hidden">
      <h3 className="font-inter text-base font-semibold text-foreground">Appearance</h3>
      <div className="flex items-center justify-between gap-3">
        <span className="font-inter text-[13px] text-foreground">Theme</span>
        <ThemeSegmentMobile />
      </div>
    </section>
  );

  /** Pencil M-Settings: ref T:ftEoU — fill width, destructive primary, 48px. */
  const mobileDangerCard = (
    <section className="flex flex-col rounded-xl border border-border bg-card p-5 lg:hidden">
      <Button
        type="button"
        variant="destructive"
        size="lg"
        className="w-full rounded-full font-inter text-sm font-semibold shadow-none"
        onClick={handleSignOut}
      >
        Sign Out
      </Button>
    </section>
  );

  return (
    <>
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        className="flex flex-col gap-6 pb-4 max-lg:-mx-2 lg:gap-8 lg:pb-8"
      >
        {/* Desktop — Pencil V2/Settings Light / Dark */}
        <div className="hidden lg:grid lg:grid-cols-[minmax(0,1fr)_400px] lg:gap-8">
          <div className="flex min-w-0 flex-col gap-6">
            {profileCardDesktop}
            {appearanceCardDesktop}
          </div>
          <div className="flex min-w-0 flex-col gap-6">
            {notificationsCard}
            {securityCardDesktop}
          </div>
        </div>

        {signOutBar}

        {/* Mobile stack — gap 20 (Pencil) */}
        <div className="flex flex-col gap-5 lg:hidden">
          {mobileProfileCard}
          {mobileSecurityCard}
          {mobileNotificationsCard}
          {mobileAppearanceCard}
          {mobileDangerCard}
        </div>
      </motion.div>

      <Dialog open={editOpen} onOpenChange={setEditOpen}>
        <DialogContent className="max-h-[90dvh] overflow-y-auto rounded-xl border-border bg-card p-6 sm:max-w-md">
          <DialogTitle className="font-geist text-lg font-semibold text-foreground">Edit profile</DialogTitle>
          <div className="flex flex-col gap-4 pt-4">
            <InputGroup label="First Name">
              <Input value={firstName} onChange={(e) => setFirstName(e.target.value)} />
            </InputGroup>
            <InputGroup label="Last Name">
              <Input value={lastName} onChange={(e) => setLastName(e.target.value)} />
            </InputGroup>
            <InputGroup label="Email">
              <Input type="email" value={email} onChange={(e) => setEmail(e.target.value)} />
            </InputGroup>
            <InputGroup label="Phone">
              <Input value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="+91 98765 43210" />
            </InputGroup>
            <div className="flex gap-3 pt-2">
              <Button type="button" variant="outline" className="h-12 flex-1" onClick={() => setEditOpen(false)}>
                Cancel
              </Button>
              <Button type="button" className="h-12 flex-1" onClick={handleSaveProfile}>
                Save
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
