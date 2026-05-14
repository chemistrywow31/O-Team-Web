import { create } from "zustand";
import type { Schedule, CreateScheduleInput, UpdateScheduleInput } from "@o-team/shared";
import * as api from "../lib/schedules-api";

interface ScheduleStore {
  schedules: Schedule[];
  isLoading: boolean;
  error: string | null;

  fetchSchedules: () => Promise<void>;
  createSchedule: (input: CreateScheduleInput) => Promise<Schedule>;
  updateSchedule: (id: string, patch: UpdateScheduleInput) => Promise<Schedule>;
  deleteSchedule: (id: string) => Promise<void>;
  runNow: (id: string) => Promise<string>;
  clearError: () => void;
}

export const useScheduleStore = create<ScheduleStore>()((set, get) => ({
  schedules: [],
  isLoading: false,
  error: null,

  fetchSchedules: async (): Promise<void> => {
    set({ isLoading: true, error: null });
    try {
      const schedules = await api.fetchSchedules();
      set({ schedules, isLoading: false });
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : "Failed to fetch schedules";
      set({ error: message, isLoading: false });
    }
  },

  createSchedule: async (input: CreateScheduleInput): Promise<Schedule> => {
    set({ error: null });
    try {
      const schedule = await api.createSchedule(input);
      set((state) => ({ schedules: [schedule, ...state.schedules] }));
      return schedule;
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : "Failed to create schedule";
      set({ error: message });
      throw err;
    }
  },

  updateSchedule: async (id: string, patch: UpdateScheduleInput): Promise<Schedule> => {
    set({ error: null });
    try {
      const updated = await api.updateSchedule(id, patch);
      set((state) => ({
        schedules: state.schedules.map((s) => (s._id === id ? updated : s)),
      }));
      return updated;
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : "Failed to update schedule";
      set({ error: message });
      throw err;
    }
  },

  deleteSchedule: async (id: string): Promise<void> => {
    set({ error: null });
    try {
      await api.deleteSchedule(id);
      set((state) => ({ schedules: state.schedules.filter((s) => s._id !== id) }));
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : "Failed to delete schedule";
      set({ error: message });
      throw err;
    }
  },

  runNow: async (id: string): Promise<string> => {
    set({ error: null });
    try {
      const { runId } = await api.runScheduleNow(id);
      // Optimistic refresh so the "last run" column updates promptly.
      void get().fetchSchedules();
      return runId;
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : "Failed to run schedule";
      set({ error: message });
      throw err;
    }
  },

  clearError: (): void => set({ error: null }),
}));
