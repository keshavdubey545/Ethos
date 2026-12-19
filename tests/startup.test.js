// Starting the server: the port opens before the database is ready, and early visitors wait instead of failing.
import { describe, it, expect } from "vitest";
import { listen } from "../server/index.js";
import { makeTestApp } from "./helpers.js";

describe("Startup", () => {
  it("accepts a visitor before the database is ready, answers once it is, and keeps idle connections open", async () => {
    const app = makeTestApp();
    const realReady = app.locals.ready;
    let finishPreparing;
    app.locals.ready = new Promise((resolve) => (finishPreparing = resolve)); // the database is "not ready" yet

    const server = await listen(app, 0);
    try {
      expect(server.keepAliveTimeout).toBe(120_000);
      expect(server.headersTimeout).toBeGreaterThan(server.keepAliveTimeout);
      let answered = false;
      const visit = fetch(`http://127.0.0.1:${server.address().port}/`).then((res) => {
        answered = true;
        return res;
      });
      await new Promise((resolve) => setTimeout(resolve, 200));
      expect(answered).toBe(false); // connected and waiting, not refused
      await realReady;
      finishPreparing();
      expect((await visit).status).toBe(200);
    } finally {
      server.closeAllConnections();
      await new Promise((resolve) => server.close(resolve));
    }
  });
});
