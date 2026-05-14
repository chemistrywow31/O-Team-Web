import { create } from "zustand";
import type { Run, RunNodeStateEvent, RunStateEvent, RunsQueryParams } from "@o-team/shared";
import {
  createRun,
  fetchRuns,
  fetchRun,
  approveNode as apiApproveNode,
  rerunNode as apiRerunNode,
  skipNode as apiSkipNode,
  cancelRun as apiCancelRun,
  deleteRun as apiDeleteRun,
} from "../lib/runs-api";
import type { ExecutionMode } from "../lib/runs-api";

/** Zustand store interface for run management and real-time state updates. */
interface RunStore {
  activeRun: Run | null;
  runs: Run[];
  isLoading: boolean;
  error: string | null;

  startRun: (
    workflowId: string,
    mode?: ExecutionMode,
    taskName?: string,
    initialInput?: string,
  ) => Promise<Run>;
  clearActiveRun: () => void;
  handleNodeStateUpdate: (event: RunNodeStateEvent) => void;
  handleRunComplete: (event: RunStateEvent) => void;

  setActiveRun: (run: Run | null) => void;

  // Phase 5: approve/rerun/cancel controls
  approveNode: (runId: string, nodeId: string) => Promise<void>;
  rerunNode: (runId: string, nodeId: string) => Promise<void>;
  skipNode: (runId: string, nodeId: string) => Promise<void>;
  cancelRun: (runId: string) => Promise<void>;

  // Phase 9: history browsing
  historyRuns: Run[];
  historyTotal: number;
  historyLoading: boolean;
  selectedRunId: string | null;
  selectedRun: Run | null;
  selectedRunLoading: boolean;
  fetchHistoryRuns: (params?: RunsQueryParams) => Promise<void>;
  selectRun: (runId: string | null) => Promise<void>;

  // Phase 22: resume-from-node
  resumeRun: (workflowId: string, sourceRunId: string, startNodeIndex: number, mode?: ExecutionMode) => Promise<Run>;

  // Phase 16: run management actions
  deleteRun: (runId: string) => Promise<void>;
  cancelHistoryRun: (runId: string) => Promise<void>;

  // Dashboard state
  dashboardRuns: Run[];
  dashboardLoading: boolean;
  fetchDashboardRuns: () => Promise<void>;
  removeDashboardRun: (runId: string) => void;
  updateDashboardRun: (runId: string, updates: Partial<Run>) => void;
}

