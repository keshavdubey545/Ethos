// Reads the text out of an uploaded document: PDF, Word (.docx) or plain text (.txt, .md).
// Everything happens in memory. The file is never written to disk or to the database,
// and only the extracted text goes back to the browser, where the person reviews it.
// The PDF and Word libraries load on the first upload, so the server wakes up faster without them.
import { inputLimits } from "../../config/limits.js";
import { stripControlChars } from "./validators.js";

// The kinds of file accepted, by extension, with the first bytes each must start with.
// Checking the bytes as well as the name stops a renamed program from being read as a document.
const KINDS = {
  pdf: { signature: Buffer.from("%PDF-"), read: readPdf },
  docx: { signature: Buffer.from([0x50, 0x4b, 0x03, 0x04]), read: readDocx }, // a .docx file is a ZIP archive
  txt: { signature: null, read: readPlainText },
  md: { signature: null, read: readPlainText },
};
export const ACCEPTED_EXTENSIONS = Object.keys(KINDS).map((ext) => `.${ext}`);

// An error whose message is safe to show to the person who uploaded the file.
export class DocumentError extends Error {}

// The lowercase extension of a file name, without the dot ("report.PDF" gives "pdf").
function extensionOf(fileName) {
  const match = /\.([a-z0-9]+)$/i.exec(fileName);
  return match ? match[1].toLowerCase() : "";
}

// Reads every page of a PDF. Scanned pages are pictures, so they give no text.
async function readPdf(buffer) {
  const { extractText, getDocumentProxy } = await import("unpdf");
  let pdf;
  try {
    pdf = await getDocumentProxy(new Uint8Array(buffer));
  } catch (error) {
    if (error?.name === "PasswordException") throw new DocumentError("This PDF is protected by a password. Remove the password and try again.");
    throw new DocumentError("This PDF could not be read. It may be damaged.");
  }
  const { text } = await extractText(pdf, { mergePages: true });
  return text;
}

// Reads the text of a Word document, without its formatting.
async function readDocx(buffer) {
  const { default: mammoth } = await import("mammoth");
  try {
    const result = await mammoth.extractRawText({ buffer });
    return result.value;
  } catch {
    throw new DocumentError("This Word document could not be read. Save it again as .docx and try again.");
  }
}

// Reads a plain text file, which must be UTF-8 text and not a program in disguise.
async function readPlainText(buffer) {
  if (buffer.includes(0)) throw new DocumentError("This file is not plain text.");
  try {
    return new TextDecoder("utf-8", { fatal: true }).decode(buffer);
  } catch {
    throw new DocumentError("This file is not UTF-8 text. Save it as UTF-8 and try again.");
  }
}

// Tidies extracted text: no control characters, no runs of blank lines or spaces.
export function tidyText(text) {
  return stripControlChars(text)
    .replace(/\r\n?/g, "\n")
    .replace(/[ \t]+\n/g, "\n")
    .replace(/[ \t]{2,}/g, " ")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

// Checks the upload and returns { fileName, text, characters, truncated }.
// Throws DocumentError with a readable message when the file cannot be used.
export async function extractDocumentText(fileName, buffer) {
  const kind = KINDS[extensionOf(fileName)];
  if (!kind) throw new DocumentError(`Upload a PDF, Word (.docx) or text file (${ACCEPTED_EXTENSIONS.join(", ")}).`);
  if (buffer.length === 0) throw new DocumentError("This file is empty.");
  if (buffer.length > inputLimits.uploadMaxBytes) throw new DocumentError(`The file must be ${inputLimits.uploadMaxBytes / 1024 / 1024} MB or smaller.`);
  if (kind.signature && !buffer.subarray(0, kind.signature.length).equals(kind.signature)) {
    throw new DocumentError("The file's contents do not match its name. Upload a real PDF, Word or text file.");
  }
  const text = tidyText(await kind.read(buffer));
  if (!text) {
    throw new DocumentError("No text was found. A scanned document is a picture of pages, so copy its text in by hand instead.");
  }
  const max = inputLimits.quickCheckMax;
  return { fileName, text: text.slice(0, max), characters: text.length, truncated: text.length > max };
}
