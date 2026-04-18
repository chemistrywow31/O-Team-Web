import type { ChatMessageResponse } from "@o-team/shared";
import { apiPost } from "./api-client";

/**
 * Send a chat message to a paused node's chat PTY session.
 *
 * @param runId - Run identifier
 * @param nodeId - Node identifier (must be in PAUSED_FOR_REVIEW state)
 * @param message - Chat message text to send
 * @returns Confirmation that the message was sent
 * @throws {ApiError} On non-2xx response (400 NODE_NOT_PAUSED, 404 RUN_NOT_FOUND, etc.)
 */
export async function sendChatMessage(
  runId: string,
  nodeId: string,
  message: string
): Promise<ChatMessageResponse> {
  return apiPost<ChatMessageResponse>(
    `/runs/${runId}/nodes/${nodeId}/chat`,
    { message }
  );
}

/**
 * Send a follow-up prompt to a paused node. Spawns a new claude -p process.
 *
 * @param runId - Run identifier
 * @param nodeId - Node identifier (must be PAUSED_FOR_REVIEW)
 * @param prompt - Follow-up prompt text
 * @returns Confirmation that the prompt was sent
 * @throws {ApiError} On non-2xx response (400 NODE_NOT_PAUSED, 404 RUN_NOT_FOUND, etc.)
 */
export async function sendFollowUpPrompt(
  runId: string,
  nodeId: string,
  prompt: string
): Promise<{ sent: boolean }> {
  return apiPost<{ sent: boolean }>(
    `/runs/${runId}/nodes/${nodeId}/prompt`,
    { prompt }
  );
}

/**
 * Cancel an in-progress follow-up prompt for a paused node.
 *
 * @param runId - Run identifier
 * @param nodeId - Node identifier (must be PAUSED_FOR_REVIEW)
 * @returns { cancelled: true } if a session was killed, { cancelled: false } if no-op
 * @throws {ApiError} On non-2xx response (400 NODE_NOT_PAUSED, 404 RUN_NOT_FOUND, etc.)
 */
export async function cancelPrompt(
  runId: string,
  nodeId: string
): Promise<{ cancelled: boolean }> {
  return apiPost<{ cancelled: boolean }>(
    `/runs/${runId}/nodes/${nodeId}/cancel-prompt`,
    {}
  );
}
