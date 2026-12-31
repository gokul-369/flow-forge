import { Skeleton } from "@/components/ui/Skeleton";

export default function RunsLoading() {
  return (
    <div className="mx-auto flex w-full max-w-[1600px] flex-1 flex-col gap-4 px-6 py-5 lg:h-[calc(100vh-16px)] lg:max-h-[calc(100vh-16px)] lg:flex-none lg:overflow-hidden">
      {/* Header */}
      <div className="flex shrink-0 flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div className="space-y-2">
          <Skeleton className="h-7 w-60 rounded" />
          <Skeleton className="h-3.5 w-80 rounded" />
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Skeleton className="h-9 w-40 rounded-xl" />
          <Skeleton className="h-9 w-56 rounded-xl" />
          <Skeleton className="h-9 w-20 rounded-xl" />
          <Skeleton className="h-9 w-24 rounded-xl" />
        </div>
      </div>

      {/* 2-pane split matching runs/page.tsx */}
      <div className="flex min-h-0 flex-1 flex-col gap-5 lg:flex-row lg:overflow-hidden">
        <aside className="canvas-card flex min-h-0 w-full shrink-0 flex-col rounded-2xl p-4 lg:h-full lg:w-[380px] lg:overflow-hidden xl:w-[400px]">
          <div className="mb-3 px-1">
            <Skeleton className="h-3.5 w-28 rounded" />
          </div>
          <div className="space-y-2">
            {[0, 1, 2, 3, 4, 5].map((i) => (
              <div key={i} className="canvas-subcard space-y-2.5 rounded-xl p-3.5">
                <div className="flex items-center justify-between gap-2">
                  <Skeleton className="h-4 w-40 rounded" />
                  <Skeleton className="h-5 w-20 rounded-full" />
                </div>
                <Skeleton className="h-3 w-36 rounded" />
                <Skeleton className="h-2.5 w-28 rounded" />
              </div>
            ))}
          </div>
        </aside>

        <div className="canvas-card flex min-h-0 min-w-0 flex-1 flex-col gap-5 rounded-2xl p-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="space-y-2">
              <div className="flex items-center gap-2">
                <Skeleton className="h-6 w-48 rounded" />
                <Skeleton className="h-5 w-24 rounded-full" />
              </div>
              <Skeleton className="h-3 w-64 rounded" />
            </div>
            <div className="flex items-center gap-2">
              <Skeleton className="h-9 w-24 rounded-xl" />
              <Skeleton className="h-12 w-16 rounded-xl" />
              <Skeleton className="h-12 w-20 rounded-xl" />
              <Skeleton className="h-12 w-16 rounded-xl" />
            </div>
          </div>
          <div className="space-y-2.5">
            <Skeleton className="h-3 w-52 rounded" />
            <div className="canvas-subcard flex items-center gap-3 overflow-hidden rounded-2xl p-4">
              {[0, 1, 2, 3].map((i) => (
                <Skeleton key={i} className="h-16 w-44 shrink-0 rounded-xl" />
              ))}
            </div>
          </div>
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <Skeleton className="h-3.5 w-32 rounded" />
              <Skeleton className="h-7 w-16 rounded-lg" />
            </div>
            <Skeleton className="h-28 w-full rounded-xl" />
          </div>
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <Skeleton className="h-3.5 w-36 rounded" />
              <Skeleton className="h-7 w-16 rounded-lg" />
            </div>
            <Skeleton className="h-28 w-full rounded-xl" />
          </div>
        </div>
      </div>
    </div>
  );
}
