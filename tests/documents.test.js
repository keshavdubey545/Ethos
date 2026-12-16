// Document upload: PDF, Word and text files are read in memory, checked by name and content, and never kept.
import { describe, it, expect } from "vitest";
import request from "supertest";
import { makeDocx, makePdf } from "./fixtures.js";
import { makeTestApp, signedInAgent, waitForReport } from "./helpers.js";

// Sends one file to the extract route as the browser does.
function upload(agent, fileName, buffer) {
  return agent.post("/api/documents/extract").send({ fileName, dataBase64: buffer.toString("base64") });
}

// Counts every record in every collection, to prove an upload stores nothing.
async function countEverything(db) {
  const collections = await db.listCollections().toArray();
  const counts = {};
  for (const { name } of collections) counts[name] = await db.collection(name).countDocuments();
  return counts;
}

describe("Document upload", () => {
  it("reads the text of a PDF, a Word document and a text file", async () => {
    const agent = await signedInAgent(makeTestApp());
    const pdf = await upload(agent, "Policy.PDF", makePdf("Loan approvals are automated for applicants in India."));
    expect(pdf.status).toBe(200);
    expect(pdf.body.text).toContain("Loan approvals are automated");
    expect(pdf.body).toMatchObject({ fileName: "Policy.PDF", truncated: false });

    const docx = await upload(agent, "case.docx", makeDocx("The model ranks job applicants in Germany."));
    expect(docx.status).toBe(200);
    expect(docx.body.text).toBe("The model ranks job applicants in Germany.");

    const txt = await upload(agent, "notes.md", Buffer.from("Line one\u0007\r\n\r\n\r\n\r\nLine   two"));
    expect(txt.status).toBe(200);
    expect(txt.body.text).toBe("Line one\n\nLine two");
  });

  it("refuses a renamed program, a wrong extension, binary text and a scanned PDF with clear messages", async () => {
    const agent = await signedInAgent(makeTestApp());
    const program = Buffer.concat([Buffer.from("MZ"), Buffer.alloc(200, 1)]);
    const renamed = await upload(agent, "report.pdf", program);
    expect(renamed.status).toBe(422);
    expect(renamed.body.message).toMatch(/do not match its name/);
    expect((await upload(agent, "tool.exe", program)).status).toBe(422);
    expect((await upload(agent, "notes.txt", Buffer.from([0x68, 0x00, 0x69]))).body.message).toMatch(/not plain text/);
    const scanned = await upload(agent, "scan.pdf", makePdf(""));
    expect(scanned.status).toBe(422);
    expect(scanned.body.message).toMatch(/No text was found/);
  });

  it("refuses files over 5 MB, bad data and strangers", async () => {
    const app = makeTestApp();
    const agent = await signedInAgent(app);
    const big = Buffer.alloc(5 * 1024 * 1024 + 1, 0x61);
    const tooBig = await upload(agent, "big.txt", big);
    expect(tooBig.status).toBe(422);
    expect(tooBig.body.message).toMatch(/5 MB/);
    expect((await agent.post("/api/documents/extract").send({ fileName: "a.txt", dataBase64: "not base64!" })).status).toBe(400);
    expect((await agent.post("/api/documents/extract").send({ dataBase64: "aGVsbG8=" })).status).toBe(400);
    expect((await request(app).post("/api/documents/extract").send({ fileName: "a.txt", dataBase64: "aGVsbG8=" })).status).toBe(401);
  });

  it("keeps nothing: no file and no text is stored by an upload", async () => {
    const app = makeTestApp();
    const agent = await signedInAgent(app);
    const before = await countEverything(app.locals.db);
    expect((await upload(agent, "case.docx", makeDocx("Nothing from this file may be stored."))).status).toBe(200);
    expect(await countEverything(app.locals.db)).toEqual(before);
  });

  it("cuts very long text to the Quick Check limit and says so", async () => {
    const agent = await signedInAgent(makeTestApp());
    const res = await upload(agent, "long.txt", Buffer.from("word ".repeat(4000)));
    expect(res.status).toBe(200);
    expect(res.body.truncated).toBe(true);
    expect(res.body.characters).toBe(19_999);
    expect(res.body.text.length).toBe(15_000);
  });

  it("lets a Quick Check carry the file name into the report and its export", async () => {
    const agent = await signedInAgent(makeTestApp());
    const text = "A chatbot answers questions from customers about their accounts. ".repeat(200).trim(); // over the old 5,000 limit
    const start = await agent.post("/api/analyze").send({ mode: "quick", contentType: "policy", text, fileName: "Bank chatbot policy.pdf" });
    expect(start.status).toBe(202);
    const done = await waitForReport(agent, start.body.id);
    expect(done.report.case.fileName).toBe("Bank chatbot policy.pdf");
    const md = (await agent.get(`/api/reports/${done.id}/export?format=md`)).text;
    expect(md).toContain("From the uploaded file Bank chatbot policy.pdf");
  });
});
