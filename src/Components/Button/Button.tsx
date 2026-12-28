import { Slot } from '@radix-ui/react-slot';

import React, { ButtonHTMLAttributes } from 'react';

import { cn } from '@/Utilities/cn';

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  children: React.ReactNode;
  className?: string;
  /** Styles the child, such as a link, instead of wrapping it in a button. */
  asChild?: boolean;
}

export function Button({ children, className, asChild = false, ...htmlProps }: ButtonProps) {
  const Component = asChild ? Slot : 'button';
  return (
    <Component
      className={cn(
        'bg-primary-800 text-primary-100 hover:bg-primary-300 hover:text-primary-1000 rounded-md px-3.5 py-2 font-bold tracking-[0.2rem] shadow-lg outline-offset-2 outline-(color:--clr-heading) transition-all duration-500 focus-visible:outline-2',
        className
      )}
      {...htmlProps}
    >
      {children}
    </Component>
  );
}
