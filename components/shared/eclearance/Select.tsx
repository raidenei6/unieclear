"use client";

import { SelectHTMLAttributes, forwardRef } from 'react';
import { cn } from '@/lib/cn';

interface SelectProps extends SelectHTMLAttributes<HTMLSelectElement> {
  size?: number;
}

export const Select = forwardRef<HTMLSelectElement, SelectProps>(
  ({ className, children, size, ...props }, ref) => {
    return (
      <select
        ref={ref}
        size={size}
        className={cn(
          'w-full px-3 py-2 bg-input-background border border-input rounded outline-none focus:border-ring focus:ring-2 focus:ring-ring/20 transition-all',
          className
        )}
        {...props}
      >
        {children}
      </select>
    );
  }
);

Select.displayName = 'Select';
