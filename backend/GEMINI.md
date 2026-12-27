# Gemini setup

Set GEMINI_API_KEY as a backend secret and restart. The key selects Gemini for brief parsing, variant generation and optimization. Segmentation remains rule-based. GEMINI_MODEL optionally overrides gemini-flash-latest with a generateContent model ID available to your project. Each generation has a 30-second deadline.

Set LLM_PROVIDER=gemini to require Gemini even when the key is missing. LLM_PROVIDER=legacy selects Mistral and NVIDIA. Without a key or explicit provider, legacy remains the default. There is no automatic cross-provider retry. The email agent retains its existing template fallback.

Keep CAMPAIGN_MODE=demo for synthetic audiences and simulated delivery. Prompts still go to Google and can use billable quota. Use synthetic briefs only. Test from backend with node --test src/tests/llm.test.js.
