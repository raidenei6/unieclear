"use client";

import { HTMLAttributes, forwardRef } from 'react';
import { cn } from '@/lib/cn';

interface BadgeProps extends HTMLAttributes<HTMLSpanElement> {
  variant?: 'cleared' | 'pending' | 'not-cleared' | 'active' | 'inactive' | 'default' | 'hold' | 'on-hold';
}

export const Badge = forwardRef<HTMLSpanElement, BadgeProps>(
  ({ className, variant = 'default', children, ...props }, ref) => {
    return (
      <span
        ref={ref}
        className={cn(
          'inline-flex items-center px-2.5 py-1 rounded text-xs font-medium',
          {
            'bg-success text-success-foreground': variant === 'cleared' || variant === 'active',
            'bg-pending text-pending-foreground': variant === 'pending',
            'bg-error text-error-foreground': variant === 'not-cleared',
            'bg-muted text-muted-foreground': variant === 'inactive',
            'bg-accent text-accent-foreground': variant === 'default',
            'bg-orange-500 text-white': variant === 'hold' || variant === 'on-hold',
          },
          className
        )}
        {...props}
      >
        {children}
      </span>
    );
  }
);

Badge.displayName = 'Badge';
