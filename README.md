# GraminBank Saathi

> **Learning and safety prototype. Not an official banking app.**

**GraminBank Saathi** is a voice-first, multilingual (`English`, `తెలుగు`, `हिन्दी`), installable Progressive Web App (PWA) and agentic AI banking guide & fraud shield designed for rural and first-time banking customers in India.

---

## Key Features
- **Voice-First Startup & Persistent Modes**: Splash screen unlocks audio on tap, greets the user by voice in the last-used language, asks *"Would you like Voice Mode or Text Mode?"* (accepting both tap and spoken answers), and provides a persistent Voice/Text toggle on every screen without losing your place.
- **Demo Sign-In (`Demo sign-in, not real banking`)**: Choose salted hashed Demo PIN (default `1234`), local 2-minute expiring Demo OTP (3 attempts max, never sent via SMS), or optional Demo Voice Passphrase (with clear non-biometric security warning). Collects zero personal data.
- **Controlled 5-Step Saathi AI Agent (SSE)**: Tool-calling agent (`understand -> choose_tool -> run_tool -> check_result -> reply`) over 9 Pydantic tools and `scikit-learn` TF-IDF RAG, streaming live steps, tools used, and sources.
- **Cost-Aware AI Routing**: Local **Ollama** first -> **OpenRouter** fallback via environment variable -> **keyword + TF-IDF fallback** when offline/unconfigured.
- **Strict Safety Guardrails**: Interrupts and refuses to store OTP/PIN/CVV/password/account numbers, blocks prompt injections inside pasted SMS/links, refuses real transactions or personalized stock advice, and replies *"I am not sure"* instead of guessing.
- **Rural Banking & Fraud Shield Toolkit**:
  - **Scheme Finder**: Questionnaire recommending PMJDY, PMJJBY, PMSBY, Atal Pension Yojana, MUDRA (Shishu, Kishor, Tarun), Kisan Credit Card, Sukanya Samriddhi, and SHG-Bank Linkage.
  - **Calculators**: EMI, FD, RD, Simple & Compound Interest with plain-language explanations.
  - **KYC Checklist**: Private on-device document checklist (Savings, Loan, Re-KYC).
  - **Bank Directory**: Grouped official domains (Public, Private, Small Finance, RRBs, Regulators) with no bank logos and an external-link warning modal.
  - **Fraud Link Checker**: Checks exact official match, Levenshtein lookalike distance, homoglyphs, suspicious keywords, shorteners, raw IPs, missing HTTPS, odd TLDs, and subdomain tricks — outputs strictly *Matches official site*, *Suspicious*, or *Cannot verify*, never says *100% safe*, and promotes Helpline **1930** / **cybercrime.gov.in**.
  - **Security Desk**: 12 interactive scam scenarios (Fake KYC, OTP call, Lottery, Electricity threat, AnyDesk/TeamViewer, Fake helpline, QR collect scam, Job fee, Fake loan app, SIM swap, UPI refund, Phishing link) + Voice Rehearsal (*"I will call my bank myself"*) + Golden Rule card.
  - **Daily Learning**: 66 tips rotated by date + 3-question quiz + SQLite/IndexedDB mistake memory for revision.
  - **Demo Multi-Bank Dashboard & About**: Sample accounts clearly labeled *DEMO with sample data, not connected to any bank*, plus RBI Account Aggregator explanation.

---

## Folder Structure
```text
graminbank-saathi/
├── frontend/     # React + Vite + Tailwind CSS + PWA (manifest, icons, sw.js, IndexedDB)
├── backend/      # FastAPI + Pydantic + SQLite + scikit-learn TF-IDF RAG + 5-step Agent
├── data/         # schemes.json, banks.json, scenarios.json, tips.json, kyc.json, translations/{en,te,hi}.json
├── docs/         # architecture.md
├── tests/        # pytest suite, 25-question agent routing eval, Vitest frontend unit tests
├── .env.example
└── README.md
```

---

## Architecture Diagram
```text
+-------------------------------------------------------------------+
|               PWA Frontend (React + Vite + Tailwind)              |
|  Voice Engine (Web Speech STT/TTS + Captions) | IndexedDB + SW    |
+---------------------------------+---------------------------------+
                                  | HTTP JSON + SSE (/api/agent/stream)
                                  v
+-------------------------------------------------------------------+
|             FastAPI Backend (CORS + Rate Limiter)                 |
|  Guardrails -> <=5-Step Saathi Agent -> 9 Pydantic Tools + TF-IDF |
|  Cost-Aware AI: Ollama (local) -> OpenRouter (env) -> Keyword     |
|  SQLite: Mistakes Memory, Progress, Salted Demo PIN, Demo OTP     |
+---------------------------------+---------------------------------+
                                  |
                                  v
+-------------------------------------------------------------------+
|  /data/*.json (Schemes, Banks, 12 Scenarios, 66 Tips, EN/TE/HI)   |
+-------------------------------------------------------------------+
```

