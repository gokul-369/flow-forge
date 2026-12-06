import { Skeleton } from "@/components/ui/Skeleton";

export default function IntegrationsLoading() {
  return (
    <div className="mx-auto w-full max-w-6xl px-6 py-8 space-y-6">
      <div className="space-y-2">
        <Skeleton className="h-8 w-72" />
        <Skeleton className="h-4 w-96" />
      </div>
      <div className="grid gap-8 lg:grid-cols-2">
        <Skeleton className="h-[520px] rounded-2xl" />
        <Skeleton className="h-[520px] rounded-2xl" />
      </div>
    </div>
  );
}
