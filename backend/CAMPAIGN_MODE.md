# CampaignX provider

Set CAMPAIGN_MODE=demo in the backend environment before starting the server. Use a separate demo database and the same mode for every worker. The provider generates 1,000 synthetic profiles, simulates delivery without sending email, and reconstructs simulated reports from the stored campaign ID. No CampaignX credentials are needed. The sample rates are arbitrary and do not measure message quality. The existing UI may still display live delivery language, so keep this mode internal until the UI labels simulations.

Live is the default for compatibility. It requires CAMPAIGNX_BASE_URL and CAMPAIGNX_API_KEY. Unknown modes fail. Never switch modes with outstanding jobs. Demo IDs use the reserved demo- prefix. No automatic fallback occurs.

Both modes still require the existing database, authentication and AI configuration. To test the adapter without credentials, run node --test src/tests/provider.test.js from backend.
