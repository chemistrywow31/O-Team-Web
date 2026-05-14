import type { Workflow, WorkflowNode, WorkflowEdge, EffortLevel } from "@o-team/shared";
import { EFFORT_LEVELS } from "@o-team/shared";
import yaml from "js-yaml";
import { WorkflowModel } from "../models/workflow.model.js";
import { RunModel } from "../models/run.model.js";
import { TeamModel } from "../models/team.model.js";
import { ServiceError } from "./team-service.js";

/** Input data for creating a new workflow. */
interface CreateWorkflowData {
  name: string;
  description?: string;
  isTemplate?: boolean;
  nodes: WorkflowNode[];
  edges: WorkflowEdge[];
}

/** Input data for updating an existing workflow. */
interface UpdateWorkflowData {
  name: string;
  description?: string;
  nodes: WorkflowNode[];
  edges: WorkflowEdge[];
}

/** Optional filter for listing workflows. */
interface WorkflowFilter {
  isTemplate?: boolean;
}

/** YAML schema v1 structure for workflow export/import. */
interface WorkflowYamlSchema {
  version: string;
  name: string;
  description?: string;
  nodes: Array<{
    id: string;
    teamSlug: string;
    label: string;
    position: { x: number; y: number };
    config: {
      prompt?: string;
      autoProceed?: boolean;
      timeoutSeconds?: number;
      envOverrides?: Record<string, string>;
      model?: string;
      effort?: EffortLevel;
    };
  }>;
  edges: Array<{
    id: string;
    source: string;
    target: string;
  }>;
}

const EFFORT_SET = new Set<string>(EFFORT_LEVELS);

function normalizeEffort(value: unknown): EffortLevel | undefined {
  if (typeof value !== "string") return undefined;
  return EFFORT_SET.has(value) ? (value as EffortLevel) : undefined;
}

function normalizeModel(value: unknown): string | undefined {
  if (typeof value !== "string") return undefined;
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : undefined;
}

/** Result of importing a YAML workflow. */
export interface ImportResult {
  name: string;
  description: string;
  nodes: WorkflowNode[];
  edges: WorkflowEdge[];
  unresolvedTeams: string[];
}

/**
 * Service class encapsulating all Workflow CRUD operations.
 * All methods are static since no instance state is needed.
 */
export class WorkflowService {
  /**
   * Create a new workflow document.
   *
   * @param data - Workflow creation data
   * @returns The created Workflow document
   */
  static async create(data: CreateWorkflowData): Promise<Workflow> {
    const doc = await WorkflowModel.create(data);
    return doc as unknown as Workflow;
  }

  /**
   * Get all workflows, optionally filtered by isTemplate.
   *
   * @param filter - Optional filter with isTemplate flag
   * @returns Array of Workflow documents sorted by updatedAt descending
   */
  static async getAll(filter?: WorkflowFilter): Promise<Workflow[]> {
    const query: Record<string, unknown> = {};
    if (filter?.isTemplate !== undefined) {
      query.isTemplate = filter.isTemplate;
    }
    return WorkflowModel.find(query).sort({ updatedAt: -1 }).lean().exec();
  }

  /**
   * Get a workflow by its ID.
   *
   * @param workflowId - MongoDB ObjectId string
   * @returns The Workflow document
   * @throws ServiceError with code WORKFLOW_NOT_FOUND if not found
   */
  static async getById(workflowId: string): Promise<Workflow> {
    const doc = await WorkflowModel.findById(workflowId).lean().exec();
    if (!doc) {
      throw new ServiceError("WORKFLOW_NOT_FOUND", "Workflow not found", 404);
    }
    return doc as Workflow;
  }

  /**
   * Update a workflow by its ID. Checks for active runs before modifying.
   *
   * @param workflowId - MongoDB ObjectId string
   * @param data - Fields to update
   * @returns The updated Workflow document
   * @throws ServiceError with code WORKFLOW_HAS_ACTIVE_RUN (409) if active run exists
   * @throws ServiceError with code WORKFLOW_NOT_FOUND (404) if workflow does not exist
   */
  static async update(workflowId: string, data: UpdateWorkflowData): Promise<Workflow> {
    await WorkflowService.checkActiveRun(workflowId);

    const doc = await WorkflowModel.findByIdAndUpdate(
      workflowId,
      {
        $set: {
          name: data.name,
          description: data.description ?? "",
          nodes: data.nodes,
          edges: data.edges,
        },
      },
      { new: true, runValidators: true },
    )
      .lean()
      .exec();

    if (!doc) {
      throw new ServiceError("WORKFLOW_NOT_FOUND", "Workflow not found", 404);
    }
    return doc as Workflow;
  }

  /**
   * Delete a workflow by its ID. Checks for active runs before deleting.
   *
   * @param workflowId - MongoDB ObjectId string
   * @throws ServiceError with code WORKFLOW_HAS_ACTIVE_RUN (409) if active run exists
   * @throws ServiceError with code WORKFLOW_NOT_FOUND (404) if workflow does not exist
   */
  static async deleteById(workflowId: string): Promise<void> {
    await WorkflowService.checkActiveRun(workflowId);

    const doc = await WorkflowModel.findByIdAndDelete(workflowId).lean().exec();
    if (!doc) {
      throw new ServiceError("WORKFLOW_NOT_FOUND", "Workflow not found", 404);
    }

    // Disable any schedules bound to this workflow so cron doesn't keep firing
    // against a phantom workflowId. We soft-disable rather than delete so the
    // user can see in the UI what was auto-cleared.
    const { ScheduleService } = await import("./schedule-service.js");
    await ScheduleService.disableForWorkflow(workflowId);
  }

