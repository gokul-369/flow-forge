import { Skeleton } from "@/components/ui/Skeleton";

export default function FlowsLoading() {
  return (
    <div className="flex flex-1 flex-col">
      <div className="flex items-center justify-between border-b border-white/[0.07] px-4 py-3">
        <div className="flex gap-2">
          <Skeleton className="h-9 w-52 rounded-xl" />
          <Skeleton className="h-9 w-44 rounded-xl" />
        </div>
        <div className="flex gap-2">
          <Skeleton className="h-9 w-28 rounded-xl" />
          <Skeleton className="h-9 w-24 rounded-xl" />
        </div>
      </div>
      <div className="flex flex-1 flex-col lg:flex-row">
        <div className="flex-1 p-8">
          <Skeleton className="h-full min-h-[460px] w-full rounded-2xl" />
        </div>
        <div className="w-full border-t border-white/[0.07] p-4 lg:w-[410px] lg:border-t-0 lg:border-l space-y-4">
          <Skeleton className="h-24 w-full rounded-xl" />
          <Skeleton className="h-10 w-full rounded-xl" />
          <Skeleton className="h-64 w-full rounded-xl" />
        </div>
      </div>
    </div>
  );
}
