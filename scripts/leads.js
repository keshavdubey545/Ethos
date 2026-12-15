// npm run leads: prints every pilot enquiry from the contact form, newest first.
import "dotenv/config";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { openDatabase } from "../server/db/database.js";
import { listContactRequests } from "../server/db/contact.js";

const rootDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const db = openDatabase(process.env.DATABASE_PATH ?? path.join(rootDir, "data", "ethos.sqlite"));
const leads = listContactRequests(db);
if (leads.length === 0) console.log("No enquiries yet.");
for (const lead of leads) {
  console.log(`${lead.created_at}  ${lead.name} <${lead.email}>${lead.company ? `, ${lead.company}` : ""}`);
  console.log(`  ${lead.message.replace(/\n/g, "\n  ")}\n`);
}
db.close();
