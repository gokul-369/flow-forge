import { Skeleton } from "@/components/ui/Skeleton";

export default function OverviewLoading() {
  return (
    <div className="mx-auto w-full max-w-6xl px-6 py-10 space-y-8">
      <div className="space-y-3">
        <Skeleton className="h-6 w-32 rounded-full" />
        <Skeleton className="h-10 w-80" />
        <Skeleton className="h-4 w-96" />
      </div>
      <div className="grid gap-4 md:grid-cols-12">
        <Skeleton className="h-48 rounded-2xl md:col-span-6" />
        <Skeleton className="h-48 rounded-2xl md:col-span-6" />
        <Skeleton className="h-24 rounded-2xl md:col-span-6" />
        <Skeleton className="h-24 rounded-2xl md:col-span-6" />
      </div>
    </div>
  );
}
