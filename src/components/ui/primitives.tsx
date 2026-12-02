import * as React from "react";
import { cn } from "@/lib/utils";

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: "primary" | "secondary" | "outline" | "ghost" | "danger";
  size?: "sm" | "md" | "lg";
}

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant = "primary", size = "md", ...props }, ref) => {
    const variants = {
      primary: "bg-[#2563EB] text-white hover:bg-blue-700 shadow-sm",
      secondary: "bg-[#0B1F3A] text-white hover:bg-[#06152B] shadow-sm",
      outline:
        "border border-slate-200 bg-white text-[#172033] hover:bg-slate-50 dark:border-[#25374C] dark:bg-[#16283D] dark:text-[#F1F5F9] dark:hover:bg-[#1E344D]",
      ghost:
        "text-slate-600 hover:bg-slate-100 hover:text-[#172033] dark:text-[#A5B4C7] dark:hover:bg-[#16283D] dark:hover:text-[#F1F5F9]",
      danger: "bg-[#DC2626] text-white hover:bg-red-700 shadow-sm",
    };
    const sizes = {
      sm: "h-8 px-3 text-xs",
      md: "h-9 px-4 text-sm",
      lg: "h-11 px-5 text-sm",
    };
    return (
      <button
        ref={ref}
        className={cn(
          "inline-flex items-center justify-center gap-2 rounded-lg font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB] disabled:pointer-events-none disabled:opacity-50",
          variants[variant],
          sizes[size],
          className
        )}
        {...props}
      />
    );
  }
);
Button.displayName = "Button";

export function Card({ className, ...props }: React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={cn(
        "rounded-xl border border-slate-200/80 bg-white/88 shadow-sm backdrop-blur-[2px] dark:border-[#25374C] dark:bg-[#101F33]/88",
        className
      )}
      {...props}
    />
  );
}

export function Badge({
  className,
  tone = "neutral",
  ...props
}: React.HTMLAttributes<HTMLSpanElement> & {
  tone?: "neutral" | "blue" | "success" | "warning" | "danger";
}) {
  const tones = {
    neutral: "bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300",
    blue: "bg-blue-50 text-[#2563EB] dark:bg-blue-950/60 dark:text-sky-300",
    success: "bg-emerald-50 text-[#16A34A] dark:bg-emerald-950/60 dark:text-emerald-300",
    warning: "bg-amber-50 text-[#F59E0B] dark:bg-amber-950/60 dark:text-amber-300",
    danger: "bg-red-50 text-[#DC2626] dark:bg-red-950/60 dark:text-red-300",
  };
  return (
    <span
      className={cn(
        "inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium",
        tones[tone],
        className
      )}
      {...props}
    />
  );
}

export const Input = React.forwardRef<HTMLInputElement, React.InputHTMLAttributes<HTMLInputElement>>(
  ({ className, ...props }, ref) => (
    <input
      ref={ref}
      className={cn(
        "flex h-9 w-full rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-sm text-[#172033] placeholder:text-slate-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#3B82F6] disabled:cursor-not-allowed disabled:opacity-50 dark:border-[#25374C] dark:bg-[#16283D] dark:text-[#F1F5F9] dark:placeholder:text-[#A5B4C7]/60",
        className
      )}
      {...props}
    />
  )
);
Input.displayName = "Input";

export const Select = React.forwardRef<HTMLSelectElement, React.SelectHTMLAttributes<HTMLSelectElement>>(
  ({ className, ...props }, ref) => (
    <select
      ref={ref}
      className={cn(
        "flex h-9 w-full rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-sm text-[#172033] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#3B82F6] disabled:cursor-not-allowed disabled:opacity-50 dark:border-[#25374C] dark:bg-[#16283D] dark:text-[#F1F5F9]",
        className
      )}
      {...props}
    />
  )
);
Select.displayName = "Select";
