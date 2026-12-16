// npm run leads: prints every pilot enquiry from the contact form, newest first.
import { connectFromEnv } from "./connect.js";
import { listContactRequests } from "../server/db/contact.js";

// Prints the enquiries.
async function main() {
  const { client, db } = await connectFromEnv();
  const leads = await listContactRequests(db);
  if (leads.length === 0) console.log("No enquiries yet.");
  for (const lead of leads) {
    console.log(`${lead.created_at}  ${lead.name} <${lead.email}>${lead.company ? `, ${lead.company}` : ""}`);
    console.log(`  ${lead.message.replace(/\n/g, "\n  ")}\n`);
  }
  await client.close();
}

main().catch((error) => {
  console.error(`Could not read enquiries: ${error.message}`);
  process.exit(1);
});
