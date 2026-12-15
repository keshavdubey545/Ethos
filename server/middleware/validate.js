// Request-shape checks that apply to every /api route.

const STATE_CHANGING = ["POST", "PUT", "PATCH", "DELETE"];

// Refuses a state-changing request that carries a body unless the body is JSON.
// HTML forms on other sites can only send form or text bodies, so this also blocks
// most cross-site form attacks.
export function requireJsonBody(req, res, next) {
  const hasBody = Number(req.headers["content-length"] || 0) > 0 || req.headers["transfer-encoding"];
  if (STATE_CHANGING.includes(req.method) && hasBody && !req.is("application/json")) {
    return res.status(415).json({ error: "unsupported_media_type", message: "Send the request as application/json." });
  }
  next();
}

// Refuses state-changing requests that a browser says came from another website.
// Browsers add the Origin header to these requests; it must match this site's own address.
export function sameOriginOnly(req, res, next) {
  const origin = req.headers.origin;
  if (!STATE_CHANGING.includes(req.method) || !origin) return next();
  const ownOrigin = `${req.protocol}://${req.get("host")}`;
  if (origin !== ownOrigin) {
    return res.status(403).json({ error: "cross_origin", message: "Requests from other sites are not allowed." });
  }
  next();
}

// Sends a 400 for a failed validation result: { field, message }.
export function sendValidationError(res, error) {
  return res.status(400).json({ error: "invalid", field: error.field, message: error.message });
}
