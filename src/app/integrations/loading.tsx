import { Skeleton } from "@/components/ui/Skeleton";

export default function IntegrationsLoading() {
  return (
    <div className="mx-auto w-full max-w-[1600px] px-6 py-8 lg:px-8">
      {/* Header + Tabs matching integrations/page.tsx */}
      <div className="mb-8 flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div className="space-y-2">
          <Skeleton className="h-9 w-64 rounded" />
          <Skeleton className="h-4 w-96 rounded" />
        </div>
        <Skeleton className="h-10 w-80 rounded-xl" />
      </div>

      {/* 4/8 split matching integrations/page.tsx */}
      <div className="grid gap-6 lg:grid-cols-12">
        <div className="space-y-3 lg:col-span-4">
          <Skeleton className="h-3.5 w-40 rounded" />
          {[0, 1, 2].map((i) => (
            <div key={i} className="canvas-card flex items-center justify-between rounded-2xl p-4">
              <div className="flex min-w-0 items-center gap-3">
                <Skeleton className="h-9 w-9 shrink-0 rounded-xl" />
                <div className="space-y-2">
                  <Skeleton className="h-4 w-32 rounded" />
                  <Skeleton className="h-3 w-44 rounded" />
                </div>
              </div>
              <div className="flex shrink-0 items-center gap-1.5">
                <Skeleton className="h-7 w-7 rounded-lg" />
                <Skeleton className="h-7 w-7 rounded-lg" />
              </div>
            </div>
          ))}
        </div>

        <div className="canvas-card space-y-5 rounded-2xl p-6 lg:col-span-8">
          <div className="space-y-2">
            <Skeleton className="h-6 w-48 rounded" />
            <Skeleton className="h-3.5 w-80 rounded" />
          </div>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {[0, 1, 2, 3, 4, 5, 6, 7].map((i) => (
              <Skeleton key={i} className="h-24 rounded-xl" />
            ))}
          </div>
          <div className="grid gap-3.5 sm:grid-cols-2">
            <Skeleton className="h-14 rounded-xl" />
            <Skeleton className="h-14 rounded-xl" />
          </div>
        </div>
      </div>
    </div>
  );
}
