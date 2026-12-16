// Turns unknown /api routes and thrown errors into safe responses.
// Stack traces are logged on the server and never sent to the visitor.
import { sendErrorPage } from "../routes/pages.js";

// Answers any /api path that no route handled.
export function apiNotFound(req, res) {
  res.status(404).json({ error: "not_found", message: "This API route does not exist." });
}

// Last stop for errors: JSON for /api, a styled page for everything else.
export function errorHandler(err, req, res, next) {
  if (res.headersSent) return next(err);

  // express.json() raises these for bad or oversized bodies. They are the visitor's mistake, not ours.
  if (err.type === "entity.too.large") {
    return res.status(413).json({ error: "too_large", message: "The request is too large." });
  }
  if (err.type === "entity.parse.failed") {
    return res.status(400).json({ error: "bad_json", message: "The request body is not valid JSON." });
  }

  console.error(err);
  if (req.path.startsWith("/api")) {
    return res.status(500).json({ error: "server_error", message: "Something went wrong on our side." });
  }
  return sendErrorPage(res, 500, req).catch(() => res.status(500).end());
}
