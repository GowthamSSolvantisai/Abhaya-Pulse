'use client';

import { useTheme } from 'next-themes';
import { Toaster as Sonner } from 'sonner';

type ToasterProps = React.ComponentProps<typeof Sonner>;

/** Pencil notifPopup / Notification Item — card, Inter, max 380px, soft shadow (web + mobile). */
const TOAST_CLASS =
  'group toast relative flex w-full max-w-[min(380px,calc(100vw-24px))] flex-row items-start gap-3 rounded-xl border border-border bg-card p-4 pr-10 text-foreground shadow-[0_8px_24px_rgba(0,0,0,0.12)] dark:shadow-[0_8px_24px_rgba(0,0,0,0.35)] data-[type=error]:border-destructive/40 data-[type=success]:border-success/50';

const Toaster = ({ ...props }: ToasterProps) => {
  const { theme = 'system' } = useTheme();

  return (
    <Sonner
      theme={theme as ToasterProps['theme']}
      className="toaster group"
      toastOptions={{
        unstyled: true,
        classNames: {
          toast: TOAST_CLASS,
          title: 'font-inter text-[13px] font-semibold leading-snug text-foreground',
          description: 'font-inter text-xs leading-snug text-muted-foreground',
          actionButton:
            'inline-flex h-9 shrink-0 items-center justify-center rounded-full bg-primary px-4 font-inter text-xs font-semibold text-primary-foreground',
          cancelButton:
            'inline-flex h-9 shrink-0 items-center justify-center rounded-full border border-border bg-background px-4 font-inter text-xs font-medium text-foreground',
          closeButton:
            'right-3 top-3 border-0 bg-transparent text-muted-foreground hover:bg-muted hover:text-foreground',
        },
      }}
      {...props}
    />
  );
};

export { Toaster };
