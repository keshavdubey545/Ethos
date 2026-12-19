// Finds the knowledge-base passages closest to a case.
// Uses cosine similarity of embeddings, or keyword matching when there are no embeddings.
import { ragSettings } from "../../config/limits.js";
import { allChunks } from "../db/knowledge.js";
import { passageTextForSearch } from "./ingest.js";

// Knowledge files for Dispute Check. AI-system reports never read them.
export const DISPUTE_SOURCES = [
  "india-consumer-disputes.md",
  "india-workplace-disputes.md",
  "india-online-disputes.md",
  "india-crime-reporting.md",
  "india-crime-helplines.md",
  "india-lost-documents.md",
  "india-insurance-disputes.md",
  "india-government-grievances.md",
  "india-legal-aid.md",
  "india-family-disputes.md",
  "india-housing-disputes.md",
];

// Which knowledge files each analysis layer reads. Layer 5 (synthesis) reads every AI-system file,
// and "dispute" is the one step of a Dispute Check.
export const LAYER_SOURCES = {
  1: ["normative-ethical-theories.md"],
  2: ["nist-ai-rmf.md", "ieee-7000.md"],
  3: ["eu-ai-act.md", "altai.md", "unesco-recommendation.md", "oecd-ai-principles.md"],
  4: ["india-dpdp.md", "india-ai-oversight.md", "eu-data-protection-enforcement.md", "eu-ai-act.md"],
  5: null,
  dispute: DISPUTE_SOURCES,
};

// Common words that say nothing about the topic.
const STOP_WORDS = new Set(
  ("the and for are but not you all any can had her was one our out has his how its may new now see two who did " +
    "get let put say she too use that with have this will your from they been more when what were which their there " +
    "would about into than them then these some such only also other each must should could does just over where whether " +
    "while after before being both very those under because")
    .split(" "),
);

// Splits text into lowercase words of three letters or more, without stop words.
export function tokenize(text) {
  return (String(text).toLowerCase().match(/[a-z0-9]+/g) ?? []).filter((w) => w.length >= 3 && !STOP_WORDS.has(w));
}

// Cosine similarity of two number lists: 1 means same direction, 0 means unrelated.
export function cosineSimilarity(a, b) {
  let dot = 0;
  let normA = 0;
  let normB = 0;
  for (let i = 0; i < a.length; i += 1) {
    dot += a[i] * b[i];
    normA += a[i] * a[i];
    normB += b[i] * b[i];
  }
  return normA && normB ? dot / (Math.sqrt(normA) * Math.sqrt(normB)) : 0;
}

// Counts how often each word appears in a list of words.
function countWords(words) {
  const counts = new Map();
  for (const word of words) counts.set(word, (counts.get(word) ?? 0) + 1);
  return counts;
}

// Inverse document frequency: a word found in few passages weighs more than a common one.
function inverseDocumentFrequency(wordLists) {
  const docsWithWord = new Map();
  for (const words of wordLists) for (const word of new Set(words)) docsWithWord.set(word, (docsWithWord.get(word) ?? 0) + 1);
  const total = wordLists.length;
  return (word) => Math.log((total + 1) / ((docsWithWord.get(word) ?? 0) + 1)) + 1;
}

// Keyword score of one passage: cosine similarity of word counts weighted by rarity (TF-IDF).
function keywordScore(queryCounts, passageCounts, idf) {
  let dot = 0;
  let normQ = 0;
  let normP = 0;
  for (const [word, count] of queryCounts) {
    const weight = count * idf(word);
    normQ += weight * weight;
    if (passageCounts.has(word)) dot += weight * passageCounts.get(word) * idf(word);
  }
  for (const [word, count] of passageCounts) normP += (count * idf(word)) ** 2;
  return normQ && normP ? dot / (Math.sqrt(normQ) * Math.sqrt(normP)) : 0;
}

// Scores every candidate passage by keywords.
function scoreByKeywords(candidates, queryText, everyChunk) {
  const idf = inverseDocumentFrequency(everyChunk.map((chunk) => tokenize(passageTextForSearch(chunk))));
  const queryCounts = countWords(tokenize(queryText));
  return candidates.map((chunk) => ({ chunk, score: keywordScore(queryCounts, countWords(tokenize(passageTextForSearch(chunk))), idf) }));
}

// Scores every candidate passage by embedding similarity.
function scoreByVectors(candidates, queryVector) {
  return candidates.map((chunk) => ({ chunk, score: cosineSimilarity(queryVector, JSON.parse(chunk.embedding)) }));
}

// Picks the passages to use: each source's best passage if it passes the threshold,
// then the next best passages up to topK. So one long document cannot crowd out the others.
export function selectPassages(scored, threshold, topK = ragSettings.topK) {
  const passing = scored.filter((s) => s.score >= threshold).sort((a, b) => b.score - a.score);
  const chosen = [];
  const sourcesSeen = new Set();
  for (const item of passing) {
    if (!sourcesSeen.has(item.chunk.file_name)) {
      sourcesSeen.add(item.chunk.file_name);
      chosen.push(item);
    }
  }
  for (const item of passing) {
    if (chosen.length >= topK) break;
    if (!chosen.includes(item)) chosen.push(item);
  }
  return chosen.sort((a, b) => b.score - a.score);
}

// Shapes a chosen passage for prompts and reports. "K12" is passage 12 of the knowledge base.
function toPassage({ chunk, score }) {
  return {
    id: `K${chunk.id}`,
    fileName: chunk.file_name,
    title: chunk.title,
    heading: chunk.heading,
    label: `EthiCheck summary of ${chunk.title}`,
    url: chunk.source_link ?? chunk.source_url,
    text: chunk.text,
    score: Math.round(score * 1000) / 1000,
  };
}

// Finds the passages for one layer (1 to 5, or "dispute"). Layer 5 searches every AI-system source.
// queryVector is used only if every candidate has an embedding from the same model.
// chunks can be passed in when the caller has already read them.
export async function retrieve(db, { chunks = null, queryText, queryVector = null, embeddingModel = null, layer = 4, log = false }) {
  const everyChunk = chunks ?? (await allChunks(db));
  const files = LAYER_SOURCES[layer];
  // "all" (the knowledge search page) reads everything; layer 5 reads every file except the dispute ones.
  let candidates = everyChunk;
  if (files) candidates = everyChunk.filter((chunk) => files.includes(chunk.file_name));
  else if (layer !== "all") candidates = everyChunk.filter((chunk) => !DISPUTE_SOURCES.includes(chunk.file_name));
  const vectorsUsable =
    queryVector && candidates.length > 0 && candidates.every((c) => c.embedding && c.embedding_model === embeddingModel);
  const method = vectorsUsable ? "vector" : "keyword";
  const scored = vectorsUsable ? scoreByVectors(candidates, queryVector) : scoreByKeywords(candidates, queryText, everyChunk);
  const threshold = vectorsUsable ? ragSettings.vectorThreshold : ragSettings.keywordThreshold;
  const chosen = selectPassages(scored, threshold);
  if (log) logScores(layer, method, scored, threshold);
  return { method, threshold, passages: chosen.map(toPassage) };
}

// Prints the best scores so the thresholds can be tuned on real cases.
function logScores(layer, method, scored, threshold) {
  const top = [...scored].sort((a, b) => b.score - a.score).slice(0, 8);
  const list = top.map((s) => `${s.chunk.file_name}#${s.chunk.heading.slice(0, 24)}=${s.score.toFixed(3)}`).join(", ");
  console.info(`[retrieval] layer ${layer} ${method} threshold ${threshold}: ${list}`);
}
