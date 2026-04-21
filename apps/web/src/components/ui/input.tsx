import * as React from 'react';
import { cn } from '@/lib/utils';

export interface InputProps extends React.InputHTMLAttributes<HTMLInputElement> {}

const Input = React.forwardRef<HTMLInputElement, InputProps>(
  ({ className, type, ...props }, ref) => {
    return (
      <input
        type={type}
        className={cn(
          'flex h-10 w-full rounded-full border border-input bg-background px-4 py-2 text-sm font-geist ring-offset-background file:border-0 file:bg-transparent file:text-sm file:font-medium placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50',
          className
        )}
        ref={ref}
        {...props}
      />
    );
  }
);
Input.displayName = 'Input';

interface InputGroupChildrenProps {
  label?: string;
  description?: string;
  children: React.ReactNode;
  className?: string;
}

interface InputGroupFieldProps extends React.InputHTMLAttributes<HTMLInputElement> {
  label: string;
  children?: never;
}

type InputGroupProps = InputGroupChildrenProps | InputGroupFieldProps;

function isFieldProps(props: InputGroupProps): props is InputGroupFieldProps {
  return 'label' in props && !('children' in props && props.children !== undefined);
}

function InputGroup(props: InputGroupProps) {
  if (isFieldProps(props)) {
    const { label, className, ...inputProps } = props;
    return (
      <div className={cn('flex flex-col gap-1.5', className)}>
        <label className="font-geist text-sm font-medium text-foreground">
          {label}
        </label>
        <Input {...inputProps} />
      </div>
    );
  }

  const { label, description, children, className } = props;
  return (
    <div className={cn('flex flex-col gap-1.5', className)}>
      {label && (
        <div className="flex items-center gap-2">
          <label className="font-geist text-sm font-medium text-foreground">
            {label}
          </label>
          {description && (
            <span className="text-xs text-muted-foreground">{description}</span>
          )}
        </div>
      )}
      {children}
    </div>
  );
}

export { Input, InputGroup };
