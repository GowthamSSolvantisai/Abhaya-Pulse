import * as React from 'react';
import { ChevronRight, MoreHorizontal } from 'lucide-react';
import { cn } from '@/lib/utils';

function Breadcrumb({ className, ...props }: React.HTMLAttributes<HTMLElement>) {
  return <nav aria-label="breadcrumb" className={cn('flex items-center', className)} {...props} />;
}

function BreadcrumbList({ className, ...props }: React.HTMLAttributes<HTMLOListElement>) {
  return (
    <ol
      className={cn(
        'flex flex-wrap items-center gap-2 text-sm text-muted-foreground',
        className
      )}
      {...props}
    />
  );
}

function BreadcrumbItem({ className, ...props }: React.HTMLAttributes<HTMLLIElement>) {
  return (
    <li className={cn('inline-flex items-center gap-2', className)} {...props} />
  );
}

function BreadcrumbLink({
  className,
  active,
  ...props
}: React.AnchorHTMLAttributes<HTMLAnchorElement> & { active?: boolean }) {
  return (
    <a
      className={cn(
        'font-geist text-sm transition-colors hover:text-foreground',
        active ? 'text-foreground font-medium' : 'text-muted-foreground',
        className
      )}
      {...props}
    />
  );
}

function BreadcrumbSeparator({ className, ...props }: React.HTMLAttributes<HTMLSpanElement>) {
  return (
    <span className={cn('flex items-center justify-center', className)} {...props}>
      <ChevronRight className="h-3.5 w-3.5 text-muted-foreground" />
    </span>
  );
}

function BreadcrumbEllipsis({ className, ...props }: React.HTMLAttributes<HTMLSpanElement>) {
  return (
    <span className={cn('flex h-5 w-5 items-center justify-center', className)} {...props}>
      <MoreHorizontal className="h-4 w-4 text-muted-foreground" />
      <span className="sr-only">More</span>
    </span>
  );
}

export {
  Breadcrumb,
  BreadcrumbList,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbSeparator,
  BreadcrumbEllipsis,
};
