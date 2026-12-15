// All SQL for the users table.

const publicColumns = "id, name, email, default_domain, created_at";

// Finds a user by normalised email, including the password hash (for sign-in only).
export function findUserWithPasswordByEmail(db, email) {
  return db.prepare(`SELECT ${publicColumns}, password_hash FROM users WHERE email = ?`).get(email);
}

// Finds a user by id, without the password hash.
export function findUserById(db, id) {
  return db.prepare(`SELECT ${publicColumns} FROM users WHERE id = ?`).get(id);
}

// Says whether an account already uses this normalised email.
export function emailExists(db, email) {
  return Boolean(db.prepare("SELECT 1 FROM users WHERE email = ?").get(email));
}

// Creates a user and returns it. Throws a SQLite UNIQUE error if the email is taken.
export function insertUser(db, { name, email, passwordHash }) {
  const result = db
    .prepare("INSERT INTO users (name, email, password_hash) VALUES (?, ?, ?)")
    .run(name || null, email, passwordHash);
  return findUserById(db, result.lastInsertRowid);
}

// Updates the name and default domain. Email is deliberately not changeable here.
export function updateUserProfile(db, id, { name, defaultDomain }) {
  db.prepare("UPDATE users SET name = ?, default_domain = ? WHERE id = ?").run(name || null, defaultDomain || null, id);
  return findUserById(db, id);
}