  /**
   * Export a workflow as YAML string (version "1" schema).
   *
   * @param workflowId - MongoDB ObjectId string
   * @returns Object with yaml string and slug derived from workflow name
   * @throws ServiceError with code WORKFLOW_NOT_FOUND if not found
   */
  static async exportYaml(workflowId: string): Promise<{ yaml: string; slug: string }> {
    const workflow = await WorkflowService.getById(workflowId);

    const yamlObj: WorkflowYamlSchema = {
      version: "1",
      name: workflow.name,
      description: workflow.description,
      nodes: workflow.nodes.map((n) => ({
        id: n.id,
        teamSlug: n.teamSlug,
        label: n.label,
        position: { x: n.position.x, y: n.position.y },
        config: {
          prompt: n.config.prompt,
          autoProceed: n.config.autoProceed,
          timeoutSeconds: n.config.timeoutSeconds,
          envOverrides: n.config.envOverrides,
          ...(n.config.model ? { model: n.config.model } : {}),
          ...(n.config.effort ? { effort: n.config.effort } : {}),
        },
      })),
      edges: workflow.edges.map((e) => ({
        id: e.id,
        source: e.source,
        target: e.target,
      })),
    };

    const slug = workflow.name
      .toLowerCase()
      .replace(/[^a-z0-9-\s]/g, "")
      .replace(/\s+/g, "-")
      .replace(/-+/g, "-")
      .replace(/^-|-$/g, "")
      .slice(0, 50);

    return { yaml: yaml.dump(yamlObj, { lineWidth: -1 }), slug };
  }

  /**
   * Import a YAML string and resolve team slugs to team IDs.
   *
   * @param yamlString - YAML content string
   * @returns Import result with resolved nodes, edges, and unresolved team slugs
   * @throws ServiceError with code INVALID_YAML for malformed YAML syntax
   * @throws ServiceError with code INVALID_YAML_SCHEMA for missing/invalid fields
   */
  static async importYaml(yamlString: string): Promise<ImportResult> {
    let parsed: Record<string, unknown>;
    try {
      parsed = yaml.load(yamlString) as Record<string, unknown>;
    } catch {
      throw new ServiceError("INVALID_YAML", "Invalid YAML syntax", 400);
    }

    // Validate schema
    if (!parsed || !parsed.version) {
      throw new ServiceError("INVALID_YAML_SCHEMA", "Missing required field: version", 400);
    }
    if (String(parsed.version) !== "1") {
      throw new ServiceError(
        "INVALID_YAML_SCHEMA",
        `Unsupported YAML schema version: ${parsed.version}`,
        400,
      );
    }
    if (!parsed.name) {
      throw new ServiceError("INVALID_YAML_SCHEMA", "Missing required field: name", 400);
    }
    const nodes = parsed.nodes as Array<Record<string, unknown>> | undefined;
    if (!nodes || !Array.isArray(nodes) || nodes.length === 0) {
      throw new ServiceError("INVALID_YAML_SCHEMA", "nodes must be a non-empty array", 400);
    }

    // Collect unique team slugs
    const slugs = [...new Set(nodes.map((n) => String(n.teamSlug || "")))].filter(Boolean);

    // Batch-resolve team slugs to IDs
    const teams = await TeamModel.find({ slug: { $in: slugs } }).lean().exec();
    const slugToTeam = new Map<string, string>();
    for (const team of teams) {
      slugToTeam.set(team.slug, String(team._id));
    }

    // Map nodes
    const resolvedNodes: WorkflowNode[] = nodes.map((n) => {
      const nodeSlug = String(n.teamSlug || "");
      const cfg = (n.config || {}) as Record<string, unknown>;
      const model = normalizeModel(cfg.model);
      const effort = normalizeEffort(cfg.effort);
      return {
        id: String(n.id || ""),
        teamId: slugToTeam.get(nodeSlug) || "",
        teamSlug: nodeSlug,
        label: String(n.label || ""),
        position: {
          x: Number((n.position as Record<string, number>)?.x ?? 0),
          y: Number((n.position as Record<string, number>)?.y ?? 0),
        },
        config: {
          prompt: String(cfg.prompt ?? ""),
          autoProceed: Boolean(cfg.autoProceed ?? false),
          timeoutSeconds: Number(cfg.timeoutSeconds ?? 0),
          envOverrides: (cfg.envOverrides as Record<string, string>) ?? {},
          command: "",
          workingDir: "",
          readPaths: [],
          writePaths: [],
          ...(model ? { model } : {}),
          ...(effort ? { effort } : {}),
        },
      };
    });

    // Compute unresolved teams
    const unresolvedTeams = slugs.filter((s) => !slugToTeam.has(s));

    // Map edges
    const parsedEdges = (parsed.edges || []) as Array<Record<string, unknown>>;
    const resolvedEdges: WorkflowEdge[] = parsedEdges.map((e) => ({
      id: String(e.id || ""),
      source: String(e.source || ""),
      target: String(e.target || ""),
    }));

    return {
      name: String(parsed.name),
      description: String(parsed.description || ""),
      nodes: resolvedNodes,
      edges: resolvedEdges,
      unresolvedTeams,
    };
  }

  /**
   * Check if the workflow has an active run (PENDING or RUNNING).
   * Throws WORKFLOW_HAS_ACTIVE_RUN if one is found.
   */
  private static async checkActiveRun(workflowId: string): Promise<void> {
    const activeRun = await RunModel.findOne({
      workflowId,
      state: { $in: ["PENDING", "RUNNING"] },
    })
      .lean()
      .exec();

    if (activeRun) {
      throw new ServiceError(
        "WORKFLOW_HAS_ACTIVE_RUN",
        "Cannot modify workflow with an active run",
        409,
      );
    }
  }
}
