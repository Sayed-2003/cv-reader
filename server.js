require("dotenv").config();
const express = require("express");
const cors = require("cors");
const multer = require("multer");
const pdfParse = require("pdf-parse");
const Groq = require("groq-sdk");

const app = express();
const PORT = process.env.PORT || 3000;

if (!process.env.GROQ_API_KEY) {
  console.warn(
    "\n[warning] GROQ_API_KEY is not set. Create a .env file (see .env.example) before analyzing CVs.\n"
  );
}

const groq = new Groq({ apiKey: process.env.GROQ_API_KEY || "" });

const MAX_FILE_SIZE = 10 * 1024 * 1024; // 10MB
const MAX_CV_CHARS = 20000; // ~5000 words, plenty for any real CV
const MAX_JOB_DESC_CHARS = 8000;

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_FILE_SIZE },
  fileFilter: (req, file, cb) => {
    if (file.mimetype !== "application/pdf") {
      return cb(new Error("Only PDF files are supported."));
    }
    cb(null, true);
  },
});

app.use(cors());
app.use(express.json());
app.use(express.static("public"));

const PROMPT_TEMPLATE = (cvText, jobDescription) => `
You are a CV/resume parsing and job-matching engine. You will be given raw text extracted from a candidate's CV (PDF-to-text, so formatting may be imperfect) and a job description.

Return ONLY valid JSON (no markdown fences, no commentary) matching exactly this shape:

{
  "name": string | null,
  "email": string | null,
  "phone": string | null,
  "skills": string[],
  "experience": [
    { "title": string, "company": string, "duration": string, "summary": string }
  ],
  "education": [
    { "degree": string, "institution": string, "year": string }
  ],
  "matchScore": number,
  "matchSummary": string,
  "strengths": string[],
  "gaps": string[]
}

Rules:
- matchScore is 0-100, reflecting how well the CV fits the job description (skills, experience level, domain relevance).
- matchSummary is 2-3 sentences explaining the score.
- strengths: specific things from the CV that match the job description well (3-5 bullet points).
- gaps: specific things the job description asks for that are missing or weak in the CV (3-5 bullet points).
- If a field is not found in the CV, use null (for strings) or an empty array (for lists). Never invent information.
- Keep summary/duration fields concise (a few words to one sentence).

--- CV TEXT START ---
${cvText}
--- CV TEXT END ---

--- JOB DESCRIPTION START ---
${jobDescription}
--- JOB DESCRIPTION END ---
`;

function extractJson(rawText) {
  // Strip markdown code fences if the model added them despite instructions
  const cleaned = rawText
    .trim()
    .replace(/^```json\s*/i, "")
    .replace(/^```\s*/i, "")
    .replace(/```\s*$/i, "")
    .trim();
  return JSON.parse(cleaned);
}

app.post("/api/analyze", upload.single("cv"), async (req, res) => {
  try {
    if (!process.env.GROQ_API_KEY) {
      return res.status(500).json({
        error: "Server is missing GROQ_API_KEY. Add it to your .env file and restart the server.",
      });
    }

    if (!req.file) {
      return res.status(400).json({ error: "No CV file uploaded. Please attach a PDF." });
    }

    const jobDescription = (req.body.jobDescription || "").trim();
    if (!jobDescription) {
      return res.status(400).json({ error: "Job description is required." });
    }
    if (jobDescription.length > MAX_JOB_DESC_CHARS) {
      return res.status(400).json({
        error: `Job description is too long (max ${MAX_JOB_DESC_CHARS} characters). Please trim it down.`,
      });
    }

    const pdfData = await pdfParse(req.file.buffer);
    let cvText = pdfData.text.trim();

    if (!cvText) {
      return res.status(400).json({
        error: "Couldn't extract any text from that PDF. It may be a scanned image rather than a text-based PDF.",
      });
    }

    if (cvText.length > MAX_CV_CHARS) {
      cvText = cvText.slice(0, MAX_CV_CHARS);
    }

    const completion = await groq.chat.completions.create({
      model: "llama-3.3-70b-versatile",
      response_format: { type: "json_object" },
      messages: [
        {
          role: "system",
          content: "You are a CV/resume parsing and job-matching engine. Always respond with valid JSON only.",
        },
        { role: "user", content: PROMPT_TEMPLATE(cvText, jobDescription) },
      ],
    });
    const rawText = completion.choices[0].message.content;

    let parsed;
    try {
      parsed = extractJson(rawText);
    } catch (parseErr) {
      console.error("Failed to parse Groq response as JSON:", rawText);
      return res.status(502).json({
        error: "The AI response couldn't be parsed. Please try again.",
      });
    }

    res.json(parsed);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: err.message || "Something went wrong while analyzing the CV." });
  }
});

// Handles errors thrown by multer (oversized file, wrong file type) with clean JSON
// instead of falling through to Express's default HTML error page.
app.use((err, req, res, next) => {
  if (err instanceof multer.MulterError) {
    if (err.code === "LIMIT_FILE_SIZE") {
      return res.status(400).json({ error: "File is too large. Max size is 10MB." });
    }
    return res.status(400).json({ error: err.message });
  }
  if (err) {
    return res.status(400).json({ error: err.message || "Upload failed." });
  }
  next();
});

if (require.main === module) {
  app.listen(PORT, () => {
    console.log(`CV Matcher running at http://localhost:${PORT}`);
  });
}

module.exports = app;
