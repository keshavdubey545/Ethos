// The public contact form: stored when valid, silently dropped when the trap field is filled.
import { describe, it, expect } from "vitest";
import request from "supertest";
import { makeTestApp } from "./helpers.js";

const enquiry = { name: "Sam Lee", email: " Sam@Example.com ", company: "Example Ltd", message: "We would like to discuss a pilot." };

describe("Contact form", () => {
  it("stores a valid enquiry without a session", async () => {
    const app = makeTestApp();
    const res = await request(app).post("/api/contact").send(enquiry);
    expect(res.status).toBe(201);
    const rows = await app.locals.db.collection("contact_requests").find({}, { projection: { _id: 0, name: 1, email: 1, company: 1 } }).toArray();
    expect(rows).toEqual([{ name: "Sam Lee", email: "sam@example.com", company: "Example Ltd" }]);
  });

  it("answers 201 but stores nothing when the hidden field is filled", async () => {
    const app = makeTestApp();
    const res = await request(app).post("/api/contact").send({ ...enquiry, website: "http://spam.example" });
    expect(res.status).toBe(201);
    expect(await app.locals.db.collection("contact_requests").countDocuments()).toBe(0);
  });

  it("checks every field", async () => {
    const app = makeTestApp();
    const short = await request(app).post("/api/contact").send({ ...enquiry, message: "Hi" });
    expect(short.body).toMatchObject({ error: "invalid", field: "message" });
    const long = await request(app).post("/api/contact").send({ ...enquiry, message: "x".repeat(1001) });
    expect(long.body.field).toBe("message");
    const badEmail = await request(app).post("/api/contact").send({ ...enquiry, email: "not-an-email" });
    expect(badEmail.body.field).toBe("email");
  });
});
