import { create } from "zustand";
import { nanoid } from "nanoid";
import type { Workflow, WorkflowNode, WorkflowEdge, NodeConfig } from "@o-team/shared";
import * as workflowsApi from "../lib/workflows-api";
import type { ImportYamlResult } from "../lib/workflows-api";
import { useUIStore } from "./uiStore";

/** Default configuration for newly added nodes. */
const DEFAULT_NODE_CONFIG: NodeConfig = {
  command: "",
  workingDir: "",
  readPaths: [],
  writePaths: [],
  autoProceed: true,
  timeoutSeconds: 0,
  envOverrides: {},
  prompt: "",
};

/** Snapshot of deleted elements for undo support. */
interface DeletedElements {
  nodes: WorkflowNode[];
  edges: WorkflowEdge[];
}

/** Zustand store interface for workflow editing. */
interface WorkflowStore {
  currentWorkflow: Workflow | null;
  nodes: WorkflowNode[];
  edges: WorkflowEdge[];
  isDirty: boolean;
  isLoading: boolean;
  isGenerating: boolean;
  error: string | null;
  deletedElements: DeletedElements | null;

  loadWorkflow: (workflowId: string) => Promise<void>;
  createWorkflow: (name: string, description?: string) => Promise<Workflow>;
  updateWorkflow: () => Promise<void>;
  saveAsTemplate: (name: string) => Promise<Workflow>;
  updateNodes: (nodes: WorkflowNode[]) => void;
  updateEdges: (edges: WorkflowEdge[]) => void;
  updateNodeConfig: (nodeId: string, config: Partial<NodeConfig>) => void;
  updateNodeLabel: (nodeId: string, label: string) => void;
  addNode: (teamId: string, teamSlug: string, teamName: string, position: { x: number; y: number }) => void;
  addPromptNode: (label: string, prompt: string, position: { x: number; y: number }) => void;
  deleteElements: (nodeIds: string[], edgeIds: string[]) => void;
  undoDelete: () => void;
  fetchWorkflowList: (isTemplate: boolean) => Promise<Workflow[]>;
  loadFromTemplate: (template: Workflow) => void;
  deleteWorkflowById: (workflowId: string) => Promise<void>;
  resetWorkflow: () => void;
  clearError: () => void;
  generateNodePrompt: (nodeId: string) => Promise<void>;
  generateAllPrompts: () => Promise<void>;
  exportYaml: () => Promise<void>;
  importYaml: (yamlContent: string) => Promise<ImportYamlResult | null>;
  loadImportedWorkflow: (result: ImportYamlResult) => void;
}

