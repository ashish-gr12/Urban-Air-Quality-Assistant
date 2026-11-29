# Winter Smog & Air Quality Assistant

A web app that turns live air-quality data into personalized, smog-safe daily advice for Indian cities.

## Project structure

```
Urban_Air/
├── backend/    # Python FastAPI service (AQI fallback chain + Groq/OpenRouter advice)
└── frontend/   # React + Vite + Tailwind CSS client
```

## Prerequisites

- Python 3.11+
- Node.js 20+
- API keys (optional): OpenAQ, WAQI/AQICN, Groq, OpenRouter

## Local setup

Backend:

```powershell
cd backend
python -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements-dev.txt
Copy-Item .env.example .env
.\.venv\Scripts\python.exe -m uvicorn app.main:app --reload
```

Frontend:

```powershell
cd frontend
npm ci
npm run dev
```

The frontend expects `VITE_API_URL` (default `http://localhost:8000`).

## Environment variables

Copy `backend/.env.example` to `backend/.env` and fill in the keys you have.
Every key is optional: the service degrades gracefully when one is missing.

| Variable | Purpose | Default |
| -------- | ------- | ------- |
| `OPENAQ_API_KEY` | OpenAQ v3 (primary AQI) | unset |
| `WAQI_TOKEN` | WAQI/AQICN (AQI fallback) | unset |
| `GROQ_API_KEY` | Groq (primary LLM) | unset |
| `GROQ_MODEL` | Groq model | `openai/gpt-oss-120b` |
| `OPENROUTER_API_KEY` | OpenRouter (LLM fallback) | unset |
| `LLM_TIMEOUT_SECONDS` | Per-provider LLM timeout | `20` |
| `REQUEST_TIMEOUT_SECONDS` | AQI provider timeout | `8` |
| `ALLOWED_ORIGINS` | Comma-separated CORS origins | `http://localhost:5173` |

## Testing

```powershell
cd backend
.\.venv\Scripts\python.exe -m pytest -q

cd ..\frontend
npm test
npm run build
```

Tests are fully mocked and never call live providers.

To smoke-test the live Groq primary and OpenRouter fallback (requires keys in
`backend/.env`), run:

```powershell
.\.venv\Scripts\python.exe smoke_test_llm.py
```

## Deployment

See [docs/deployment.md](docs/deployment.md) for Render, Vercel, environment variables, CORS, and post-deploy smoke checks.

## Build status

| Phase | Scope | Status |
| ----- | ----- | ------ |
| 0 | Repository bootstrap | Done |
| 1 | Backend skeleton | Done |
| 2 | CPCB NAQI math | Done |
| 3 | AQI fallback chain | Done |
| 4 | Gemini advice | Done |
| 5 | `/api/analyze` endpoint | Done |
| 5.1 | Groq/OpenRouter advice chain | Done |
| 6 | Frontend scaffold | Done |
| 7 | Intake form | Done |
| 8 | AQI banner + advice | Done |
| 9 | Routine table | Done |
| 10 | Deployment docs | Done |
| 11 | Frontend premium polish | Done |
