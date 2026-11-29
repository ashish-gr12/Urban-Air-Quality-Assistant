# Deployment Guide

This guide deploys the backend as a Render web service and the frontend as a Vercel static site. Railway and Netlify are noted as alternatives where the commands differ.

## Architecture

- Backend: FastAPI service in `backend/`
- Frontend: Vite React app in `frontend/`
- API base URL: configured with `VITE_API_URL`
- CORS: backend `ALLOWED_ORIGINS` must contain the exact frontend URL

## Backend: Render

1. Create a new **Web Service** from this repository.
2. Set the root directory to `backend`.
3. Use Python 3.12.
4. Build command:

   ```bash
   pip install -r requirements.txt
   ```

5. Start command:

   ```bash
   uvicorn app.main:app --host 0.0.0.0 --port $PORT
   ```

6. Health check path: `/health`
7. Add environment variables from `backend/.env.example`.

Required and optional backend variables:

| Variable | Required | Purpose |
| --- | --- | --- |
| `OPENAQ_API_KEY` | Optional | OpenAQ v3 primary AQI provider |
| `WAQI_TOKEN` | Optional | WAQI/AQICN AQI fallback |
| `GROQ_API_KEY` | Optional | Groq primary LLM |
| `GROQ_MODEL` | Optional | Groq model, default `openai/gpt-oss-120b` |
| `OPENROUTER_API_KEY` | Optional | OpenRouter LLM fallback |
| `LLM_TIMEOUT_SECONDS` | Optional | Per-provider LLM timeout, default `20` |
| `REQUEST_TIMEOUT_SECONDS` | Optional | AQI provider timeout, default `8` |
| `ALLOWED_ORIGINS` | Required for browser access | Comma-separated frontend origins |
| `ENVIRONMENT` | Optional | Runtime environment label |

Example `ALLOWED_ORIGINS`:

```text
https://urban-air-quality-assistant.vercel.app
```

Notes:

- Every API key is optional. The backend degrades gracefully and uses rule-based advice when LLM providers are unavailable.
- `ALLOWED_ORIGINS` must not include a trailing slash.
- Free OpenRouter models can be slow. Increase `LLM_TIMEOUT_SECONDS` if fallback calls time out in production.

### Backend alternatives

Railway:

- Root directory: `backend`
- Build command: `pip install -r requirements.txt`
- Start command: `uvicorn app.main:app --host 0.0.0.0 --port $PORT`
- Add the same environment variables.

Fly.io:

- Deploy from `backend/`.
- Use a Python 3.12 image.
- Run `uvicorn app.main:app --host 0.0.0.0 --port 8080`.
- Expose port `8080`.
- Add the same environment variables as Fly secrets.

## Frontend: Vercel

1. Import this repository into Vercel.
2. Set the root directory to `frontend`.
3. Framework preset: Vite.
4. Build command:

   ```bash
   npm ci && npm run build
   ```

5. Output directory: `dist`
6. Add environment variable:

   ```text
   VITE_API_URL=https://your-backend-url
   ```

7. Deploy.

Netlify alternative:

- Base directory: `frontend`
- Build command: `npm run build`
- Publish directory: `dist`
- Add `VITE_API_URL` in Netlify environment variables.

Important: Vite embeds `VITE_API_URL` into the build output. Redeploy the frontend whenever the backend URL changes.

## Local production check

Backend:

```powershell
cd backend
.\.venv\Scripts\python.exe -m uvicorn app.main:app --host 127.0.0.1 --port 8000
```

Frontend:

```powershell
cd frontend
npm ci
npm run build
npm run preview
```

Set `VITE_API_URL=http://127.0.0.1:8000` before building for local production testing.

## Post-deploy smoke checklist

1. Open `https://your-backend-url/health`.
   - Expected: HTTP 200 with `{"status":"ok"}`.
2. Open the frontend and submit the **Pune Commuter** preset.
   - Expected: HTTP 200 from `POST /api/analyze`.
3. Verify the AQI banner shows:
   - city
   - PM2.5
   - NAQI
   - category
   - station
   - observed time
   - source link
4. Verify the provider badge shows one of:
   - `groq`
   - `openrouter`
   - `rule-based`
5. Verify fallback notices appear when AQI or LLM fallback is used.
6. Verify the routine table renders Morning, Midday, and Evening rows.
7. Check the browser console for CORS or network errors.
8. Optionally run the live LLM smoke test with local keys:

   ```powershell
   cd backend
   .\.venv\Scripts\python.exe smoke_test_llm.py
   ```

## Troubleshooting

### CORS errors in the browser

- Ensure `ALLOWED_ORIGINS` contains the exact frontend origin.
- Remove trailing slashes from origins.
- Redeploy the backend after changing CORS settings.

### Frontend cannot reach the backend

- Check `VITE_API_URL`.
- Rebuild and redeploy the frontend after changing it.
- Confirm the backend health endpoint is reachable.

### All LLM providers fail

- This is not a deployment failure. The app returns rule-based advice with `llm_provider="rule-based"`.
- Check `GROQ_API_KEY` and `OPENROUTER_API_KEY`.
- Increase `LLM_TIMEOUT_SECONDS` if requests time out.

### AQI providers fail

- The endpoint returns HTTP 503 only when every AQI provider fails.
- Check `OPENAQ_API_KEY` and `WAQI_TOKEN`.
- Confirm outbound network access from the backend host.

### Frontend build fails

- Run `npm ci` and `npm run build` locally.
- Ensure Node.js 20 or newer is used.
- Check that no required environment variable is missing at build time.

## CI

GitHub Actions runs on every push and pull request:

- Backend: install dependencies and run `pytest -q`
- Frontend: install dependencies, run `npm run lint`, run `npm test`, and run `npm run build`

Do not deploy a commit until both jobs are green.