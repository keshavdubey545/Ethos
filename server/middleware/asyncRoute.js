// Express 4 does not notice when an async route handler fails, so the request would hang.
// asyncRoute(handler) passes any such error to next(), which sends it to the error handler.

// Wraps an async route handler so its errors reach the error handler.
export function asyncRoute(handler) {
  return (req, res, next) => Promise.resolve(handler(req, res, next)).catch(next);
}