export const useWorkflowStore = create<WorkflowStore>()((set, get) => ({
  currentWorkflow: null,
  nodes: [],
  edges: [],
  isDirty: false,
  isLoading: false,
  isGenerating: false,
  error: null,
  deletedElements: null,

  loadWorkflow: async (workflowId: string): Promise<void> => {
    set({ isLoading: true, error: null });
    try {
      const workflow = await workflowsApi.fetchWorkflow(workflowId);
      set({
        currentWorkflow: workflow,
        nodes: workflow.nodes,
        edges: workflow.edges,
        isDirty: false,
        isLoading: false,
      });
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : "Failed to load workflow";
      set({ error: message, isLoading: false });
    }
  },

  createWorkflow: async (name: string, description?: string): Promise<Workflow> => {
    const { nodes, edges } = get();
    const workflow = await workflowsApi.createWorkflow({
      name,
      description,
      nodes,
      edges,
    });
    set({ currentWorkflow: workflow, isDirty: false });
    return workflow;
  },

  updateWorkflow: async (): Promise<void> => {
    const { currentWorkflow, nodes, edges } = get();
    if (!currentWorkflow) return;
    const updated = await workflowsApi.updateWorkflow(currentWorkflow._id, {
      name: currentWorkflow.name,
      description: currentWorkflow.description,
      nodes,
      edges,
    });
    set({ currentWorkflow: updated, isDirty: false });
  },

  saveAsTemplate: async (name: string): Promise<Workflow> => {
    const { nodes, edges } = get();
    const template = await workflowsApi.createWorkflow({
      name,
      isTemplate: true,
      nodes,
      edges,
    });
    return template;
  },

  updateNodes: (nodes: WorkflowNode[]): void => {
    set({ nodes, isDirty: true });
  },

  updateEdges: (edges: WorkflowEdge[]): void => {
    set({ edges, isDirty: true });
  },

  updateNodeConfig: (nodeId: string, config: Partial<NodeConfig>): void => {
    set((state) => ({
      nodes: state.nodes.map((node) =>
        node.id === nodeId
          ? { ...node, config: { ...node.config, ...config } }
          : node
      ),
      isDirty: true,
    }));
  },

  addNode: (
    teamId: string,
    teamSlug: string,
    teamName: string,
    position: { x: number; y: number }
  ): void => {
    const newNode: WorkflowNode = {
      id: nanoid(),
      teamId,
      teamSlug,
      label: teamName,
      position,
      config: { ...DEFAULT_NODE_CONFIG },
    };
    set((state) => ({
      nodes: [...state.nodes, newNode],
      isDirty: true,
    }));
  },

  addPromptNode: (
    label: string,
    prompt: string,
    position: { x: number; y: number }
  ): void => {
    const newNode: WorkflowNode = {
      id: nanoid(),
      teamId: "__prompt__",
      teamSlug: "__prompt__",
      label: label || "Prompt Step",
      position,
      config: { ...DEFAULT_NODE_CONFIG, prompt },
    };
    set((state) => ({
      nodes: [...state.nodes, newNode],
      isDirty: true,
    }));
  },

  updateNodeLabel: (nodeId: string, label: string): void => {
    set((state) => ({
      nodes: state.nodes.map((n) =>
        n.id === nodeId ? { ...n, label } : n,
      ),
      isDirty: true,
    }));
  },

  deleteElements: (nodeIds: string[], edgeIds: string[]): void => {
    set((state) => {
      const nodeIdSet = new Set(nodeIds);
      const edgeIdSet = new Set(edgeIds);

      const deletedNodes = state.nodes.filter((n) => nodeIdSet.has(n.id));
      const remainingNodes = state.nodes.filter((n) => !nodeIdSet.has(n.id));

      // Remove explicitly specified edges AND edges connected to deleted nodes
      const deletedEdges = state.edges.filter(
        (e) =>
          edgeIdSet.has(e.id) ||
          nodeIdSet.has(e.source) ||
          nodeIdSet.has(e.target)
      );
      const remainingEdges = state.edges.filter(
        (e) =>
          !edgeIdSet.has(e.id) &&
          !nodeIdSet.has(e.source) &&
          !nodeIdSet.has(e.target)
      );

      return {
        nodes: remainingNodes,
        edges: remainingEdges,
        deletedElements: { nodes: deletedNodes, edges: deletedEdges },
        isDirty: true,
      };
    });
  },

  undoDelete: (): void => {
    set((state) => {
      if (!state.deletedElements) return state;
      return {
        nodes: [...state.nodes, ...state.deletedElements.nodes],
        edges: [...state.edges, ...state.deletedElements.edges],
        deletedElements: null,
      };
    });
  },

  fetchWorkflowList: async (isTemplate: boolean): Promise<Workflow[]> => {
    return workflowsApi.fetchWorkflows(isTemplate);
  },

  loadFromTemplate: (template: Workflow): void => {
    set({
      currentWorkflow: null,
      nodes: template.nodes.map((n) => ({ ...n })),
      edges: template.edges.map((e) => ({ ...e })),
      isDirty: true,
      deletedElements: null,
      error: null,
    });
  },

  deleteWorkflowById: async (workflowId: string): Promise<void> => {
    await workflowsApi.deleteWorkflow(workflowId);
    const { currentWorkflow } = get();
    if (currentWorkflow && currentWorkflow._id === workflowId) {
      get().resetWorkflow();
    }
  },

  resetWorkflow: (): void => {
    set({
      currentWorkflow: null,
      nodes: [],
      edges: [],
      isDirty: false,
      deletedElements: null,
      error: null,
    });
  },

  clearError: (): void => {
    set({ error: null });
  },

  generateNodePrompt: async (nodeId: string): Promise<void> => {
    set({ isGenerating: true });
    try {
      const { currentWorkflow } = get();
      if (!currentWorkflow) {
        useUIStore.getState().addToast({ type: "error", message: "Save the workflow first" });
        return;
      }
      const results = await workflowsApi.generatePrompts(currentWorkflow._id, { nodeIds: [nodeId] });
      const match = results.find((r) => r.nodeId === nodeId);
      if (match) {
        get().updateNodeConfig(nodeId, { prompt: match.prompt });
      }
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : "Failed to generate prompt";
      useUIStore.getState().addToast({ type: "error", message });
    } finally {
      set({ isGenerating: false });
    }
  },

  generateAllPrompts: async (): Promise<void> => {
    set({ isGenerating: true });
    try {
      const { currentWorkflow } = get();
      if (!currentWorkflow) {
        useUIStore.getState().addToast({ type: "error", message: "Save the workflow first" });
        return;
      }
      const results = await workflowsApi.generatePrompts(currentWorkflow._id, {});
      if (results.length === 0) {
        useUIStore.getState().addToast({ type: "info", message: "All nodes already have prompts" });
      } else {
        for (const result of results) {
          get().updateNodeConfig(result.nodeId, { prompt: result.prompt });
        }
        useUIStore.getState().addToast({ type: "success", message: `Generated prompts for ${results.length} nodes` });
      }
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : "Failed to generate prompts";
      useUIStore.getState().addToast({ type: "error", message });
    } finally {
      set({ isGenerating: false });
    }
  },

  exportYaml: async (): Promise<void> => {
    const { currentWorkflow } = get();
    if (!currentWorkflow) {
      useUIStore.getState().addToast({ type: "error", message: "Save the workflow first" });
      return;
    }
    try {
      await workflowsApi.exportWorkflowYaml(currentWorkflow._id);
      useUIStore.getState().addToast({ type: "success", message: "Workflow exported" });
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : "Failed to export workflow";
      useUIStore.getState().addToast({ type: "error", message });
    }
  },

  importYaml: async (yamlContent: string): Promise<ImportYamlResult | null> => {
    try {
      const result = await workflowsApi.importWorkflowYaml(yamlContent);
      return result;
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : "Failed to import YAML";
      useUIStore.getState().addToast({ type: "error", message });
      return null;
    }
  },

  loadImportedWorkflow: (result: ImportYamlResult): void => {
    set({
      currentWorkflow: null,
      nodes: result.nodes,
      edges: result.edges,
      isDirty: true,
      deletedElements: null,
      error: null,
    });
  },
}));
