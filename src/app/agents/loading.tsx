import { Skeleton } from "@/components/ui/Skeleton";

export default function AgentsLoading() {
  return (
    <div className="mx-auto flex w-full max-w-[1600px] flex-1 flex-col lg:flex-row">
      <div className="w-full border-b border-white/[0.07] p-4 lg:w-76 lg:border-r lg:border-b-0 space-y-3">
        <Skeleton className="h-8 w-full" />
        <Skeleton className="h-20 w-full rounded-xl" />
        <Skeleton className="h-20 w-full rounded-xl" />
        <Skeleton className="h-20 w-full rounded-xl" />
      </div>
      <div className="flex-1 border-b border-white/[0.07] p-6 lg:border-r lg:border-b-0 space-y-5">
        <Skeleton className="h-8 w-56" />
        <div className="grid gap-4 sm:grid-cols-2">
          <Skeleton className="h-12 w-full rounded-xl" />
          <Skeleton className="h-12 w-full rounded-xl" />
        </div>
        <Skeleton className="h-48 w-full rounded-xl" />
      </div>
      <div className="w-full p-6 lg:w-[440px] space-y-4">
        <Skeleton className="h-6 w-40" />
        <Skeleton className="h-24 w-full rounded-xl" />
        <Skeleton className="h-10 w-full rounded-xl" />
        <Skeleton className="h-64 w-full rounded-xl" />
      </div>
    </div>
  );
}
