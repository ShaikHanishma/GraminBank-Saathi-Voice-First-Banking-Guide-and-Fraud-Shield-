# GraminBank Saathi — Architecture & Safety Design

## System Architecture

```mermaid
flowchart LR
    User["Rural / First-Time User (360px / 768px / 1280px PWA)"]
    Voice["Web Speech API (STT + TTS + Live Captions)"]
    UI["React + Vite + Tailwind PWA"]
    IDB["IndexedDB + Service Worker Cache"]
    API["FastAPI Backend + CORS + Rate Limiter"]
    Guard["Guardrails (OTP/PIN Block + Injection Filter)"]
    Agent["5-Step Saathi Agent (SSE Stream)"]
    Tools["9 Pydantic Tools + scikit-learn TF-IDF RAG"]
    LLM["Cost-Aware LLM Router: Ollama -> OpenRouter -> Keyword Fallback"]
    DB["SQLite (Mistakes Memory, Progress, Demo Auth, Demo Accounts)"]
    Data["/data/*.json (Schemes, Banks, Scenarios, 66 Tips, KYC, EN/TE/HI)"]

    User <--> Voice
    Voice <--> UI
    UI <--> IDB
    UI <-- "REST & SSE" --> API
    API --> Guard --> Agent --> Tools
    Agent --> LLM
    Tools <--> Data
    Tools <--> DB
```

## Controlled 5-Step Agent Loop
1. **Understand (`step 1`)**: Run safety guardrails (interrupt OTP/PIN/CVV/account numbers, strip prompt injection, block real transfers/personalized investment advice) and detect language (`en`, `te`, `hi`).
2. **Choose Tool (`step 2`)**: Route intent deterministically across the 9 registered Pydantic tools (`scheme_finder`, `emi_calculator`, `fd_rd_calculator`, `fraud_link_checker`, `bank_directory_lookup`, `kyc_checklist`, `daily_tip_and_quiz`, `security_rehearsal_starter`, `rag_search`).
3. **Run Tool (`step 3`)**: Execute pure Python tool with strict Pydantic input/output validation.
4. **Check Result (`step 4`)**: Verify output completeness; optionally fall back to TF-IDF `rag_search` if primary lookup is empty, and check SQLite `learning_mistakes` for revision prompts.
5. **Reply (`step 5`)**: Synthesize grounded multilingual response (via Ollama -> OpenRouter -> deterministic fallback) with explicit `tools_used` and `sources`.

## Real Multi-Bank Linking vs. Demo Prototype
GraminBank Saathi uses **sample demo accounts only** (`DEMO with sample data, not connected to any bank`). Production multi-bank integration in India must operate through the **Reserve Bank of India (RBI) Account Aggregator (AA)** ecosystem using licensed FIPs (banks), FIUs, and explicit, time-bound, revocable user consent.
