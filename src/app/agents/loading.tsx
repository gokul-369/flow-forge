import { Skeleton } from "@/components/ui/Skeleton";

export default function AgentsLoading() {
  return (
    <div className="mx-auto flex min-h-screen w-full max-w-[1600px] flex-1 flex-col gap-5 px-6 py-7 lg:h-[calc(100vh-24px)] lg:min-h-0 lg:overflow-hidden lg:py-5">
      {/* Header matching AgentStudio.tsx */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div className="space-y-2">
          <Skeleton className="h-8 w-44 rounded" />
          <Skeleton className="h-4 w-96 rounded" />
        </div>
        <div className="flex items-center gap-2.5">
          <Skeleton className="h-9 w-32 rounded-xl" />
          <Skeleton className="h-9 w-28 rounded-xl" />
        </div>
      </div>

      {/* 3-pane cards matching AgentStudio.tsx */}
      <div className="flex min-h-0 flex-1 flex-col gap-4 lg:flex-row lg:gap-0">
        <aside className="canvas-card w-full rounded-2xl p-4 lg:mr-4 lg:flex lg:w-[340px] lg:shrink-0 lg:flex-col lg:overflow-hidden xl:w-[360px]">
          <Skeleton className="mb-3 h-3.5 w-32 rounded" />
          <Skeleton className="mb-3 h-9 w-full rounded-xl" />
          <div className="space-y-2">
            {[0, 1, 2].map((i) => (
              <div key={i} className="canvas-subcard flex items-start gap-3 rounded-xl p-3">
                <Skeleton className="h-9 w-9 shrink-0 rounded-xl" />
                <div className="min-w-0 flex-1 space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <Skeleton className="h-4 w-32 rounded" />
                    <Skeleton className="h-4 w-4 rounded" />
                  </div>
                  <div className="flex items-center gap-1.5">
                    <Skeleton className="h-5 w-28 rounded-md" />
                    <Skeleton className="h-5 w-10 rounded-md" />
                  </div>
                </div>
              </div>
            ))}
          </div>
        </aside>

        <div className="canvas-card flex-1 space-y-5 rounded-2xl p-6">
          <Skeleton className="h-8 w-56 rounded" />
          <div className="grid gap-4 sm:grid-cols-2">
            <Skeleton className="h-14 rounded-xl" />
            <Skeleton className="h-14 rounded-xl" />
          </div>
          <Skeleton className="h-48 rounded-xl" />
        </div>
      </div>
    </div>
  );
}
