// Turns text into embeddings (lists of numbers that capture meaning) with the Gemini API.
// Everything provider-specific about embeddings lives in this file.

const BATCH_SIZE = 50; // passages sent in one embedding request during ingest

// Creates an embedder. Options override the environment, which tests use to pass a stub client.
export function createEmbedder(options = {}) {
  const apiKey = options.apiKey ?? process.env.GEMINI_API_KEY;
  const model = options.model ?? process.env.EMBEDDING_MODEL;
  let client = options.client ?? null;

  // True when both a key (or test client) and a model name are set.
  function isConfigured() {
    return Boolean(model && (client || apiKey));
  }

  // Builds the SDK client the first time it is needed, which keeps the start fast.
  async function getClient() {
    if (!client) {
      const { GoogleGenAI } = await import("@google/genai");
      client ??= new GoogleGenAI({ apiKey });
    }
    return client;
  }

  // Embeds a list of texts, in batches. kind is "document" for passages or "query" for a case.
  // onCall runs once per request sent, so the daily usage count stays right.
  async function embedTexts(texts, kind = "document", onCall = () => {}) {
    const vectors = [];
    for (let start = 0; start < texts.length; start += BATCH_SIZE) {
      const batch = texts.slice(start, start + BATCH_SIZE);
      onCall();
      const response = await (await getClient()).models.embedContent({
        model,
        contents: batch,
        config: { taskType: kind === "query" ? "RETRIEVAL_QUERY" : "RETRIEVAL_DOCUMENT" },
      });
      const embeddings = response.embeddings ?? [];
      if (embeddings.length !== batch.length) throw new Error("The embedding reply did not match the number of texts sent.");
      vectors.push(...embeddings.map((e) => e.values ?? []));
    }
    return vectors;
  }

  return { isConfigured, embedTexts, modelName: model ?? null };
}
