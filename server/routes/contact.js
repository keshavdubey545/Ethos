// POST /api/contact: stores a pilot enquiry. Public, with a strict rate limit and a hidden trap field.
import express from "express";
import { asyncRoute } from "../middleware/asyncRoute.js";
import { insertContactRequest } from "../db/contact.js";
import { validateContact } from "../services/validators.js";
import { sendValidationError } from "../middleware/validate.js";

// Stores the enquiry. If the hidden "website" field is filled in, a bot sent it:
// answer as if it worked, but store nothing.
async function contact(req, res) {
  const body = req.body ?? {};
  if (typeof body.website === "string" && body.website.trim() !== "") return res.status(201).json({ received: true });
  const { value, error } = validateContact(body);
  if (error) return sendValidationError(res, error);
  await insertContactRequest(req.app.locals.db, value);
  res.status(201).json({ received: true });
}

// Builds the router. Public: mounted before requireAuth.
export function contactRouter(limiters) {
  const router = express.Router();
  router.post("/contact", limiters.contact, asyncRoute(contact));
  return router;
}
