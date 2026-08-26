
/**
 * Tamil text, set one step larger than the Latin beside it.
 *
 * Tamil glyphs read optically smaller than Latin at the same point size. Setting
 * them level is the tell that nobody who reads Tamil looked at the page.
 *
 * Renders nothing when there is no Tamil — six cut options are waiting on terms
 * from the business (OQ-15), and an empty element would leave a gap in the grid.
 */
export function Tamil({ children, className = "" }: { children: string | null; className?: string }) {
  if (!children) return null;
  return (
    <span lang="ta" className={`ta ${className}`}>
      {children}
    </span>
  );
}
