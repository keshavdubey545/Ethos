// SQL for pilot enquiries from the contact form.

// Stores one enquiry.
export function insertContactRequest(db, request) {
  db.prepare("INSERT INTO contact_requests (name, email, company, message) VALUES (?, ?, ?, ?)").run(
    request.name,
    request.email,
    request.company || null,
    request.message,
  );
}

// Lists every enquiry, newest first, for `npm run leads`.
export function listContactRequests(db) {
  return db.prepare("SELECT * FROM contact_requests ORDER BY created_at DESC, id DESC").all();
}
