import type { ComponentPropsWithoutRef, ReactNode } from "react";

export function Label({ children, htmlFor }: { children: ReactNode; htmlFor?: string }) {
  return (
    <label htmlFor={htmlFor} className="block text-xs font-medium uppercase tracking-[0.08em] text-ivory/58">
      {children}
    </label>
  );
}

type InputProps = ComponentPropsWithoutRef<"input"> & { invalid?: boolean };

export function Input({ invalid = false, className = "", ...props }: InputProps) {
  return (
    <input
      aria-invalid={invalid || undefined}
      className={`h-11 w-full rounded-[2px] border bg-steel px-3 text-base text-ivory placeholder:text-ivory/30 transition-colors duration-150 ${
        invalid ? "border-danger" : "border-control-line focus:border-ivory/70"
      } ${className}`}
      {...props}
    />
  );
}

/** Errors say what happened and what to do (CLAUDE.md §6). */
export function FieldError({ children, id }: { children: ReactNode; id?: string }) {
  if (!children) return null;
  return (
    <p id={id} role="alert" className="mt-2 text-sm text-danger">
      {children}
    </p>
  );
}

export function Hint({ children }: { children: ReactNode }) {
  return <p className="mt-2 text-sm text-ivory/58">{children}</p>;
}
