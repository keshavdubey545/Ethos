// Starting the server: the port opens before the database is ready, and early visitors wait instead of failing.
import { describe, it, expect, vi } from "vitest";
import net from "node:net";
import { MongoMemoryServer } from "mongodb-memory-server";
import { createApp, listen, withRetries } from "../server/index.js";
import { makeTestApp } from "./helpers.js";

describe("Startup", () => {
  it("tries the database again after a short problem, and gives up after the last try", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    let calls = 0;
    const failsTwice = async () => {
      calls += 1;
      if (calls < 3) throw new Error("not reachable");
      return "ready";
    };
    expect(await withRetries(failsTwice, { attempts: 4, waitMs: 1 })).toBe("ready");
    expect(calls).toBe(3);
    await expect(withRetries(async () => Promise.reject(new Error("wrong address")), { attempts: 2, waitMs: 1 })).rejects.toThrow("wrong address");
    warn.mockRestore();
  });

  it("starts normally when the database comes back during the tries", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    // A free port with nothing on it yet, so the first try is refused.
    const port = await new Promise((resolve) => {
      const probe = net.createServer().listen(0, "127.0.0.1", () => {
        const { port: free } = probe.address();
        probe.close(() => resolve(free));
      });
    });
    const app = createApp({ mongoUri: `mongodb://127.0.0.1:${port}/?serverSelectionTimeoutMS=500`, dbName: "comes_back" });
    await vi.waitFor(() => expect(warn).toHaveBeenCalled(), { timeout: 5_000 });
    const mongo = await MongoMemoryServer.create({ instance: { port, ip: "127.0.0.1" } });
    try {
      await app.locals.ready;
      expect(await app.locals.db.collection("kb_chunks").countDocuments()).toBeGreaterThan(0);
    } finally {
      await app.locals.close();
      await mongo.stop();
      warn.mockRestore();
    }
  }, 30_000);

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
