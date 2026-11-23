import { Slot } from '@radix-ui/react-slot';
import { cva } from 'class-variance-authority';
import { clsx } from 'clsx';
import { twMerge } from 'tailwind-merge';
import type { ComponentProps } from 'react';

const buttonVariants = cva(
  'inline-flex items-center justify-center rounded-full bg-[#2560bd] px-5 py-2.5 font-semibold text-white shadow-[0_8px_18px_rgba(37,96,189,.18)] transition-all hover:-translate-y-0.5 hover:bg-[#174f91] disabled:pointer-events-none disabled:opacity-50',
);

export function Button({asChild=false,className,...props}:ComponentProps<'button'> & {asChild?:boolean}) {
  const Component=asChild?Slot:'button';
  return <Component data-slot="button" className={twMerge(clsx(buttonVariants(),className))} {...props}/>;
}

export function Card({className,...props}:ComponentProps<'section'>) {
  return <section data-slot="card" className={twMerge(clsx('rounded-[24px] border border-white/80 bg-white/90 p-6 shadow-[0_16px_50px_rgba(23,54,95,.06)] backdrop-blur-sm',className))} {...props}/>;
}

