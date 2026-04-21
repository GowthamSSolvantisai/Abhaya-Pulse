import * as React from 'react';
import { ChevronLeft, ChevronRight, MoreHorizontal } from 'lucide-react';
import { cn } from '@/lib/utils';
import { buttonVariants } from '@/components/ui/button';

function Pagination({ className, ...props }: React.ComponentProps<'nav'>) {
  return (
    <nav
      role="navigation"
      aria-label="pagination"
      className={cn('flex items-center justify-center gap-2', className)}
      {...props}
    />
  );
}

function PaginationContent({ className, ...props }: React.ComponentProps<'ul'>) {
  return (
    <ul className={cn('flex items-center gap-2', className)} {...props} />
  );
}

function PaginationItem({ className, ...props }: React.ComponentProps<'li'>) {
  return <li className={cn('', className)} {...props} />;
}

interface PaginationLinkProps extends React.AnchorHTMLAttributes<HTMLAnchorElement> {
  isActive?: boolean;
}

function PaginationLink({ className, isActive, ...props }: PaginationLinkProps) {
  return (
    <a
      className={cn(
        'inline-flex h-10 w-10 items-center justify-center rounded-full font-geist text-sm font-medium transition-colors',
        isActive
          ? 'border border-border bg-background text-foreground shadow-[0_1px_7px_-1px_rgba(0,0,0,0.06)]'
          : 'text-foreground hover:bg-accent',
        className
      )}
      aria-current={isActive ? 'page' : undefined}
      {...props}
    />
  );
}

function PaginationPrevious({ className, ...props }: React.ComponentProps<typeof PaginationLink>) {
  return (
    <a
      className={cn(
        buttonVariants({ variant: 'ghost', size: 'default' }),
        'gap-1.5 cursor-pointer',
        className
      )}
      aria-label="Go to previous page"
      {...props}
    >
      <ChevronLeft className="h-4 w-4" />
      <span>Previous</span>
    </a>
  );
}

function PaginationNext({ className, ...props }: React.ComponentProps<typeof PaginationLink>) {
  return (
    <a
      className={cn(
        buttonVariants({ variant: 'ghost', size: 'default' }),
        'gap-1.5 cursor-pointer',
        className
      )}
      aria-label="Go to next page"
      {...props}
    >
      <span>Next</span>
      <ChevronRight className="h-4 w-4" />
    </a>
  );
}

function PaginationEllipsis({ className, ...props }: React.ComponentProps<'span'>) {
  return (
    <span
      className={cn(
        'inline-flex h-10 w-10 items-center justify-center',
        className
      )}
      aria-hidden
      {...props}
    >
      <MoreHorizontal className="h-4 w-4 text-foreground" />
      <span className="sr-only">More pages</span>
    </span>
  );
}

export {
  Pagination,
  PaginationContent,
  PaginationItem,
  PaginationLink,
  PaginationPrevious,
  PaginationNext,
  PaginationEllipsis,
};
