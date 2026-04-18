import { RunModel } from "../models/run.model.js";
import { emitNodeState, emitRunState } from "../socket/run-events.js";
import { logger } from "../logger.js";

/**
 * Result of a recovery operation.
 */
export interface RecoveryResult {
  recovered: number;
}

/**
 * Recover runs that were active when the server crashed.
 *
 * Scans for RUNNING and PAUSED runs in MongoDB:
 * - RUNNING nodes are marked ERROR with "Server restarted during execution"
 * - Runs with RUNNING nodes have their state set to PAUSED
 * - PAUSED_FOR_REVIEW nodes are re-emitted for reconnecting clients
 * - ERROR, COMPLETE, PENDING, SKIPPED nodes are left untouched
 *
 * Must be called AFTER connectDb and setupSocketIO, BEFORE httpServer.listen.
 *
 * @returns Recovery result with count of recovered runs
 */
export async function recoverRuns(): Promise<RecoveryResult> {
  const runs = await RunModel.find({
    state: { $in: ["RUNNING", "PAUSED"] },
  }).exec();

  let recovered = 0;

  for (const run of runs) {
    let hadRunningNodes = false;

    for (const node of run.nodes) {
      if (node.state === "RUNNING") {
        hadRunningNodes = true;

        logger.info("Recovering node: RUNNING -> ERROR", {
          runId: run.runId,
          nodeId: node.id,
        });

        await RunModel.updateOne(
          { runId: run.runId, "nodes.id": node.id },
          {
            $set: {
              "nodes.$.state": "ERROR",
              "nodes.$.log.errorMessage": "Server restarted during execution",
            },
          },
        ).exec();

        emitNodeState(run.runId, node.id, "ERROR", {
          errorMessage: "Server restarted during execution",
        });
      } else if (node.state === "PAUSED_FOR_REVIEW") {
        // Re-emit for reconnecting clients
        emitNodeState(run.runId, node.id, "PAUSED_FOR_REVIEW");
      }
    }

    if (hadRunningNodes) {
      await RunModel.updateOne(
        { runId: run.runId },
        { $set: { state: "PAUSED" } },
      ).exec();

      emitRunState(run.runId, "PAUSED", {});
      recovered++;
    }
  }

  logger.info("Run recovery complete", {
    recoveredRuns: recovered,
    totalScanned: runs.length,
  });

  return { recovered };
}
