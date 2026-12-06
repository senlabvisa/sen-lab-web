import * as React from 'react';
import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from '@/lib/cn';

const buttonVariants = cva(
  'inline-flex items-center justify-center gap-2 rounded-xl font-medium transition active:scale-[0.98] disabled:pointer-events-none disabled:opacity-60 min-h-touch',
  {
    variants: {
      variant: {
        primary:
          'bg-lab-600 text-white shadow-soft hover:bg-lab-700 hover:shadow-lab-glow',
        gradient:
          'bg-lab-gradient text-white shadow-soft hover:shadow-lab-glow',
        success:
          'bg-lab-700 text-white shadow-soft hover:bg-lab-800',
        outline:
          'border border-ink/15 bg-white text-ink hover:border-lab-300 hover:bg-lab-50 hover:text-lab-700',
        ghost:
          'bg-transparent text-ink hover:bg-ink/5',
        soft:
          'bg-lab-50 text-lab-700 hover:bg-lab-100',
        danger:
          'bg-hibiscus-600 text-white hover:bg-hibiscus-700',
      },
      size: {
        md: 'h-11 px-5 text-base',
        sm: 'h-9 px-3.5 text-sm min-h-[36px]',
        lg: 'h-12 px-7 text-base',
        icon: 'h-10 w-10 p-0',
      },
    },
    defaultVariants: { variant: 'primary', size: 'md' },
  },
);

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {}

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, ...props }, ref) => (
    <button ref={ref} className={cn(buttonVariants({ variant, size }), className)} {...props} />
  ),
);
Button.displayName = 'Button';
