import { stat } from "fs/promises";
import type { Socket } from "socket.io";
import { RunModel } from "../models/run.model.js";
import { logger } from "../logger.js";

/**
 * Handle catch-up logic when a client joins a run-level room.
 *
 * For each non-PENDING node in the run, checks the raw log file size
 * and emits a `catchup:required` event to the socket with { nodeId, logOffset }.
 * This tells the client how much log data exists so it can fetch missed output
 * via the REST log API.
 *
 * @param socket - The Socket.IO socket that joined the room
 * @param runId - The run ID extracted from the room name
 */
export async function handleRunRoomJoin(socket: Socket, runId: string): Promise<void> {
  const run = await RunModel.findOne({ runId }).exec();
  if (!run) {
    return;
  }

  let nodesWithLogs = 0;

  for (const node of run.nodes) {
    if (node.state === "PENDING") {
      continue;
    }

    let logOffset = 0;
    try {
      const fileStat = await stat(node.log.rawLogPath);
      logOffset = fileStat.size;
    } catch (err: unknown) {
      const error = err as NodeJS.ErrnoException;
      if (error.code === "ENOENT") {
        logOffset = 0;
      } else {
        throw err;
      }
    }

    socket.emit("catchup:required", { nodeId: node.id, logOffset });
    nodesWithLogs++;
  }

  logger.debug("Catchup check for run", { runId, nodesWithLogs });
}
