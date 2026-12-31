import { Skeleton } from "@/components/ui/Skeleton";

export default function HelpLoading() {
  return (
    <div className="mx-auto w-full max-w-[1440px] space-y-6 px-6 py-8">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div className="space-y-2">
          <Skeleton className="h-6 w-40 rounded-full" />
          <Skeleton className="h-8 w-56 rounded" />
          <Skeleton className="h-4 w-96 rounded" />
        </div>
        <Skeleton className="h-9 w-40 rounded-xl" />
      </div>

      <Skeleton className="h-10 w-80 rounded-xl" />

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <Skeleton className="h-44 w-full rounded-2xl" />
        <Skeleton className="h-44 w-full rounded-2xl" />
      </div>

      <div className="canvas-card space-y-3 rounded-2xl p-5">
        <div className="flex items-center justify-between">
          <Skeleton className="h-5 w-52 rounded" />
          <Skeleton className="h-9 w-64 rounded-xl" />
        </div>
        {[0, 1, 2, 3].map((i) => (
          <Skeleton key={i} className="h-12 w-full rounded-xl" />
        ))}
      </div>
    </div>
  );
}
