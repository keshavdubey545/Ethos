// Turns one knowledge file into passages: one per "##" heading, split only when a section is long.
import { ragSettings } from "../../config/limits.js";

// Reads the header between the two "---" lines: "key: value" on each line.
function parseHeader(text) {
  const match = /^---\n([\s\S]*?)\n---\n/.exec(text);
  if (!match) return { meta: {}, body: text };
  const meta = {};
  for (const line of match[1].split("\n")) {
    const colon = line.indexOf(":");
    if (colon > 0) meta[line.slice(0, colon).trim()] = line.slice(colon + 1).trim();
  }
  return { meta, body: text.slice(match[0].length) };
}

// Splits the body at each "## " heading. Text before the first heading is ignored.
function splitSections(body) {
  const parts = body.split(/^## /m).slice(1);
  return parts.map((part) => {
    const newline = part.indexOf("\n");
    const heading = (newline === -1 ? part : part.slice(0, newline)).trim();
    const content = newline === -1 ? "" : part.slice(newline + 1);
    return { heading, ...takeSourceLine(content) };
  });
}

// Takes the "Source: <url>" line out of a section and returns it separately.
function takeSourceLine(content) {
  let sourceLink = null;
  const kept = [];
  for (const line of content.split("\n")) {
    const match = /^Source:\s*(\S+)\s*$/.exec(line.trim());
    if (match) sourceLink = match[1];
    else kept.push(line);
  }
  return { sourceLink, text: kept.join("\n").trim() };
}

// Splits a long text into pieces of at most maxWords words, each overlapping the previous one.
export function splitIntoPassages(text, maxWords = ragSettings.maxPassageWords, overlap = ragSettings.overlapWords) {
  const words = text.split(/\s+/).filter(Boolean);
  if (words.length <= maxWords) return [text];
  const pieces = [];
  const step = maxWords - overlap;
  for (let start = 0; start < words.length; start += step) {
    pieces.push(words.slice(start, start + maxWords).join(" "));
    if (start + maxWords >= words.length) break;
  }
  return pieces;
}

// Reads a whole knowledge file. Returns its header values, its passages and any skipped headings.
// Sections containing "TODO" are skipped, and two sections are never joined.
export function chunkKnowledgeFile(fileText) {
  const { meta, body } = parseHeader(fileText.replace(/\r\n/g, "\n"));
  const passages = [];
  const skipped = [];
  for (const section of splitSections(body)) {
    if (section.text.includes("TODO") || section.heading.includes("TODO")) {
      skipped.push(section.heading);
      continue;
    }
    splitIntoPassages(section.text).forEach((text, index) => {
      passages.push({ heading: section.heading, part: index + 1, text, sourceLink: section.sourceLink ?? meta.source_url ?? null });
    });
  }
  return { meta, passages, skipped };
}
