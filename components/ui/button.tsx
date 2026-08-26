import type { ComponentPropsWithoutRef } from "react";

type Variant = "primary" | "secondary" | "quiet";
type Size = "md" | "lg";

const VARIANTS: Record<Variant, string> = {
  // Burgundy is the brand accent and is used sparingly: CTA and active state only.
  primary:
    "bg-burgundy text-ivory hover:bg-burgundy-hover disabled:bg-steel disabled:text-ivory/40",
  secondary:
    "bg-transparent text-ivory border border-control-line hover:border-ivory/70 hover:bg-steel disabled:text-ivory/30 disabled:hover:border-control-line disabled:hover:bg-transparent",
  quiet:
    "bg-transparent text-ivory/72 hover:text-ivory underline underline-offset-4 decoration-steel-line hover:decoration-ivory/50",
};

const SIZES: Record<Size, string> = {
  md: "h-10 px-4 text-sm",
  lg: "h-12 px-6 text-base",
};

type Props = ComponentPropsWithoutRef<"button"> & {
  variant?: Variant;
  size?: Size;
};

export function Button({ variant = "primary", size = "md", className = "", ...props }: Props) {
  return (
    <button
      className={`inline-flex items-center justify-center gap-2 rounded-[2px] font-medium transition-colors duration-150 ease-[cubic-bezier(0.22,0.61,0.36,1)] disabled:cursor-not-allowed ${VARIANTS[variant]} ${SIZES[size]} ${className}`}
      {...props}
    />
  );
}
