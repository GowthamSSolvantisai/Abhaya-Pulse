'use client';

import * as React from 'react';
import { cn } from '@/lib/utils';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import {
  Pagination,
  PaginationContent,
  PaginationItem,
  PaginationLink,
  PaginationPrevious,
  PaginationNext,
  PaginationEllipsis,
} from '@/components/ui/pagination';

interface DataTableHeaderProps {
  searchPlaceholder?: string;
  searchValue?: string;
  onSearchChange?: (value: string) => void;
  actionLabel?: string;
  onAction?: () => void;
  className?: string;
}

function DataTableHeader({
  searchPlaceholder = 'Search…',
  searchValue,
  onSearchChange,
  actionLabel = 'Button',
  onAction,
  className,
}: DataTableHeaderProps) {
  return (
    <div className={cn('flex items-center justify-between gap-4', className)}>
      <Input
        placeholder={searchPlaceholder}
        value={searchValue}
        onChange={(e) => onSearchChange?.(e.target.value)}
        className="max-w-[274px]"
      />
      {onAction && (
        <Button variant="outline" onClick={onAction}>
          {actionLabel}
        </Button>
      )}
    </div>
  );
}

interface DataTableFooterProps {
  totalRecords: number;
  currentPage: number;
  totalPages: number;
  onPageChange?: (page: number) => void;
  className?: string;
}

function DataTableFooter({
  totalRecords,
  currentPage,
  totalPages,
  onPageChange,
  className,
}: DataTableFooterProps) {
  return (
    <div className={cn('flex items-center justify-between', className)}>
      <span className="font-geist text-sm text-muted-foreground">
        Showing {totalRecords} records
      </span>
      <Pagination>
        <PaginationContent>
          <PaginationItem>
            <PaginationPrevious
              onClick={() => onPageChange?.(Math.max(1, currentPage - 1))}
            />
          </PaginationItem>
          {Array.from({ length: Math.min(totalPages, 5) }).map((_, i) => {
            const page = i + 1;
            return (
              <PaginationItem key={page}>
                <PaginationLink
                  isActive={page === currentPage}
                  onClick={() => onPageChange?.(page)}
                >
                  {page}
                </PaginationLink>
              </PaginationItem>
            );
          })}
          {totalPages > 5 && (
            <PaginationItem>
              <PaginationEllipsis />
            </PaginationItem>
          )}
          <PaginationItem>
            <PaginationNext
              onClick={() => onPageChange?.(Math.min(totalPages, currentPage + 1))}
            />
          </PaginationItem>
        </PaginationContent>
      </Pagination>
    </div>
  );
}

interface DataTableProps {
  children: React.ReactNode;
  header?: React.ReactNode;
  footer?: React.ReactNode;
  className?: string;
}

function DataTable({ children, header, footer, className }: DataTableProps) {
  return (
    <div className={cn('flex flex-col gap-4', className)}>
      {header}
      <div className="overflow-hidden">{children}</div>
      {footer}
    </div>
  );
}

export { DataTable, DataTableHeader, DataTableFooter };
