import { Suspense } from "react";
import { FlowCanvas } from "@/components/FlowCanvas";

export default function FlowsPage() {
  return (
    <Suspense fallback={<div className="h-full w-full" />}>
      <FlowCanvas />
    </Suspense>
  );
}
