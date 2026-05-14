const BASE_URL = "/api/v1";

/**
 * Typed error thrown by API client on non-2xx HTTP responses.
 */
export class ApiError extends Error {
  constructor(
    public code: string,
    message: string,
    public status: number,
    public details?: unknown
  ) {
    super(message);
    this.name = "ApiError";
  }
}

/**
 * Parse response body and throw ApiError on non-2xx status codes.
 * Returns undefined for 204 No Content responses.
 *
 * @param res - Fetch Response object
 * @returns Parsed JSON body
 * @throws {ApiError} When HTTP status >= 400
 */
async function handleResponse<T>(res: Response): Promise<T> {
  if (res.status === 204) return undefined as T;
  const body = await res.json();
  if (!res.ok) {
    throw new ApiError(
      body.error || "UNKNOWN_ERROR",
      body.message || "Request failed",
      res.status,
      body.details
    );
  }
  return body as T;
}

/**
 * Send a GET request to the API.
 *
 * @param path - API path (e.g., "/teams")
 * @returns Parsed JSON response body
 * @throws {ApiError} On non-2xx response
 */
export async function apiGet<T>(path: string): Promise<T> {
  const res = await fetch(`${BASE_URL}${path}`);
  return handleResponse<T>(res);
}

/**
 * Send a POST request with a JSON body to the API.
 *
 * @param path - API path (e.g., "/teams")
 * @param body - Request body to serialize as JSON
 * @returns Parsed JSON response body
 * @throws {ApiError} On non-2xx response
 */
export async function apiPost<T>(path: string, body: unknown): Promise<T> {
  const res = await fetch(`${BASE_URL}${path}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  return handleResponse<T>(res);
}

/**
 * Send a PUT request with a JSON body to the API.
 *
 * @param path - API path (e.g., "/workflows/abc123")
 * @param body - Request body to serialize as JSON
 * @returns Parsed JSON response body
 * @throws {ApiError} On non-2xx response
 */
export async function apiPut<T>(path: string, body: unknown): Promise<T> {
  const res = await fetch(`${BASE_URL}${path}`, {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  return handleResponse<T>(res);
}

/**
 * Send a POST request with multipart/form-data to the API.
 * Does not set Content-Type header -- the browser auto-sets the boundary.
 *
 * @param path - API path (e.g., "/teams")
 * @param formData - FormData object containing file and fields
 * @returns Parsed JSON response body
 * @throws {ApiError} On non-2xx response
 */
export async function apiPostMultipart<T>(path: string, formData: FormData): Promise<T> {
  const res = await fetch(`${BASE_URL}${path}`, {
    method: "POST",
    body: formData,
  });
  return handleResponse<T>(res);
}

/**
 * Send a DELETE request to the API.
 *
 * @param path - API path (e.g., "/teams/abc123")
 * @returns void
 * @throws {ApiError} On non-2xx response
 */
export async function apiDelete(path: string): Promise<void> {
  const res = await fetch(`${BASE_URL}${path}`, { method: "DELETE" });
  return handleResponse<void>(res);
}

/**
 * Send a PATCH request with a JSON body to the API.
 *
 * @param path - API path (e.g., "/schedules/abc123")
 * @param body - Request body to serialize as JSON
 * @returns Parsed JSON response body
 * @throws {ApiError} On non-2xx response
 */
export async function apiPatch<T>(path: string, body: unknown): Promise<T> {
  const res = await fetch(`${BASE_URL}${path}`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  return handleResponse<T>(res);
}
