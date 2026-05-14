import { create } from "zustand";
import type { Team } from "@o-team/shared";
import * as teamsApi from "../lib/teams-api";
import { isBatchImportResponse } from "../lib/teams-api";

/** Team with full CLAUDE.md content for detail view. */
interface TeamDetail extends Team {
  claudeMdFull: string;
}

/** Result of a batch import operation. */
export interface BatchResult {
  importedCount: number;
  errorCount: number;
  errors: { name: string; error: string }[];
}

/** Zustand store interface for team management. */
interface TeamStore {
  teams: Team[];
  selectedTeamId: string | null;
  selectedTeam: TeamDetail | null;
  isLoading: boolean;
  error: string | null;

  fetchTeams: () => Promise<void>;
  uploadTeam: (source: "zip", file: File, name?: string) => Promise<void>;
  importTeam: (
    source: "git" | "local",
    params: { gitUrl?: string; localPath?: string; name?: string }
  ) => Promise<BatchResult | null>;
  batchImportLocal: (localPath: string) => Promise<BatchResult>;
  batchUploadZips: (files: File[]) => Promise<BatchResult>;
  selectTeam: (id: string | null) => Promise<void>;
  deleteTeam: (id: string) => Promise<void>;
  /**
   * Ensure the cached team has `claudeAssets` populated. Fetches detail
   * (which triggers server-side lazy backfill) and merges the result back
   * into `teams`. No-op when the team already has claudeAssets cached.
   */
  ensureTeamAssets: (id: string) => Promise<void>;
  clearError: () => void;
}

export const useTeamStore = create<TeamStore>()((set, get) => ({
  teams: [],
  selectedTeamId: null,
  selectedTeam: null,
  isLoading: false,
  error: null,

  fetchTeams: async (): Promise<void> => {
    set({ isLoading: true, error: null });
    try {
      const teams = await teamsApi.fetchTeams();
      set({ teams, isLoading: false });
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : "Failed to fetch teams";
      set({ error: message, isLoading: false });
    }
  },

  uploadTeam: async (_source: "zip", file: File, name?: string): Promise<void> => {
    set({ isLoading: true, error: null });
    try {
      await teamsApi.uploadTeamZip(file, name);
      await get().fetchTeams();
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : "Failed to upload team";
      set({ error: message, isLoading: false });
      throw err;
    }
  },

  importTeam: async (
    source: "git" | "local",
    params: { gitUrl?: string; localPath?: string; name?: string }
  ): Promise<BatchResult | null> => {
    set({ isLoading: true, error: null });
    try {
      if (source === "git" && params.gitUrl) {
        await teamsApi.importTeamGit(params.gitUrl, params.name);
      } else if (source === "local" && params.localPath) {
        const res = await teamsApi.importTeamLocal(params.localPath, params.name);
        // Auto-detect may return batch result when path has subdirectories
        if (isBatchImportResponse(res)) {
          await get().fetchTeams();
          return {
            importedCount: res.imported.length,
            errorCount: res.errors.length,
            errors: res.errors,
          };
        }
      }
      await get().fetchTeams();
      return null;
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : "Failed to import team";
      set({ error: message, isLoading: false });
      throw err;
    }
  },

  batchImportLocal: async (localPath: string): Promise<BatchResult> => {
    set({ isLoading: true, error: null });
    try {
      const result = await teamsApi.batchImportLocal(localPath);
      await get().fetchTeams();
      return {
        importedCount: result.imported.length,
        errorCount: result.errors.length,
        errors: result.errors,
      };
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : "Failed to batch import";
      set({ error: message, isLoading: false });
      throw err;
    }
  },

  batchUploadZips: async (files: File[]): Promise<BatchResult> => {
    set({ isLoading: true, error: null });
    try {
      const result = await teamsApi.batchUploadZips(files);
      await get().fetchTeams();
      return {
        importedCount: result.imported.length,
        errorCount: result.errors.length,
        errors: result.errors,
      };
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : "Failed to batch upload";
      set({ error: message, isLoading: false });
      throw err;
    }
  },

  ensureTeamAssets: async (id: string): Promise<void> => {
    const cached = get().teams.find((t) => t._id === id);
    const cachedAssets = cached?.claudeAssets;
    const hasAnyAssets =
      !!cachedAssets &&
      (cachedAssets.agents.length > 0 ||
        cachedAssets.skills.length > 0 ||
        cachedAssets.rules.length > 0);
    if (hasAnyAssets) return;
    try {
      const detail = await teamsApi.fetchTeamDetail(id);
      if (!detail.claudeAssets) return;
      set((state) => ({
        teams: state.teams.map((t) =>
          t._id === id ? { ...t, claudeAssets: detail.claudeAssets } : t,
        ),
      }));
    } catch {
      // Silent — caller can still render without assets
    }
  },

  selectTeam: async (id: string | null): Promise<void> => {
    if (id === null) {
      set({ selectedTeamId: null, selectedTeam: null });
      return;
    }
    set({ selectedTeamId: id, isLoading: true, error: null });
    try {
      const team = await teamsApi.fetchTeamDetail(id);
      set({ selectedTeam: team, isLoading: false });
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : "Failed to fetch team detail";
      set({ error: message, isLoading: false, selectedTeamId: null });
    }
  },

  deleteTeam: async (id: string): Promise<void> => {
    set({ isLoading: true, error: null });
    try {
      await teamsApi.deleteTeam(id);
      const currentSelected = get().selectedTeamId;
      set((state) => ({
        teams: state.teams.filter((t) => t._id !== id),
        selectedTeamId: currentSelected === id ? null : state.selectedTeamId,
        selectedTeam: currentSelected === id ? null : state.selectedTeam,
        isLoading: false,
      }));
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : "Failed to delete team";
      set({ error: message, isLoading: false });
    }
  },

  clearError: (): void => {
    set({ error: null });
  },
}));
