'use client';

import * as React from 'react';
import { cn } from '@/lib/utils';
import { Label } from '@/components/ui/label';

interface InputOTPProps {
  length?: number;
  value?: string;
  onChange?: (value: string) => void;
  label?: string;
  className?: string;
}

function InputOTP({ length = 6, value = '', onChange, label, className }: InputOTPProps) {
  const inputRefs = React.useRef<(HTMLInputElement | null)[]>([]);

  const handleChange = (index: number, char: string) => {
    if (char.length > 1) char = char[0];
    const newValue = value.split('');
    newValue[index] = char;
    const joined = newValue.join('').slice(0, length);
    onChange?.(joined);

    if (char && index < length - 1) {
      inputRefs.current[index + 1]?.focus();
    }
  };

  const handleKeyDown = (index: number, e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Backspace' && !value[index] && index > 0) {
      inputRefs.current[index - 1]?.focus();
    }
  };

  return (
    <div className={cn('flex flex-col gap-1.5', className)}>
      {label && <Label className="font-jetbrains-mono text-sm">{label}</Label>}
      <div className="flex gap-[-1px]">
        {Array.from({ length }).map((_, i) => (
          <input
            key={i}
            ref={(el) => { inputRefs.current[i] = el; }}
            type="text"
            inputMode="numeric"
            maxLength={1}
            value={value[i] || ''}
            onChange={(e) => handleChange(i, e.target.value)}
            onKeyDown={(e) => handleKeyDown(i, e)}
            className={cn(
              'h-10 w-10 text-center font-jetbrains-mono text-sm border border-input bg-background text-foreground outline-none focus:ring-2 focus:ring-ring focus:ring-offset-1',
              i === 0 && 'rounded-l-full',
              i === length - 1 && 'rounded-r-full',
              i > 0 && '-ml-px'
            )}
          />
        ))}
      </div>
    </div>
  );
}

export { InputOTP };
