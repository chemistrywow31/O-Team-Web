import type {
  PromptChain,
  PromptChainDetail,
  ChainStep,
  ChainValidationResult,
  ChainImportResult,
  Run,
} from "@o-team/shared";
import { apiGet, apiPost, apiPut, apiDelete } from "./api-client";

interface ChainListResponse {
  chains: PromptChain[];
}

interface ChainDetailResponse {
  chain: PromptChainDetail;
}

export async function fetchChains(): Promise<PromptChain[]> {
  const res = await apiGet<ChainListResponse>("/chains");
  return res.chains;
}

export async function fetchChain(chainId: string): Promise<PromptChainDetail> {
  const res = await apiGet<ChainDetailResponse>(`/chains/${chainId}`);
  return res.chain;
}

export async function createChain(
  name: string,
  steps: ChainStep[],
): Promise<PromptChainDetail> {
  const res = await apiPost<ChainDetailResponse>("/chains", { name, steps });
  return res.chain;
}

export async function updateChain(
  chainId: string,
  name: string,
  steps: ChainStep[],
): Promise<PromptChainDetail> {
  const res = await apiPut<ChainDetailResponse>(`/chains/${chainId}`, {
    name,
    steps,
  });
  return res.chain;
}

export async function deleteChain(chainId: string): Promise<void> {
  await apiDelete(`/chains/${chainId}`);
}

export function chainDownloadUrl(chainId: string): string {
  return `/api/v1/chains/${chainId}/download`;
}

/**
 * Create a Run from a chain. The runner is kicked off server-side; the
 * returned Run is in RUNNING state. Navigate to `/runs/{runId}` to observe.
 */
export async function runChain(
  chainId: string,
  mode: "full-auto" | "step-by-step" = "full-auto",
  taskName?: string,
): Promise<Run> {
  const res = await apiPost<{ run: Run }>(`/chains/${chainId}/runs`, {
    mode,
    taskName,
  });
  return res.run;
}

/**
 * Dry-run validate a set of steps without persisting. Returns issues + warnings.
 */
export async function validateChain(
  name: string,
  steps: ChainStep[],
): Promise<ChainValidationResult> {
  return apiPost<ChainValidationResult>("/chains/validate", { name, steps });
}

/**
 * Import a pipeline YAML and (optionally) persist as a new chain.
 *
 * When `dryRun` is true, always returns the parsed result + validation.
 * When false, throws ApiError on blocking issues (the response payload carries
 * the validation object on the error details).
 */
export async function importChainYaml(
  yamlText: string,
  name?: string,
  dryRun = false,
): Promise<ChainImportResult | { chain: PromptChainDetail }> {
  if (dryRun) {
    return apiPost<ChainImportResult>("/chains/import", {
      yaml: yamlText,
      name,
      dryRun: true,
    });
  }
  return apiPost<{ chain: PromptChainDetail }>("/chains/import", {
    yaml: yamlText,
    name,
    dryRun: false,
  });
}
