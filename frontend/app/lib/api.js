const API_URL = process.env.NEXT_PUBLIC_API_URL || "http://localhost:4000";

export class ApiError extends Error {
  constructor(message, status) {
    super(message);
    this.name = "ApiError";
    this.status = status;
  }
}

export async function api(path, options = {}) {
  const headers = new Headers(options.headers || {});
  if (options.body !== undefined) {
    headers.set("Content-Type", "application/json");
  }

  let response;
  try {
    response = await fetch(`${API_URL}${path}`, {
      ...options,
      headers,
      credentials: "include",
      cache: "no-store"
    });
  } catch (error) {
    if (error instanceof TypeError) {
      throw new ApiError(
        "Unable to reach the API. Check that the backend is running and CORS_ORIGIN matches this site.",
        0
      );
    }
    throw error;
  }
  let data = null;
  if (response.status !== 204) {
    const contentType = response.headers.get("content-type") || "";
    if (!contentType.includes("application/json")) {
      throw new ApiError("The server returned an invalid response", response.status);
    }
    data = await response.json();
  }
  if (!response.ok) {
    throw new ApiError(data?.message || `Request failed (${response.status})`, response.status);
  }
  return data;
}

export function pageQuery(page) {
  return new URLSearchParams({ page: String(page), limit: "10" }).toString();
}
