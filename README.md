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
