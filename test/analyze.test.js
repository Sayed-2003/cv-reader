const { test, before, after } = require("node:test");
const assert = require("node:assert");

// A dummy key so the "missing GROQ_API_KEY" guard doesn't short-circuit
// the input-validation tests below. No real Groq calls happen in these tests.
process.env.GROQ_API_KEY = process.env.GROQ_API_KEY || "test_dummy_key_for_local_tests";

const app = require("../server");

let server;
let baseUrl;

before(() => {
  return new Promise((resolve) => {
    server = app.listen(0, () => {
      baseUrl = `http://localhost:${server.address().port}`;
      resolve();
    });
  });
});

after(() => {
  return new Promise((resolve) => server.close(resolve));
});

test("GET / serves the frontend", async () => {
  const res = await fetch(`${baseUrl}/`);
  assert.strictEqual(res.status, 200);
  const body = await res.text();
  assert.match(body, /<title>CV Matcher<\/title>/);
});

test("POST /api/analyze with no file returns 400", async () => {
  const formData = new FormData();
  formData.append("jobDescription", "Some job description");

  const res = await fetch(`${baseUrl}/api/analyze`, {
    method: "POST",
    body: formData,
  });

  assert.strictEqual(res.status, 400);
  const data = await res.json();
  assert.match(data.error, /No CV file uploaded/);
});

test("POST /api/analyze with no job description returns 400", async () => {
  const formData = new FormData();
  const pdfBlob = new Blob([Buffer.from("%PDF-1.4 fake pdf content")], {
    type: "application/pdf",
  });
  formData.append("cv", pdfBlob, "test.pdf");

  const res = await fetch(`${baseUrl}/api/analyze`, {
    method: "POST",
    body: formData,
  });

  assert.strictEqual(res.status, 400);
  const data = await res.json();
  assert.match(data.error, /Job description is required/);
});

test("POST /api/analyze with an overly long job description returns 400", async () => {
  const formData = new FormData();
  const pdfBlob = new Blob([Buffer.from("%PDF-1.4 fake pdf content")], {
    type: "application/pdf",
  });
  formData.append("cv", pdfBlob, "test.pdf");
  formData.append("jobDescription", "x".repeat(9000));

  const res = await fetch(`${baseUrl}/api/analyze`, {
    method: "POST",
    body: formData,
  });

  assert.strictEqual(res.status, 400);
  const data = await res.json();
  assert.match(data.error, /too long/);
});

test("POST /api/analyze rejects non-PDF files", async () => {
  const formData = new FormData();
  const textBlob = new Blob([Buffer.from("just some text")], { type: "text/plain" });
  formData.append("cv", textBlob, "test.txt");
  formData.append("jobDescription", "Some job description");

  const res = await fetch(`${baseUrl}/api/analyze`, {
    method: "POST",
    body: formData,
  });

  assert.strictEqual(res.status, 400);
  const data = await res.json();
  assert.match(data.error, /Only PDF files are supported/);
});
