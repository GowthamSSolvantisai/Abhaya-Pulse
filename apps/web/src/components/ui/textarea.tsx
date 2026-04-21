'use client';

import * as React from 'react';
import { cn } from '@/lib/utils';

export interface TextareaProps
  extends React.TextareaHTMLAttributes<HTMLTextAreaElement> {}

const Textarea = React.forwardRef<HTMLTextAreaElement, TextareaProps>(
  ({ className, ...props }, ref) => {
    return (
      <textarea
        className={cn(
          'flex min-h-[80px] w-full rounded-2xl border border-input bg-background px-4 py-2 font-geist text-sm ring-offset-background placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50',
          className
        )}
        ref={ref}
        {...props}
      />
    );
  }
);
Textarea.displayName = 'Textarea';

interface TextareaGroupChildrenProps {
  label?: string;
  children: React.ReactNode;
  className?: string;
}

interface TextareaGroupFieldProps extends React.TextareaHTMLAttributes<HTMLTextAreaElement> {
  label: string;
  children?: never;
}

type TextareaGroupProps = TextareaGroupChildrenProps | TextareaGroupFieldProps;

function isFieldProps(props: TextareaGroupProps): props is TextareaGroupFieldProps {
  return 'label' in props && !('children' in props && props.children !== undefined);
}

function TextareaGroup(props: TextareaGroupProps) {
  if (isFieldProps(props)) {
    const { label, className, ...textareaProps } = props;
    return (
      <div className={cn('flex flex-col gap-1.5', className)}>
        <label className="font-geist text-sm font-medium text-foreground">
          {label}
        </label>
        <Textarea {...textareaProps} />
      </div>
    );
  }

  const { label, children, className } = props;
  return (
    <div className={cn('flex flex-col gap-1.5', className)}>
      {label && (
        <label className="font-geist text-sm font-medium text-foreground">
          {label}
        </label>
      )}
      {children}
    </div>
  );
}

export { Textarea, TextareaGroup };
