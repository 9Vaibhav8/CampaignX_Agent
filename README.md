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
