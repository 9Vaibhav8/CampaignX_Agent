import test from "node:test"
import assert from "node:assert/strict"
import { registerHooks } from "node:module"
import { transition } from "../services/transition.js"

let row, calls, fail
const Model = {
  async findOne(query) {
    if (!Object.entries(query).every(([key,value]) => row[key] === value)) return null
    return structuredClone(row)
  },
  async updateOne(query, changes) {
    if (!Object.entries(query).every(([key,value]) => row[key] === value)) return { matchedCount: 0 }
    const { $inc, ...fields } = changes
    Object.assign(row, fields)
    row.version += $inc.version
    return { matchedCount: 1 }
  }
}
async function sendCampaign(_, ids) {
  calls.push(ids)
  if (fail && calls.length === 2) throw Error("timeout")
  return { campaign_id: "provider-" + calls.length }
}
globalThis.dispatchMocks = { Campaign: Model, sendCampaign }
const hooks = registerHooks({
  resolve(name, context, next) {
    if (/^\.\.\/(agents|models)\//.test(name) || /\/(campaign|report)Service.js$/.test(name) || name === "dotenv/config") {
      const code = "export const { Campaign, sendCampaign } = globalThis.dispatchMocks; export const interpretBrief=null, segmentUsers=null, generateCampaign=async()=>({}), optimizeCampaign=null, optimizeAllVariants=null, getCampaignReport=async()=>({sent:10,opened:10,clicked:10,delivered:10,click_rate:1,open_rate:1})"
      return { url: "data:text/javascript," + encodeURIComponent(code), shortCircuit: true }
    }
    return next(name, context)
  }
})
const api = await import("../orchestrator/campaignOrchestrator.js")
hooks.deregister()
delete globalThis.dispatchMocks
const flush = () => new Promise(resolve => setImmediate(resolve))
test.beforeEach(() => {
  calls = []
  fail = false
  row = { _id: "1", user_id: "u", temp_id: "t", version: 1, status: "PENDING_APPROVAL",
    variants: ["A","B","C"].map(id => ({ id, campaign: {}, segment: "general" })),
    testGroup: ["a","b","c","d","e","f"], fullGroup: ["g","h"], strategyHints: {} }
})
test("100 concurrent approvals yield one three-variant batch", async () => {
  const results = await Promise.allSettled(Array.from({length:100}, () => api.approveCampaign("u","t")))
  assert.equal(results.filter(r => r.status === "fulfilled").length, 1)
  assert.equal(results.filter(r => /already changed/.test(r.reason?.message)).length, 99)
  assert.equal(calls.length, 3)
  assert.deepEqual(calls.flat(), row.testGroup)
  await flush()
})
test("partial provider failure blocks replay", async () => {
  fail = true
  await assert.rejects(api.approveCampaign("u","t"), /timeout/)
  assert.equal(row.status, "FAILED")
  const count = calls.length
  await assert.rejects(api.approveCampaign("u","t"), /already/)
  assert.equal(calls.length, count)
})
test("stale version cannot reclaim the same status", async () => {
  const stale = {...row}
  row.version += 2
  await assert.rejects(transition(Model, stale, {status:"SENDING"}), /already/)
})
test("small audience receives a single selected variant", async () => {
  row.testGroup = []
  await assert.rejects(api.approveCampaign("u","t"), /required/)
  await api.approveCampaign("u","t",["B"])
  assert.deepEqual(calls, [["g","h"]])
  await flush()
})
test("overlapping relaunch segments only contact each recipient once", async () => {
  row.status = "OPTIMIZATION_PENDING_APPROVAL"
  row.segmentMap = { g:{segment:"one"}, h:{segment:"two"} }
  row.optimizationResult = { variants: ["one","general"].map(base_segment => ({base_segment,micro_segment:base_segment,campaign:{}})) }
  await api.approveAndRelaunchOptimized("u","t")
  assert.deepEqual(calls, [["g"],["h"]])
  assert.ok(row.reportDue instanceof Date)
  await api.analyzeCampaign("u", row.real_campaign_id, structuredClone(row))
  assert.equal(row.reportDue, null)
  assert.equal(row.status, "COMPLETED")
})
test("winner confirmation and retest compete for one claim", async () => {
  row.status = "WINNER_PENDING_CONFIRMATION"
  row.winner = row.variants[0]
  const results = await Promise.allSettled([api.confirmAndSendWinner("u","t"), api.optimizeAndRetestWinner("u","t")])
  assert.equal(results.filter(r => r.status === "fulfilled").length, 1)
  assert.match(results.find(r => r.status === "rejected").reason.message, /already/)
  await flush()
})
