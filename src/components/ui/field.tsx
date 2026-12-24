import type { ComponentProps, ReactNode } from "react";
import { cn } from "@/lib/cn";

export const inputClass =
  "block w-full rounded-md border border-line-strong bg-card px-3 py-2 text-[0.95rem] text-ink placeholder:text-muted transition-colors hover:border-ink-2 focus-visible:border-ink aria-[invalid=true]:border-danger";

export function Field({
  label,
  htmlFor,
  hint,
  error,
  optional,
  children,
  className,
}: {
  label: string;
  htmlFor: string;
  hint?: ReactNode;
  error?: string[] | string;
  optional?: boolean;
  children: ReactNode;
  className?: string;
}) {
  const errors = typeof error === "string" ? [error] : error;
  return (
    <div className={cn("space-y-1.5", className)}>
      <label htmlFor={htmlFor} className="text-ink flex items-baseline gap-2 text-sm font-medium">
        {label}
        {optional && <span className="text-muted text-xs font-normal">Optional</span>}
      </label>
      {children}
      {hint && !errors?.length && (
        <p id={`${htmlFor}-hint`} className="text-muted text-xs">
          {hint}
        </p>
      )}
      {errors?.length ? (
        <p id={`${htmlFor}-error`} className="text-danger text-xs" role="alert">
          {errors.join(" ")}
        </p>
      ) : null}
    </div>
  );
}

export function Input({ className, ...props }: ComponentProps<"input">) {
  return <input className={cn(inputClass, "h-10", className)} {...props} />;
}

export function Textarea({ className, ...props }: ComponentProps<"textarea">) {
  return <textarea className={cn(inputClass, "min-h-24", className)} {...props} />;
}

export function Select({ className, children, ...props }: ComponentProps<"select">) {
  return (
    <select className={cn(inputClass, "h-10 appearance-auto pr-8", className)} {...props}>
      {children}
    </select>
  );
}
