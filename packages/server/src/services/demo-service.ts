import { fileURLToPath } from "url";
import path from "path";
import fs from "fs/promises";
import type { Team, Workflow } from "@o-team/shared";
import { TeamModel } from "../models/team.model.js";
import { WorkflowModel } from "../models/workflow.model.js";
import { WorkflowService } from "./workflow-service.js";
import { parseName, parsePreview, countAgents } from "../utils/claude-md-parser.js";
import { detectEntrySkill } from "../utils/entry-skill-detector.js";
import { detectClaudeAssets } from "../utils/claude-assets-detector.js";
import { config } from "../config.js";
import { logger } from "../logger.js";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ASSETS_DIR = path.resolve(__dirname, "../../assets/demo-teams");

const DEMO_SLUGS = ["scout", "analyst", "advisor"] as const;

/**
 * Service for managing built-in demo teams and sample workflows.
 * Provides idempotent registration of bundled demo content for onboarding.
 */
export class DemoService {
  /**
   * Registers demo teams from bundled assets. Idempotent by slug check.
   *
   * For each team (scout, analyst, advisor):
   * - Checks if a team with that slug already exists — skips if so
   * - Reads CLAUDE.md from the bundled assets directory
   * - Copies the entire demo team directory to data/teams/{slug}/
   * - Parses CLAUDE.md for name and preview
   * - Creates a TeamModel document with source: "demo"
   *
   * @returns Object with loaded teams and skipped slug names
   */
  static async loadDemoTeams(): Promise<{ loaded: Team[]; skipped: string[] }> {
    const loaded: Team[] = [];
    const skipped: string[] = [];

    for (const slug of DEMO_SLUGS) {
      // Idempotency check: skip if team with this slug already exists
      const existing = await TeamModel.findOne({ slug }).lean().exec();
      if (existing) {
        skipped.push(slug);
        continue;
      }

      const assetDir = path.join(ASSETS_DIR, slug);
      const claudeMdPath = path.join(assetDir, "CLAUDE.md");

      // Read CLAUDE.md from bundled assets
      const claudeMdContent = await fs.readFile(claudeMdPath, "utf-8");

      // Copy the entire demo team directory to data/teams/{slug}/
      const targetDir = path.resolve(config.dataRoot, "teams", slug);
      await fs.mkdir(targetDir, { recursive: true });
      await fs.cp(assetDir, targetDir, { recursive: true });

      // Parse CLAUDE.md metadata
      const name = parseName(claudeMdContent) ?? slug;
      const claudeMdPreview = parsePreview(claudeMdContent);
      const agentCount = await countAgents(targetDir);
      const entrySkill = await detectEntrySkill(targetDir);
      const claudeAssets = await detectClaudeAssets(targetDir);

      // Create team in database
      const team = await TeamModel.create({
        name,
        slug,
        source: "demo",
        sourceMeta: {},
        fsPath: targetDir,
        claudeMdPreview,
        agentCount,
        entrySkill,
        claudeAssets,
      });

      loaded.push(team as unknown as Team);
    }

    logger.info(`Demo teams loaded: ${loaded.length} new, ${skipped.length} skipped`);
    return { loaded, skipped };
  }

  /**
   * Creates the "Quick Insight" sample workflow template. Idempotent.
   *
   * Checks if a workflow template named "Quick Insight" already exists — skips if so.
   * Fetches team IDs by slug for scout, analyst, advisor.
   * Creates a 3-node sequential pipeline with pre-written prompts.
   *
   * @returns The created Workflow, or null if already existed
   */
  static async createSampleWorkflow(): Promise<Workflow | null> {
    // Idempotency check
    const existing = await WorkflowModel.findOne({
      name: "Quick Insight",
      isTemplate: true,
    })
      .lean()
      .exec();

    if (existing) {
      logger.info("Quick Insight template already exists, skipping");
      return null;
    }

    // Fetch team IDs by slug
    const teamMap = new Map<string, string>();
    for (const slug of DEMO_SLUGS) {
      const team = await TeamModel.findOne({ slug }).lean().exec();
      if (team) {
        teamMap.set(slug, String(team._id));
      }
    }

    const workflow = await WorkflowService.create({
      name: "Quick Insight",
      description:
        "A 3-step research pipeline: Scout gathers info, Analyst extracts insights, Advisor recommends actions.",
      isTemplate: true,
      nodes: [
        {
          id: "demo-scout",
          teamId: teamMap.get("scout") ?? "",
          teamSlug: "scout",
          label: "Scout",
          position: { x: 250, y: 100 },
          config: {
            command: "",
            workingDir: "",
            readPaths: [],
            writePaths: [],
            autoProceed: true,
            timeoutSeconds: 0,
            envOverrides: {},
            prompt:
              "Research the given topic thoroughly. Produce a structured brief with key findings, notable sources, and open questions.",
          },
        },
        {
          id: "demo-analyst",
          teamId: teamMap.get("analyst") ?? "",
          teamSlug: "analyst",
          label: "Analyst",
          position: { x: 250, y: 300 },
          config: {
            command: "",
            workingDir: "",
            readPaths: [],
            writePaths: [],
            autoProceed: true,
            timeoutSeconds: 0,
            envOverrides: {},
            prompt:
              "Analyze the research brief from the previous step. Identify patterns, trends, risks, and opportunities. Produce a structured analysis report.",
          },
        },
        {
          id: "demo-advisor",
          teamId: teamMap.get("advisor") ?? "",
          teamSlug: "advisor",
          label: "Advisor",
          position: { x: 250, y: 500 },
          config: {
            command: "",
            workingDir: "",
            readPaths: [],
            writePaths: [],
            autoProceed: false,
            timeoutSeconds: 0,
            envOverrides: {},
            prompt:
              "Synthesize the analysis into 3 actionable recommendations. Prioritize by impact. Include implementation steps and success metrics.",
          },
        },
      ],
      edges: [
        { id: "edge-scout-analyst", source: "demo-scout", target: "demo-analyst" },
        { id: "edge-analyst-advisor", source: "demo-analyst", target: "demo-advisor" },
      ],
    });

    logger.info("Quick Insight sample workflow template created");
    return workflow;
  }

  /**
   * Convenience method called at server startup.
   * If no teams exist in the database, loads demo teams and creates sample workflow.
   */
  static async autoSetup(): Promise<void> {
    const teamCount = await TeamModel.countDocuments();
    if (teamCount === 0) {
      logger.info("No teams found, running demo auto-setup");
      await DemoService.loadDemoTeams();
      await DemoService.createSampleWorkflow();
    }
  }
}
