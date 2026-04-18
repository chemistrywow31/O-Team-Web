/**
 * Error class for service-level errors with machine-readable error codes.
 *
 * @param code - Machine-readable error code (e.g., "INVALID_ZIP", "TEAM_NOT_FOUND")
 * @param message - Human-readable error description
 * @param status - HTTP status code (default: 400)
 */
export class ServiceError extends Error {
  constructor(
    public code: string,
    message: string,
    public status: number = 400,
  ) {
    super(message);
    this.name = "ServiceError";
  }
}
