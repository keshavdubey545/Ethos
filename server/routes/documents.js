// POST /api/documents/extract: reads the text out of an uploaded PDF, Word or text file.
// The browser sends { fileName, dataBase64 } as JSON. The file is read in memory and never kept.
import express from "express";
import { inputLimits } from "../../config/limits.js";
import { asyncRoute } from "../middleware/asyncRoute.js";
import { DocumentError, extractDocumentText } from "../services/documents.js";
import { stripControlChars } from "../services/validators.js";

// Base64 text: letters, digits, + and /, with up to two = at the end.
const BASE64 = /^[A-Za-z0-9+/]*={0,2}$/;

// Sends a 400 with the field that needs fixing.
function invalid(res, field, message) {
  return res.status(400).json({ error: "invalid", field, message });
}

// Checks the request, extracts the text and sends it back.
async function extract(req, res) {
  const { fileName, dataBase64 } = req.body ?? {};
  const name = typeof fileName === "string" ? stripControlChars(fileName).trim() : "";
  if (!name || name.length > inputLimits.fileNameMax) return invalid(res, "file", "Choose a file to upload.");
  if (typeof dataBase64 !== "string" || dataBase64.length === 0 || !BASE64.test(dataBase64)) {
    return invalid(res, "file", "The file could not be sent. Try again.");
  }
  const buffer = Buffer.from(dataBase64, "base64");
  try {
    res.json(await extractDocumentText(name, buffer));
  } catch (error) {
    if (error instanceof DocumentError) return res.status(422).json({ error: "unreadable", field: "file", message: error.message });
    throw error;
  }
}

// Builds the router. Needs a signed-in user (mounted after requireAuth).
export function documentsRouter(limiters) {
  const router = express.Router();
  router.post("/documents/extract", limiters.uploads, asyncRoute(extract));
  return router;
}
