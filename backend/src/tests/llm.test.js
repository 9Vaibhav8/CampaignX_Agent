import test from "node:test"
import assert from "node:assert/strict"
import { geminiText, useGemini } from "../services/llm.js"

const env = { GEMINI_API_KEY: "stub-key", GEMINI_MODEL: "test-model" }
const reply = text => Response.json({ candidates: [{ content: { parts: [{ text }] } }] })

test("Gemini selection preserves legacy installations and explicit override", () => {
  assert.equal(useGemini({}), false)
  assert.equal(useGemini(env), true)
  assert.equal(useGemini({ ...env, LLM_PROVIDER: "legacy" }), false)
  assert.throws(() => useGemini({ LLM_PROVIDER: "typo" }))
})
test("requests JSON with a deadline and keeps key out of URL", async () => {
  const result = await geminiText("brief", env, async (url, options) => {
    assert.ok(url.endsWith("/test-model:generateContent"))
    assert.ok(!url.includes(env.GEMINI_API_KEY))
    assert.equal(options.headers["x-goog-api-key"], env.GEMINI_API_KEY)
    assert.ok(options.signal instanceof AbortSignal)
    assert.equal(JSON.parse(options.body).contents[0].parts[0].text, "brief")
    return reply('{"segment":"all"}')
  })
  assert.equal(JSON.parse(result).segment, "all")
})
test("missing key and quota failures are actionable without echoing provider data", async () => {
  await assert.rejects(geminiText("brief", {}), /GEMINI_API_KEY/)
  await assert.rejects(geminiText("brief", env, async () => new Response("stub-key", {status:429})),
    err => err.message.includes("429") && !err.message.includes("stub-key"))
})
test("timeout and invalid responses terminate generation", async () => {
  await assert.rejects(geminiText("brief", env, async () => { throw new DOMException("", "TimeoutError") }), /timed out/)
  await assert.rejects(geminiText("brief", env, async () => reply("oops")), /invalid JSON/)
  await assert.rejects(geminiText("brief", env, async () => Response.json({})), /no complete/)
})
