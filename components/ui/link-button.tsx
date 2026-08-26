import Link from "next/link";
import type { ComponentProps } from "react";

/**
 * A link that looks like a button. Separate from Button on purpose: a thing that
 * navigates is an anchor and a thing that acts is a button, and collapsing the two
 * behind an `asChild` prop hides that from everyone reading the markup.
 */
type Props = ComponentProps<typeof Link> & { size?: "md" | "lg" };

export function LinkButton({ size = "md", className = "", ...props }: Props) {
  const sizing = size === "lg" ? "h-12 px-6 text-base" : "h-10 px-4 text-sm";
  return (
    <Link
      className={`inline-flex items-center justify-center gap-2 rounded-[2px] bg-burgundy font-medium text-ivory transition-colors duration-150 hover:bg-burgundy-hover ${sizing} ${className}`}
      {...props}
    />
  );
}
