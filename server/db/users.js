// Database calls for user accounts.
import { COLLECTIONS, newId, now, toRow } from "./database.js";

// Fields that are safe to send to the browser (never the password hash).
const publicFields = { projection: { password_hash: 0 } };

// The users collection.
function users(db) {
  return db.collection(COLLECTIONS.users);
}

// Finds a user by normalised email, including the password hash (for sign-in only).
export async function findUserWithPasswordByEmail(db, email) {
  return toRow(await users(db).findOne({ email }));
}

// Finds a user by id, without the password hash.
export async function findUserById(db, id) {
  return toRow(await users(db).findOne({ _id: id }, publicFields));
}

// Says whether an account already uses this normalised email.
export async function emailExists(db, email) {
  return (await users(db).countDocuments({ email }, { limit: 1 })) > 0;
}

// Creates a user and returns it. Throws MongoDB's duplicate key error (code 11000) if the email is taken.
export async function insertUser(db, { name, email, passwordHash }) {
  const id = newId();
  await users(db).insertOne({ _id: id, name: name || null, email, default_domain: null, password_hash: passwordHash, created_at: now() });
  return findUserById(db, id);
}

// Updates the name and default domain. Email is deliberately not changeable here.
export async function updateUserProfile(db, id, { name, defaultDomain }) {
  await users(db).updateOne({ _id: id }, { $set: { name: name || null, default_domain: defaultDomain || null } });
  return findUserById(db, id);
}
