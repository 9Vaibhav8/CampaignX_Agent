import test from "node:test"
import assert from "node:assert/strict"
import { campaignProvider } from "../services/campaignProvider.js"
import { summarizeReport } from "../services/metrics.js"

const env = { CAMPAIGNX_BASE_URL: "https://example.invalid/", CAMPAIGNX_API_KEY: "stub" }
const offline = new Proxy({}, { get() { throw Error("Unexpected network access") } })
test("demo needs no credentials and ignores configured HTTP clients", async () => {
  const provider = campaignProvider(offline, { ...env, CAMPAIGN_MODE: "demo" })
  const ids = (await provider.customers()).map(c => c.customer_id)
  assert.equal(new Set(ids).size, 1000)
  const result = await provider.send({ list_customer_ids: ids })
  assert.equal(result.simulated, true)
  const report = await provider.report(result.campaign_id)
  const restarted = campaignProvider(offline, { CAMPAIGN_MODE: "demo" })
  assert.deepEqual(await restarted.report(result.campaign_id), report)
  const { sent, delivered, opened, clicked } = summarizeReport(report.data)
  assert.equal(sent, 1000)
  assert.ok(sent >= delivered && delivered >= opened && opened >= clicked)
})
test("mode changes reject mismatched sends and reports before HTTP", async () => {
  const live = campaignProvider(offline, env)
  const demo = campaignProvider(offline, { CAMPAIGN_MODE: "demo" })
  await assert.rejects(live.send({ list_customer_ids: ["real", "demo-1"] }), /Demo IDs/)
  await assert.rejects(live.report("demo-1"), /Demo IDs/)
  await assert.rejects(demo.send({ list_customer_ids: ["real"] }), /synthetic/)
  await assert.rejects(demo.report("live"), /demo report/)
})
test("invalid configuration fails closed", () => {
  assert.throws(() => campaignProvider(offline, {}), /requires/)
  assert.throws(() => campaignProvider(offline, { ...env, CAMPAIGN_MODE: "demoo" }), /must be/)
})
test("live adapter preserves all three API contracts with stub HTTP", async () => {
  const calls = []
  const live = campaignProvider({
    get(url, opts) { calls.push([url, opts]); return { data: { data: [1] } } },
    post(url, body, opts) { calls.push([url, opts, body]); return { data: [{ campaign_id: "abc" }] } }
  }, env)
  assert.deepEqual(await live.customers(), [1])
  const payload = { list_customer_ids: ["1"], subject: "Example" }
  assert.deepEqual(await live.send(payload), [{ campaign_id: "abc" }])
  assert.deepEqual(await live.report("abc"), { data: [1] })
  assert.deepEqual(calls.map(c => c[0]), ["get_customer_cohort","send_campaign","get_report"].map(p => env.CAMPAIGNX_BASE_URL + "api/v1/" + p))
  assert.ok(calls.every(c => c[1].headers["X-API-Key"] === "stub"))
  assert.deepEqual(calls.map(c => c[1].timeout), [10000,15000,15000])
  assert.deepEqual(calls[2][1].params, { campaign_id: "abc" })
  assert.deepEqual(calls[1][2], payload)
})
