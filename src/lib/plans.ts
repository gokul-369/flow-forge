import { isAdminEmail } from "./admin";

export type PlanId = "free" | "pro" | "team";

export interface PlanLimits {
  maxAgents: number;
  maxFlows: number;
  canPublishTemplates: boolean;
  canUseRestApiInvoke: boolean;
}

export const PLAN_LIMITS: Record<PlanId, PlanLimits> = {
  free: {
    maxAgents: 3,
    maxFlows: 2,
    canPublishTemplates: false,
    canUseRestApiInvoke: false,
  },
  pro: {
    maxAgents: Infinity,
    maxFlows: Infinity,
    canPublishTemplates: true,
    canUseRestApiInvoke: true,
  },
  team: {
    maxAgents: Infinity,
    maxFlows: Infinity,
    canPublishTemplates: true,
    canUseRestApiInvoke: true,
  },
};

export function normalizePlan(plan?: string | null, email?: string | null): PlanId {
  if (email && isAdminEmail(email)) return "pro";
  if (plan === "pro" || plan === "team") return plan;
  return "free";
}

export function getPlanLimits(plan?: string | null, email?: string | null): PlanLimits {
  return PLAN_LIMITS[normalizePlan(plan, email)];
}
