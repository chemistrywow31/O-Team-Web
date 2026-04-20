import { create } from "zustand";

interface Toast {
  id: string;
  type: "success" | "error" | "info" | "warning";
  message: string;
  action?: { label: string; onClick: () => void };
  autoDismiss: number | false;
}

/** Input type for addToast: autoDismiss is optional (defaults assigned by type). */
type ToastInput = Omit<Toast, "id" | "autoDismiss"> & {
  autoDismiss?: number | false;
};

/** Per-node activity displayed on the canvas node. */
interface NodeActivity {
  toolName: string;
  timestamp: number;
}

/** State for the floating file preview window. */
export interface FloatingPreviewState {
  fileName: string;
  absolutePath?: string;
  runId?: string;
  filePath?: string;
  x: number;
  y: number;
  width: number;
  height: number;
}

interface UIStore {
  selectedNodeId: string | null;
  executionPanelHeight: number;
  libraryPanelWidth: number;
  activeTab: "chat" | "preview";
  chatPopupOpen: boolean;
  nodeActivities: Record<string, NodeActivity | null>;
  toasts: Toast[];
  isConnected: boolean;
  reconnectAttempts: number;
  isSyncStale: boolean;
  floatingPreview: FloatingPreviewState | null;
  /** Workflow node id whose Team internals panel is open, or null when closed. */
  teamInternalsNodeId: string | null;
  selectNode: (id: string | null) => void;
  setExecutionPanelHeight: (height: number) => void;
  setLibraryPanelWidth: (width: number) => void;
  setActiveTab: (tab: "chat" | "preview") => void;
  setChatPopupOpen: (open: boolean) => void;
  setNodeActivity: (nodeId: string, toolName: string | null) => void;
  clearAllActivities: () => void;
  addToast: (toast: ToastInput) => void;
  dismissToast: (id: string) => void;
  setConnected: (connected: boolean) => void;
  setReconnectAttempts: (count: number) => void;
  setSyncStale: (val: boolean) => void;
  openFloatingPreview: (file: Pick<FloatingPreviewState, "fileName" | "absolutePath" | "runId" | "filePath">) => void;
  closeFloatingPreview: () => void;
  setFloatingPreviewRect: (rect: Partial<Pick<FloatingPreviewState, "x" | "y" | "width" | "height">>) => void;
  openTeamInternals: (nodeId: string) => void;
  closeTeamInternals: () => void;
}

export const useUIStore = create<UIStore>()((set) => ({
  selectedNodeId: null,
  executionPanelHeight: 40,
  libraryPanelWidth: 220,
  activeTab: "chat",
  chatPopupOpen: true,
  nodeActivities: {},
  toasts: [],
  isConnected: true,
  reconnectAttempts: 0,
  isSyncStale: false,
  floatingPreview: null,
  teamInternalsNodeId: null,
  selectNode: (id) => set({ selectedNodeId: id }),
  setExecutionPanelHeight: (height) => set({ executionPanelHeight: height }),
  setLibraryPanelWidth: (width) => set({ libraryPanelWidth: width }),
  setActiveTab: (tab) => set({ activeTab: tab }),
  setChatPopupOpen: (open) => set({ chatPopupOpen: open }),
  setNodeActivity: (nodeId, toolName) =>
    set((state) => ({
      nodeActivities: {
        ...state.nodeActivities,
        [nodeId]: toolName ? { toolName, timestamp: Date.now() } : null,
      },
    })),
  clearAllActivities: () => set({ nodeActivities: {} }),
  addToast: (toast) =>
    set((state) => {
      const autoDismiss =
        toast.autoDismiss !== undefined
          ? toast.autoDismiss
          : toast.type === "error"
            ? false
            : toast.type === "success"
              ? 3000
              : 5000;
      const newToast = { ...toast, autoDismiss, id: crypto.randomUUID() };
      const current = [...state.toasts];
      if (current.length >= 3) {
        const nonErrorIdx = current.findIndex((t) => t.type !== "error");
        if (nonErrorIdx >= 0) {
          current.splice(nonErrorIdx, 1);
        } else {
          current.shift();
        }
      }
      return { toasts: [...current, newToast] };
    }),
  dismissToast: (id) =>
    set((state) => ({
      toasts: state.toasts.filter((t) => t.id !== id),
    })),
  setConnected: (connected) => set({ isConnected: connected }),
  setReconnectAttempts: (count) => set({ reconnectAttempts: count }),
  setSyncStale: (val) => set({ isSyncStale: val }),
  openFloatingPreview: (file) =>
    set((state) => {
      const prev = state.floatingPreview;
      return {
        floatingPreview: {
          ...file,
          x: prev?.x ?? Math.max(window.innerWidth - 320 - 520, 60),
          y: prev?.y ?? 80,
          width: prev?.width ?? 480,
          height: prev?.height ?? 400,
        },
      };
    }),
  closeFloatingPreview: () => set({ floatingPreview: null }),
  setFloatingPreviewRect: (rect) =>
    set((state) => {
      if (!state.floatingPreview) return state;
      return {
        floatingPreview: { ...state.floatingPreview, ...rect },
      };
    }),
  openTeamInternals: (nodeId) => set({ teamInternalsNodeId: nodeId }),
  closeTeamInternals: () => set({ teamInternalsNodeId: null }),
}));
