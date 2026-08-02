# CV Matcher

Upload a CV (PDF), paste a job description, and get back:
- Structured candidate data (name, contact, skills, experience, education) extracted by Gemini
- A 0-100 match score against the job description
- Strengths and gaps analysis

## Stack
- Node.js + Express (backend)
- `pdf-parse` to extract text from the uploaded PDF
- Groq API (`groq-sdk`, Llama 3.3 70B) for structured extraction + scoring — free tier, no card required
- Vanilla HTML/CSS/JS frontend (no framework)

## Setup

1. Install dependencies:
   ```bash
   npm install
   ```

2. Get a free Groq API key: https://console.groq.com/keys (sign up, no credit card needed)

3. Copy `.env.example` to `.env` and add your key:
   ```bash
   cp .env.example .env
   ```
   ```
   GROQ_API_KEY=your_key_here
   ```

4. Run it:
   ```bash
   npm start
   ```

5. Open http://localhost:3000

## How it works

1. User uploads a PDF CV + pastes a job description.
2. Backend extracts raw text from the PDF with `pdf-parse`.
3. That text + the job description get sent to Groq (Llama 3.3 70B) with a prompt that forces a strict JSON schema (name, skills, experience, education, matchScore, matchSummary, strengths, gaps), using Groq's JSON mode for reliable output.
4. The JSON is parsed and rendered directly in the UI — no framework, just DOM updates.

## Testing

Run the test suite (covers input validation on `/api/analyze` — missing file, missing job description, oversized job description, non-PDF rejection):
```bash
npm test
```
Uses Node's built-in test runner, no extra dependency needed.

## License

MIT — see [LICENSE](./LICENSE).

## Possible extensions (good for a CV/portfolio writeup)

- Persist past analyses (SQLite/Postgres) so a user can compare multiple job descriptions against the same CV
- Support DOCX uploads
- Add auth so recruiters can save shortlists
- Batch mode: one job description vs. multiple CVs, ranked by score
- Swap Gemini for a provider-agnostic layer (OpenAI/Claude) behind an interface

## Notes

- Max upload size: 10MB, PDF only.
- Scanned/image-only PDFs won't extract text — a future improvement would be OCR fallback.
