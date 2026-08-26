import { Skeleton } from "@/components/ui/skeleton";

export default function ProductLoading() {
  return (
    <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6 lg:py-14">
      <div className="grid gap-10 lg:grid-cols-[minmax(0,1fr)_400px] lg:gap-14">
        <div>
          <Skeleton className="h-6 w-40" />
          <Skeleton className="mt-4 h-14 w-full max-w-lg" />
          <Skeleton className="mt-3 h-6 w-52" />
          <Skeleton className="mt-6 h-16 w-full max-w-xl" />
          {/* The passport is the page's argument, so its space is held rather than
              letting the story jump up and then back down. */}
          <Skeleton className="mt-8 h-[420px] w-full max-w-md" />
        </div>
        <Skeleton className="h-[560px] w-full" />
      </div>
      <span className="sr-only" role="status">
        Loading this cut
      </span>
    </div>
  );
}
