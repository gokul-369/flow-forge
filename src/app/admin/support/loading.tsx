import { Skeleton } from "@/components/ui/Skeleton";

export default function AdminSupportLoading() {
  return (
    <div className="mx-auto flex w-full max-w-[1600px] flex-1 flex-col gap-5 px-6 py-6 lg:h-[calc(100vh-16px)] lg:overflow-hidden">
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div className="space-y-2">
          <Skeleton className="h-7 w-48 rounded" />
          <Skeleton className="h-3.5 w-80 rounded" />
        </div>
        <Skeleton className="h-9 w-24 rounded-xl" />
      </div>

      <div className="flex min-h-0 flex-1 flex-col gap-5 lg:flex-row lg:overflow-hidden">
        <aside className="canvas-card flex min-h-0 w-full shrink-0 flex-col gap-3 rounded-2xl p-4 lg:h-full lg:w-[380px] xl:w-[400px]">
          <Skeleton className="h-9 w-full rounded-xl" />
          <div className="space-y-2">
            {[0, 1, 2, 3, 4].map((i) => (
              <div key={i} className="canvas-subcard space-y-2 rounded-xl p-3.5">
                <div className="flex items-center justify-between gap-2">
                  <Skeleton className="h-4 w-40 rounded" />
                  <Skeleton className="h-4 w-16 rounded-full" />
                </div>
                <Skeleton className="h-3 w-48 rounded" />
              </div>
            ))}
          </div>
        </aside>

        <div className="canvas-card flex min-h-0 min-w-0 flex-1 flex-col gap-4 rounded-2xl p-6">
          <Skeleton className="h-6 w-64 rounded" />
          <Skeleton className="h-24 w-full rounded-xl" />
          <Skeleton className="h-32 w-full rounded-xl" />
        </div>
      </div>
    </div>
  );
}