---

## Local Setup & One-Command Run

### 1. Environment Variables
Copy `.env.example` to `.env` (and `backend/.env.example` to `backend/.env`) if using OpenRouter or custom Ollama settings:
```bash
cp .env.example .env
cp backend/.env.example backend/.env
```
Key variables:
- `OLLAMA_BASE_URL` (default `http://localhost:11434`)
- `OLLAMA_MODEL` (default `llama3.2`)
- `OPENROUTER_API_KEY` (optional cloud fallback; leave empty to run 100% locally)
- `OPENROUTER_MODEL` (default `meta-llama/llama-3.2-3b-instruct:free`)
- `ALLOWED_ORIGINS` (frontend URLs)
- `RATE_LIMIT_PER_MINUTE` (default `30`)
- `VITE_API_BASE_URL` (default `http://localhost:8000`)

### 2. Backend Setup, Seed & Start (One Command)
```powershell
cd backend
python -m venv .venv
.\.venv\Scripts\pip install -r requirements.txt
.\.venv\Scripts\python -m app.seed
```
Run backend with one command:
```powershell
.\.venv\Scripts\python -m uvicorn app.main:app --host 0.0.0.0 --port 8000
```

### 3. Frontend Setup & Start (One Command)
```powershell
cd frontend
npm install
```
Run frontend with one command:
```powershell
npm run dev
```
Open `http://localhost:5173`. Default Demo PIN is `1234`, or use the 2-minute Demo OTP tab.

---

## Running Tests & Agent Routing Eval
```powershell
# Backend unit tests, API/SSE tests, and 25-question Agent Tool Routing Eval
.\backend\.venv\Scripts\python.exe tests\eval_agent_routing.py
.\backend\.venv\Scripts\python.exe -m pytest tests\test_phase2_core.py tests\test_phase3_api.py -v

# Frontend unit tests (mode switching, voice command routing, offline calculators & fraud check)
cd frontend
npm test
```

---

## Offline Use (PWA)
- Installing via browser **"Install App"** registers `public/sw.js` to cache the app shell and static assets.
- `IndexedDB` stores user preferences (language, Voice/Text mode, speech speed, hashed Demo PIN, KYC checklist ticks, daily quiz/scam progress, and local mistake memory).
- **Offline features**: Scheme Finder, all 5 Calculators, KYC Checklist, Bank Directory, Fraud Link Checker, Security Desk, Daily Learning (66 tips + 3-question quiz), and Demo Dashboard all continue working offline.
- **Offline voice note**: Browser `SpeechRecognition` typically requires internet in Chromium; when offline, the app automatically displays a clear text fallback notice while retaining `speechSynthesis` spoken output where supported.

---

## Deployment

### Frontend on Vercel
1. Import the repository in Vercel and set **Root Directory** to `frontend`.
2. Build Command: `npm run build` | Output Directory: `dist`.
3. Set Environment Variable: `VITE_API_BASE_URL=https://<your-render-service>.onrender.com`.
4. Ensure `frontend/vite.config.js` alias `@data` resolves cleanly (or deploy from repository root so `../data` is included in Vercel's build context — set Root Directory `.` with Build Command `cd frontend && npm install && npm run build` and Output Directory `frontend/dist`).

### Backend on Render
1. Create a new **Web Service** on Render pointing to the repository root (so `backend/` and `data/` are both available).
2. Build Command: `pip install -r backend/requirements.txt && python -m app.seed` (with `PYTHONPATH=backend`).
3. Start Command: `cd backend && uvicorn app.main:app --host 0.0.0.0 --port $PORT`.
4. Set Environment Variables on Render: `OPENROUTER_API_KEY` (optional), `ALLOWED_ORIGINS=https://<your-vercel-app>.vercel.app`, `RATE_LIMIT_PER_MINUTE=30`.

---

## Known Limitations
1. **Educational Prototype Only**: No real bank connectivity, payments, KYC submission, or RBI Account Aggregator integration.
2. **Data Verification Required (`_verify`)**: Scheme limits/premiums (`schemes.json`) and bank/RRB URLs (`banks.json`) carry `_verify_comment` / `verify_before_release` markers and must be verified against official circulars before production use.
3. **Web Speech API Browser Variance**: `SpeechRecognition` and Telugu/Hindi `speechSynthesis` voices depend on OS/browser support and usually require internet for STT; text input and live captions are always available as fallbacks.
4. **Heuristic Fraud Checker**: Catches common phishing patterns (lookalikes, shorteners, raw IPs, HTTP, odd TLDs, subdomain tricks, scam keywords), so a `"Matches official site"` result is never `"100% safe"`.
5. **Local SQLite Persistence**: Suitable for single-instance prototype/demo; hosted multi-worker deployments would migrate to managed Postgres.
