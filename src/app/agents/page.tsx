import { Suspense } from "react";
import { AgentStudio } from "@/components/AgentStudio";

export default function AgentsPage() {
  return (
    <Suspense fallback={<div className="h-full w-full" />}>
      <AgentStudio />
    </Suspense>
  );
}
