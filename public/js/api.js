// A small wrapper around fetch for the EthiCheck API. Always sends and expects JSON.
// Returns { ok, status, data } and never throws for HTTP errors, so callers can show messages.

// Sends one request to /api and reads the JSON reply.
export async function apiRequest(method, path, body) {
  const options = { method, headers: { Accept: "application/json" }, credentials: "same-origin" };
  if (body !== undefined) {
    options.headers["Content-Type"] = "application/json";
    options.body = JSON.stringify(body);
  }
  try {
    const response = await fetch(`/api${path}`, options);
    const data = await response.json().catch(() => ({}));
    return { ok: response.ok, status: response.status, data };
  } catch {
    // The network failed or the server is down.
    return { ok: false, status: 0, data: { message: "Could not reach the server. Check your connection and try again." } };
  }
}
