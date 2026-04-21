import * as React from 'react';
import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from '@/lib/utils';

const badgeVariants = cva(
  'inline-flex items-center rounded-full px-2 py-1 text-sm font-jetbrains-mono transition-colors focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-2',
  {
    variants: {
      variant: {
        default: 'bg-primary text-primary-foreground',
        secondary: 'bg-secondary text-secondary-foreground',
        destructive: 'bg-destructive text-destructive-foreground',
        outline: 'border border-border text-foreground',
        success: 'bg-success text-success-foreground',
        warning: 'bg-warning text-warning-foreground',
        info: 'bg-info text-info-foreground',
        error: 'bg-error text-error-foreground',
      },
    },
    defaultVariants: {
      variant: 'default',
    },
  }
);

export interface BadgeProps
  extends React.HTMLAttributes<HTMLDivElement>,
    VariantProps<typeof badgeVariants> {}

function Badge({ className, variant, ...props }: BadgeProps) {
  return <div className={cn(badgeVariants({ variant }), className)} {...props} />;
}

interface IconLabelProps extends BadgeProps {
  icon?: React.ReactNode;
}

function IconLabel({ icon, children, className, variant, ...props }: IconLabelProps) {
  return (
    <div
      className={cn(
        badgeVariants({ variant }),
        'gap-1 items-center',
        className
      )}
      {...props}
    >
      {icon && <span className="flex shrink-0 [&>svg]:h-4 [&>svg]:w-4">{icon}</span>}
      {children}
    </div>
  );
}

export { Badge, IconLabel, badgeVariants };
