import { apiGet, apiPost } from "./api-client";
import type { Team, Workflow } from "@o-team/shared";

export interface OnboardingStatus {
  needsOnboarding: boolean;
  teamCount: number;
  workflowCount: number;
}

export interface LoadDemoResult {
  loaded: Team[];
  skipped: string[];
  workflow: Workflow | null;
}

export async function fetchOnboardingStatus(): Promise<OnboardingStatus> {
  return apiGet<OnboardingStatus>("/config/onboarding-status");
}

export async function loadDemoTeams(): Promise<LoadDemoResult> {
  return apiPost<LoadDemoResult>("/config/load-demo", {});
}
