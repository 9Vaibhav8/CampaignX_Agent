export function useGemini(env = process.env) {
  const mode = (env.LLM_PROVIDER ?? (env.GEMINI_API_KEY?.trim() ? "gemini" : "legacy")).trim().toLowerCase()
  if (!["legacy", "gemini"].includes(mode)) throw Error("LLM_PROVIDER must be gemini or legacy")
  return mode === "gemini"
}

export async function geminiText(prompt, env = process.env, request = fetch) {
  const key = env.GEMINI_API_KEY?.trim()
  if (!key) throw Error("Set GEMINI_API_KEY on the backend")
  const model = env.GEMINI_MODEL?.trim() || "gemini-flash-latest"
  if (!/^[a-zA-Z0-9._-]+$/.test(model)) throw Error("Invalid GEMINI_MODEL")
  const signal = AbortSignal.timeout(30000)
  let response, body
  try {
    response = await request("https://generativelanguage.googleapis.com/v1beta/models/" + model + ":generateContent", {
      method: "POST", signal,
      headers: { "Content-Type": "application/json", "x-goog-api-key": key },
      body: JSON.stringify({
        contents: [{ role: "user", parts: [{ text: prompt }] }],
        generationConfig: { responseMimeType: "application/json" }
      })
    })
    if (response.ok) body = await response.json()
  } catch (err) {
    if (signal.aborted || err.name === "TimeoutError") throw Error("Gemini timed out after 30 seconds")
    throw Error("Could not read the Gemini response")
  }
  if (!response.ok) {
    const hints = { 400: "check the request and API key", 403: "check API access",
      404: "check GEMINI_MODEL", 429: "check quota or retry later" }
    throw Error("Gemini HTTP " + response.status + " — " + (hints[response.status] || "generation failed"))
  }
  const candidate = body?.candidates?.[0]
  const text = candidate?.content?.parts?.filter(p => !p.thought).map(p => p.text).join("").trim()
  if (!text || (candidate.finishReason && candidate.finishReason !== "STOP"))
    throw Error("Gemini returned no complete answer")
  try {
    const parsed = JSON.parse(text)
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) throw Error()
  } catch { throw Error("Gemini returned invalid JSON object") }
  return text
}

export async function invokeTemplate(prompt, input) {
  if (useGemini()) return { content: await geminiText(await prompt.format(input)) }
  const { ChatMistralAI } = await import("@langchain/mistralai")
  const model = new ChatMistralAI({
    apiKey: process.env.MISTRAL_API_KEY, model: "mistral-small-latest", temperature: 0.5,
    maxRetries: 0
  })
  return prompt.pipe(model).invoke(input, { signal: AbortSignal.timeout(30000) })
}
