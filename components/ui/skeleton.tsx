export function Skeleton({ className = "" }: { className?: string }) {
  return <span aria-hidden className={`block animate-pulse rounded-[2px] bg-steel-raised ${className}`} />;
}
