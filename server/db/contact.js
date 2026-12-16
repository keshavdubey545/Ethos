// Database calls for pilot enquiries from the contact form.
import { COLLECTIONS, newId, now, toRow } from "./database.js";

// Stores one enquiry.
export async function insertContactRequest(db, request) {
  await db.collection(COLLECTIONS.contact).insertOne({
    _id: newId(),
    name: request.name,
    email: request.email,
    company: request.company || null,
    message: request.message,
    created_at: now(),
  });
}

// Lists every enquiry, newest first, for `npm run leads`.
export async function listContactRequests(db) {
  const docs = await db.collection(COLLECTIONS.contact).find().sort({ created_at: -1 }).toArray();
  return docs.map(toRow);
}
