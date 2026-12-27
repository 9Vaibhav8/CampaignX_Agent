# AegisAI

[![CampaignX CI](https://github.com/9Vaibhav8/CampaignX_Agent/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/9Vaibhav8/CampaignX_Agent/actions/workflows/ci.yml)

AegisAI turns a campaign brief into three email variants, tests approved variants on a sample audience, and recommends a winner for the remaining recipients. A reviewer controls delivery, retesting, and relaunches.

[Quick start](#quick-start) · [Architecture](#architecture) · [Configuration](#configuration) · [API](#api) · [Verification](#verification) · [Operations](#operations)

> [!IMPORTANT]
> **Set `CAMPAIGN_MODE=demo` before starting a local server.** The default is `live`. Demo mode uses 1,000 synthetic profiles and simulates delivery and reporting. It still sends prompts to the configured AI provider and can consume quota. Use fictional briefs and a separate database.

## Quick start

Use Node.js 24, npm, a running MongoDB instance, and a Gemini API key. To check the code without a database or provider credentials, skip to [Verification](#verification).

### 1. Install dependencies

```sh
git clone https://github.com/9Vaibhav8/CampaignX_Agent.git
cd CampaignX_Agent
npm ci --prefix backend
npm ci --prefix frontend
```

### 2. Configure the backend

Create `backend/.env` and replace both placeholders. Generate a unique signing secret with `node -e "console.log(require('node:crypto').randomBytes(32).toString('hex'))"`.

```dotenv
PORT=5000
MONGO_URI=mongodb://127.0.0.1:27017/aegis_demo
JWT_SECRET=replace_with_generated_secret
CAMPAIGN_MODE=demo
LLM_PROVIDER=gemini
GEMINI_API_KEY=replace_with_your_key
```

### 3. Point the frontend at the local API

Create `frontend/.env.local` with the following public setting. Include the `/api` suffix. Without this setting, the frontend targets the hosted backend, even when running locally.

```dotenv
VITE_API_URL=http://localhost:5000/api
```

Keep credentials in the backend environment. Vite includes `VITE_*` values in the browser bundle.

### 4. Start both services

Run these commands in separate terminals from the repository root.

```sh
# Terminal 1
cd backend
npm run dev
```

```sh
# Terminal 2
cd frontend
npm run dev
```

Open the local URL printed by Vite. Register a test account and submit a fictional brief.

> Draft a term deposit campaign for 100 customers. Use a friendly tone and invite readers to explore the product. Do not invent interest rates.

Review the three drafts before approving any action. For exactly 100 eligible recipients, the initial test uses 20 and reserves 80 for the winner. Demo engagement is simulated and cannot establish which copy would perform better with real customers.

## Architecture

```mermaid
flowchart TD
    UI["React and Vite"] --> API["Express API"]
    API --> O["Campaign orchestrator"]
    O --> AI["Brief, copy and optimization agents"]
    O --> S["Rule-based segmentation"]
    S --> P["Campaign provider"]
    O --> P
    O --> DB[("MongoDB")]
    W["Report worker"] --> DB
    W --> O
    P --> D["Demo simulator"]
    P --> L["Live CampaignX API"]
```

The [orchestrator](backend/src/orchestrator/campaignOrchestrator.js) coordinates four agents. The [LLM service](backend/src/services/llm.js) controls text generation. The [campaign provider](backend/src/services/campaignProvider.js) independently selects the audience, delivery, and reporting implementation.

| Stage | Behavior |
| --- | --- |
| [Brief](backend/src/agents/briefAgent.js) | Extracts campaign constraints, the target segment, and recipient limits from the prompt. |
| [Segmentation](backend/src/agents/segmentationAgent.js) | Classifies customers with rules, ranks them by engagement, and builds segment-specific guidance. |
| [Generation](backend/src/agents/campaignAgent.js) | Generates three variants in parallel. If generation fails, the agent can use template copy and records `meta.usedFallback`. |
| [Optimization](backend/src/agents/optimizationAgent.js) | Uses campaign results and segment summaries to propose revisions for review. |

### Delivery and scoring

- **Fewer than 30 recipients:** approve one variant for direct delivery. The campaign skips the split test.
- **30 or more recipients:** the initial test reserves 20% of recipients, rounded up, and divides them among approved variants. Confirm the winner before sending to the remainder.
- **Ranking:** the score is `0.70 × click_rate + 0.30 × open_rate`. For example, a 10% click rate and 30% open rate yield a score of 0.16.
- **Aggregation:** [metrics](backend/src/services/metrics.js) sum opens, clicks, and deliveries across segments before calculating rates. Zero deliveries yield zero rates. Incomplete reports are rejected.

## Configuration

The backend loads environment variables at startup. Restart it after changes. Restart Vite during development or rebuild the frontend after changing its API URL.

| Backend variable | Purpose |
| --- | --- |
| `MONGO_URI`, `JWT_SECRET` | MongoDB connection and JWT signing secret. |
| `PORT`, `JWT_EXPIRE` | HTTP port and token lifetime. Defaults are `5000` and `7d`. |
| `CAMPAIGN_MODE` | `demo` or `live`. Omission selects live delivery. Invalid modes fail. |
| `CAMPAIGNX_BASE_URL`, `CAMPAIGNX_API_KEY` | Required for live cohort retrieval, delivery, and reporting. |
| `CAMPAIGN_CTA_URL`, `CAMPAIGN_UNSUBSCRIBE_URL` | Override the sample SuperBFSI links. Verify both destinations before live delivery. |
| `LLM_PROVIDER` | `gemini` or `legacy`. If omitted, a nonempty Gemini key selects Gemini. Otherwise the backend selects legacy. |
| `GEMINI_API_KEY`, `GEMINI_MODEL` | Gemini credentials and optional model ID. Default model is `gemini-flash-latest`. |
| `MISTRAL_API_KEY`, `NVIDIA_API_KEY` | Legacy mode uses Mistral for briefs and copy, and NVIDIA-hosted Qwen for optimization. |

There is no automatic switch between AI providers. A template fallback for email copy cannot recover a failed brief. See [Gemini setup](backend/GEMINI.md) and [campaign modes](backend/CAMPAIGN_MODE.md).

## API

Register or sign in through [authentication routes](backend/src/routes/authRoutes.js). Send `Authorization: Bearer <token>` for [chat](backend/src/routes/chatRoutes.js) and all [campaign routes](backend/src/routes/campaignRoutes.js). Campaign access is scoped to the signed-in owner.

| Method | Path | Purpose |
| --- | --- | --- |
| POST | `/api/auth/register`, `/api/auth/login` | Create an account or sign in. |
| POST | `/api/campaign/create` | Submit a JSON body with a `brief` string. Retain the returned temporary `campaign_id`. |
| GET | `/api/campaign/status/:campaign_id` | Poll with the temporary ID, including after delivery. |
| POST | `/api/campaign/approve`, `/api/campaign/reject` | Review drafts. Approval accepts `accepted_variant_ids`. |
| POST | `/api/campaign/collect-metrics`, `/api/campaign/confirm-winner` | Collect test results or authorize delivery of the winner. |
| POST | `/api/campaign/analyze` | Analyze a delivered campaign using its provider ID. |

See the [campaign controller](backend/src/controllers/campaignController.js) for request fields, retesting, and relaunch actions.

## Verification

Run from the repository root after installing dependencies.

```sh
npm test --prefix backend
npm run build --prefix frontend
npm run bench:status --prefix backend
```

[GitHub Actions](.github/workflows/ci.yml) checks backend syntax, runs the tests, builds the frontend, and retains the Vite artifact for seven days. The workflow does not deploy either service.

### Status read benchmark

The [loopback benchmark](backend/scripts/status-benchmark.js) compares a separate ownership check and full read with a single [owner-filtered projection](backend/src/services/status.js). Each path uses 50 warmups and 500 measured requests against a 1,000-recipient fixture. The harness alternates request order and requires identical HTTP response bodies.

| Read path | Campaign reads | Fixture bytes | Median / p95, run 1 | Median / p95, run 2 |
| --- | ---: | ---: | ---: | ---: |
| Ownership check and full read | 2 | 85,169 | 5.07 / 49.69 ms | 3.30 / 9.67 ms |
| Owner-filtered projection | 1 | 408 | 1.54 / 30.79 ms | 1.01 / 3.85 ms |

Both local runs used Node.js 24.24.0. Fixture bytes measure simulated database results. The harness excludes Express, JWT validation, MongoDB network calls, BSON decoding, and Mongoose hydration. Timings depend on host load and should not be used as production latency estimates.

## Operations

### Deploying the two services

| Service | Root directory | Build command | Runtime or output |
| --- | --- | --- | --- |
| Backend web service | `backend` | `npm ci` | `npm start` |
| Frontend static site | `frontend` | `npm ci && npm run build` | Publish `dist` |

Set `VITE_API_URL` to the deployed backend origin plus `/api` before building. Verify the deployed commit for each service. A successful `GET /` on the backend confirms the server responds. Test a fictional brief in demo mode separately to validate generation.

### Delivery safeguards

Approval claims a campaign by matching its state and version before entering `SENDING`. In the mocked concurrency test, one of 100 competing approvals claimed the campaign. This guard cannot guarantee exactly-once delivery at the external provider.

**If a send is interrupted**, reconcile `SENDING` or `FAILED` records with provider history before taking further action. Sends do not retry automatically. An intentional retest or relaunch can contact recipients again. Within one relaunch, the first matching approved segment takes precedence.

### Report recovery

The [report worker](backend/src/services/reportWorker.js) starts after MongoDB connects. Keep at least one server awake. The send-result write stores the report schedule. The first check is due one minute after the later of the last scheduled send or the save time. Scheduled times use `DD:MM:YY HH:mm:ss` in IST.

- The idle worker polls every 10 seconds. A claim lasts five minutes and processing times out after four. Version checks reject stale writes.
- Report collection retries after 1, 2, 4, 8, and 16 minutes. Retries never invoke delivery.
- After six failures, inspect `report_error`, `report_attempts`, and `report_due` on the status endpoint. Confirm the provider has results before requesting manual collection.

| Campaign state | Manual recovery as the campaign owner |
| --- | --- |
| `AB_TEST_SENT` | POST to `/api/campaign/collect-metrics` with the temporary ID in `campaign_id`. |
| `WINNER_SENT` or `RELAUNCHED` | POST to `/api/campaign/analyze` with the provider ID in `campaign_id`. |

### Troubleshooting

| Symptom | Check |
| --- | --- |
| Local changes have no effect | Verify the frontend API URL and confirm the service deployed the intended repository, branch, and commit. |
| The dashboard opens but history fails with 401 | Sign in again to refresh the session. |
| Brief generation times out | Inspect the backend error and provider quota. A timeout alone does not identify the cause. |
| A campaign returns 404 | Check the temporary ID and signed-in account. Back up legacy records and verify ownership before assigning an owner. |
| Reports are overdue | Check that the server is awake. Older records without a due date require manual collection. |

Use separate databases for demo and live workloads. Keep all workers on the same mode and drain outstanding jobs before switching modes.

## License

MIT.