export const useRunStore = create<RunStore>()((set, get) => ({
  activeRun: null,
  runs: [],
  isLoading: false,
  error: null,

  // Phase 9: history state
  historyRuns: [],
  historyTotal: 0,
  historyLoading: false,
  selectedRunId: null,
  selectedRun: null,
  selectedRunLoading: false,

  // Dashboard state
  dashboardRuns: [],
  dashboardLoading: false,

  startRun: async (
    workflowId: string,
    mode: ExecutionMode = "step-by-step",
    taskName?: string,
    initialInput?: string,
  ): Promise<Run> => {
    set({ isLoading: true, error: null });
    try {
      const run = await createRun(workflowId, mode, taskName, undefined, undefined, initialInput);
      set({ activeRun: run, isLoading: false });
      return run;
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : "Failed to start run";
      set({ error: message, isLoading: false });
      throw err;
    }
  },

  resumeRun: async (
    workflowId: string,
    sourceRunId: string,
    startNodeIndex: number,
    mode: ExecutionMode = "step-by-step",
  ): Promise<Run> => {
    set({ isLoading: true, error: null });
    try {
      const run = await createRun(workflowId, mode, undefined, sourceRunId, startNodeIndex);
      set({ activeRun: run, isLoading: false });
      return run;
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : "Failed to resume run";
      set({ error: message, isLoading: false });
      throw err;
    }
  },

  clearActiveRun: (): void => {
    set({ activeRun: null });
  },

  setActiveRun: (run: Run | null): void => {
    set({ activeRun: run });
  },

  handleNodeStateUpdate: (event: RunNodeStateEvent): void => {
    // Apply the node patch to both `activeRun` (canvas execution view) and
    // `selectedRun` (history / chain-run detail panel) when their runIds match.
    const patchNode = (node: Run["nodes"][number]) => {
      if (node.id !== event.nodeId) return node;
      const next: Run["nodes"][number] = {
        ...node,
        state: event.state,
        ...(event.startedAt !== undefined && {
          log: { ...node.log, startedAt: new Date(event.startedAt) },
        }),
        ...(event.finishedAt !== undefined && {
          log: { ...node.log, finishedAt: new Date(event.finishedAt) },
        }),
        ...(event.costUsd !== undefined && { costUsd: event.costUsd }),
        ...(event.durationMs !== undefined && { durationMs: event.durationMs }),
      };
      // Surface / clear error metadata based on the transition's direction.
      if (event.state === "ERROR") {
        next.errorKind = event.errorKind ?? "GENERIC";
        next.errorMessage = event.errorMessage;
      } else if (node.state === "ERROR") {
        // Leaving ERROR (rerun, skip, resume) — drop stale classification.
        next.errorKind = undefined;
        next.errorMessage = undefined;
      }
      return next;
    };

    const state = get();
    const patch: Partial<typeof state> = {};
    if (state.activeRun && state.activeRun.runId === event.runId) {
      patch.activeRun = {
        ...state.activeRun,
        nodes: state.activeRun.nodes.map(patchNode),
      };
    }
    if (state.selectedRun && state.selectedRun.runId === event.runId) {
      patch.selectedRun = {
        ...state.selectedRun,
        nodes: state.selectedRun.nodes.map(patchNode),
      };
    }
    if (Object.keys(patch).length > 0) set(patch);
  },

  handleRunComplete: (event: RunStateEvent): void => {
    const state = get();
    const patch: Partial<typeof state> = {};
    if (state.activeRun && state.activeRun.runId === event.runId) {
      patch.activeRun = { ...state.activeRun, state: event.state };
    }
    if (state.selectedRun && state.selectedRun.runId === event.runId) {
      patch.selectedRun = { ...state.selectedRun, state: event.state };
    }
    if (Object.keys(patch).length > 0) set(patch);
  },

  approveNode: async (runId: string, nodeId: string): Promise<void> => {
    set({ isLoading: true, error: null });
    try {
      const run = await apiApproveNode(runId, nodeId);
      const state = get();
      const patch: Partial<typeof state> = { isLoading: false };
      if (!state.activeRun || state.activeRun.runId === runId) patch.activeRun = run;
      if (state.selectedRun && state.selectedRun.runId === runId) patch.selectedRun = run;
      set(patch);
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : "Failed to approve node";
      set({ error: message, isLoading: false });
      throw err;
    }
  },

  rerunNode: async (runId: string, nodeId: string): Promise<void> => {
    set({ isLoading: true, error: null });
    try {
      const run = await apiRerunNode(runId, nodeId);
      const state = get();
      const patch: Partial<typeof state> = { isLoading: false };
      if (!state.activeRun || state.activeRun.runId === runId) patch.activeRun = run;
      if (state.selectedRun && state.selectedRun.runId === runId) patch.selectedRun = run;
      set(patch);
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : "Failed to rerun node";
      set({ error: message, isLoading: false });
      throw err;
    }
  },

  skipNode: async (runId: string, nodeId: string): Promise<void> => {
    set({ isLoading: true, error: null });
    try {
      const run = await apiSkipNode(runId, nodeId);
      const state = get();
      const patch: Partial<typeof state> = { isLoading: false };
      if (!state.activeRun || state.activeRun.runId === runId) patch.activeRun = run;
      if (state.selectedRun && state.selectedRun.runId === runId) patch.selectedRun = run;
      set(patch);
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : "Failed to skip node";
      set({ error: message, isLoading: false });
      throw err;
    }
  },

  cancelRun: async (runId: string): Promise<void> => {
    set({ isLoading: true, error: null });
    try {
      const run = await apiCancelRun(runId);
      const state = get();
      const patch: Partial<typeof state> = { isLoading: false };
      if (!state.activeRun || state.activeRun.runId === runId) patch.activeRun = run;
      if (state.selectedRun && state.selectedRun.runId === runId) patch.selectedRun = run;
      set(patch);
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : "Failed to cancel run";
      set({ error: message, isLoading: false });
      throw err;
    }
  },

  fetchHistoryRuns: async (params?: RunsQueryParams): Promise<void> => {
    set({ historyLoading: true, error: null });
    try {
      const { runs, total } = await fetchRuns(params);
      set({ historyRuns: runs, historyTotal: total, historyLoading: false });
    } catch (err: unknown) {
      // Don't re-throw — history fetch failure is non-critical
      const message = err instanceof Error ? err.message : "Failed to fetch runs";
      set({ error: message, historyLoading: false });
    }
  },

  selectRun: async (runId: string | null): Promise<void> => {
    if (!runId) {
      set({ selectedRunId: null, selectedRun: null });
      return;
    }
    set({ selectedRunId: runId, selectedRunLoading: true, error: null });
    try {
      const run = await fetchRun(runId);
      set({ selectedRun: run, selectedRunLoading: false });
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : "Failed to fetch run";
      set({ error: message, selectedRunLoading: false });
      throw err;
    }
  },

  deleteRun: async (runId: string): Promise<void> => {
    try {
      await apiDeleteRun(runId);
      // Remove from historyRuns list
      set((state) => ({
        historyRuns: state.historyRuns.filter((r) => r.runId !== runId),
        historyTotal: state.historyTotal - 1,
        // Clear selection if deleted run was selected
        selectedRunId: state.selectedRunId === runId ? null : state.selectedRunId,
        selectedRun: state.selectedRunId === runId ? null : state.selectedRun,
      }));
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : "Failed to delete run";
      set({ error: message });
      throw err;
    }
  },

  cancelHistoryRun: async (runId: string): Promise<void> => {
    try {
      const run = await apiCancelRun(runId);
      // Update in historyRuns list
      set((state) => ({
        historyRuns: state.historyRuns.map((r) =>
          r.runId === runId ? run : r
        ),
        // Update selected run if it was the cancelled one
        selectedRun: state.selectedRunId === runId ? run : state.selectedRun,
      }));
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : "Failed to cancel run";
      set({ error: message });
      throw err;
    }
  },

  fetchDashboardRuns: async (): Promise<void> => {
    set({ dashboardLoading: true, error: null });
    try {
      const [runningResult, pausedResult] = await Promise.all([
        fetchRuns({ state: "RUNNING" }),
        fetchRuns({ state: "PAUSED" }),
      ]);
      const merged = [...runningResult.runs, ...pausedResult.runs].sort((a, b) => {
        const aTime = a.startedAt ? new Date(a.startedAt).getTime() : 0;
        const bTime = b.startedAt ? new Date(b.startedAt).getTime() : 0;
        return bTime - aTime;
      });
      set({ dashboardRuns: merged, dashboardLoading: false });
    } catch (err: unknown) {
      // Don't re-throw — dashboard fetch failure is non-critical
      const message = err instanceof Error ? err.message : "Failed to fetch dashboard runs";
      set({ error: message, dashboardLoading: false });
    }
  },

  removeDashboardRun: (runId: string): void => {
    set((state) => ({
      dashboardRuns: state.dashboardRuns.filter((r) => r.runId !== runId),
    }));
  },

  updateDashboardRun: (runId: string, updates: Partial<Run>): void => {
    set((state) => ({
      dashboardRuns: state.dashboardRuns.map((r) =>
        r.runId === runId ? { ...r, ...updates } : r
      ),
    }));
  },
}));
