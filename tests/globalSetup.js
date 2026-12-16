// Starts one temporary MongoDB for the whole test run and gives its address to every test file.
// Each test app then uses its own freshly named database on it, so tests never share data.
import { MongoMemoryServer } from "mongodb-memory-server";

// Runs once before all tests. The returned function runs once after them.
export default async function setup(project) {
  const server = await MongoMemoryServer.create();
  project.provide("mongoUri", server.getUri());
  return async () => {
    await server.stop();
  };
}
