# Vantage

Vantage is a small web app that turns strategic plan text (or an uploaded document) into an **execution-ready workforce blueprint**: generated **initiatives**, **agent roles**, and a **relationship map** showing how agents connect to initiatives.

## What it does

- Accepts input as pasted text or uploaded files (`.txt`, `.pdf`, `.md`).
- If a PDF is uploaded, it extracts text server-side and then runs the analysis.
- Calls an external **n8n webhook** to generate:
  - `initiatives[]`
  - `agents[]`
  - `edges[]` (initiative-to-agent relationships)
  - a `summary` (counts by wave + orchestrators)
- Visualizes the resulting architecture in a “workforce map” (wave rows, edge arrows, orchestrator badge).
- Exports the generated result as JSON.

## Tech stack

- **Next.js 14** (React app router)
- **React 18**
- **TypeScript 5**
- **pdf2json** (server-side PDF text extraction)
- **n8n webhook** (analysis/generation backend)
- Styling via custom **CSS** + inline styles, with **Google Fonts** (`Instrument Serif`, `DM Mono`, `DM Sans`)

## API routes

- `POST /api/parse-pdf`
  - Body: `{ base64: string }`
  - Returns: `{ text: string }`
- `POST /api/analyse`
  - Body: `{ orgName?: string, text: string }`
  - Forwards the request to `process.env.N8N_VANTAGE_URL` and returns the generated JSON result.
