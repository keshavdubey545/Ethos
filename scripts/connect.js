// Shared by the command-line scripts: connects to the MongoDB named in MONGODB_URI.
import "dotenv/config";
import { openDatabase, prepareDatabase } from "../server/db/database.js";

// Connects and makes the database ready, or explains what is missing and stops.
export async function connectFromEnv() {
  const uri = (process.env.MONGODB_URI ?? "").trim();
  if (!uri) {
    console.error("MONGODB_URI is not set. Add your MongoDB connection string to .env (see .env.example).");
    process.exit(1);
  }
  const { client, db } = openDatabase(uri, process.env.MONGODB_DB ?? "ethos");
  await prepareDatabase(db);
  return { client, db };
}
