import { Skeleton } from "@/components/ui/Skeleton";

export default function RunsLoading() {
  return (
    <div className="mx-auto w-full max-w-6xl space-y-6 px-6 py-8">
      <div className="flex items-center justify-between">
        <Skeleton className="h-8 w-56" />
        <Skeleton className="h-9 w-64 rounded-xl" />
      </div>
      <Skeleton className="h-[460px] w-full rounded-2xl" />
    </div>
  );
}
