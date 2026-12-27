# AegisAI - Agentic AI for Campaign Email Generation

AegisAI is an AI-powered email marketing platform that automates campaign creation, audience segmentation, A/B testing, and performance optimization using a multi-agent architecture.

## Features

* 🤖 Agentic AI workflow powered by LangChain
* ✉️ Automated email campaign generation
* 🎯 Audience segmentation and cohort management
* 🧪 Subject line and content A/B testing
* 📈 Campaign performance analysis and optimization
* 🔄 Feedback-driven refinement loop for underperforming campaigns
* 📊 Engagement tracking and analytics dashboard

## Architecture

AegisAI uses a 4-agent system:

1. **Brief Agent** – Parses campaign requirements.
2. **Segmentation Agent** – Groups users into targeted cohorts.
3. **Content Generation Agent** – Creates personalized email campaigns.
4. **Optimization Agent** – Refines campaigns based on performance metrics.

## Tech Stack

### Frontend

* React.js

### Backend

* Node.js and Express

### AI & LLM

* LangChain
* Mistral LLM

### Database

* MongoDB

## Workflow

1. Upload or define user cohorts.
2. Segment users based on campaign requirements.
3. Generate personalized email content.
4. Run A/B testing on subject lines and email variations.
5. Analyze engagement metrics.
6. Automatically optimize underperforming campaigns.

## Verifying engagement metrics

Run `cd backend && npm test` with Node.js 24. The tests use synthetic reports and require no credentials.

Open rate and CTR divide delivered rows marked opened or clicked by total delivered rows. Zero deliveries mean results are pending. Relaunch reports pool counts across segments. These measure email deliveries, not unique people across campaigns. A fixture with 10 clicks from 10 deliveries and 0 from 90 gives 10% pooled CTR. The previous unweighted calculation gave 50%.

For real results, retain anonymized counts per variant, campaign dates, observation window, audience assignment and data source (simulation or live). Report relative lift as (variant rate − baseline rate) / baseline rate for a positive baseline. Only attribute lift to subject lines when other factors are held constant.

## Future Enhancements

* Multi-channel campaign support (Email + SMS + Push Notifications)
* Advanced personalization using user behavior data
* Real-time campaign monitoring dashboard
* Integration with major CRM platforms


Deployed Link  - https://campaignx-agent.onrender.com

## License

This project is licensed under the MIT License.



## Campaign access

All 11 campaign routes require a bearer token. New campaigns inherit the authenticated account ID. Records created before ownership tracking remain inaccessible until an administrator verifies and assigns their owner. Back up existing records before migrating them.

## Duplicate-send protection

Run `cd backend && npm test` on Node 24. The concurrency test invokes the orchestrator 100 times with mocked MongoDB and provider calls. One approval dispatches three variants and 99 competing approvals are rejected. This measures application behavior in a simulation.

The campaign status and version must match before a send can claim SENDING. After a crash or uncertain provider response, reconcile SENDING or FAILED records against provider history before any manual recovery. No automatic retry or provider-level exactly-once guarantee is available. An intentional retest or relaunch can contact recipients again. Within a relaunch the first matching segment wins.

## Campaign status benchmark

From backend on Node 24.24.0 run `npm run bench:status`. One local run with a synthetic 1,000-recipient campaign gave:

| Status read path | Campaign queries | Fixture JSON bytes | Median ms | p95 ms |
|---|---:|---:|---:|---:|
| Ownership check + full read | 2 | 85,169 | 5.07 | 49.69 |
| Owner-filtered projection | 1 | 408 | 1.54 | 30.79 |

The loopback HTTP harness alternates paths with 50 warmups and 500 measured requests each, checking identical response bodies. It models the previous and current reads using pre-encoded JSON and the same response builder. Fixture bytes describe simulated database results, not HTTP response size. Express, JWT validation, MongoDB, BSON and Mongoose hydration are excluded. Timings vary with host load and do not estimate production latency. Query counts exclude authentication.

## Persistent campaign reports

The Node server starts a MongoDB-backed polling worker after connecting. Run at least one active server for timely processing. Sleeping instances resume due work when awake. No Redis or new secrets are needed.

- The send-result write also stores reportDue. Existing records without a due date require manual reporting. A crash before this write still requires provider reconciliation for SENDING campaigns.
- Initial collection is due one minute after the last scheduled send (DD:MM:YY HH:mm:ss in IST), or one minute after saving if later. This is an initial observation window, not a guarantee that engagement has stabilized.
- A worker checks every ten seconds when idle. Its atomic claim increments the version and reserves the job for five minutes. Processing times out after four minutes. Underlying provider requests may finish later, but stale writes fail version checks.
- Automatic report work retries after 1, 2, 4, 8 and 16 minutes. It never invokes the email-send service. After six failed attempts, check report_error via campaign status. As the owner, request /api/campaign/collect-metrics with the temporary campaign_id for AB_TEST_SENT or /api/campaign/analyze with the real campaign_id for WINNER_SENT or RELAUNCHED (POST with bearer token). Confirm report availability first.
- Run npm test in backend on Node 24. Worker tests use an in-memory MongoDB substitute and simulated time. Validate with a staging database before deployment.

## Continuous integration

GitHub Actions checks pushes and pull requests on Node 24. The backend job installs locked dependencies, syntax-checks source files and runs npm test. The frontend job builds with Vite and uploads the dist directory for seven days. Neither job deploys the app or requires production credentials.
