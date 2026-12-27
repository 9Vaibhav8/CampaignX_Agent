import test from "node:test"
import assert from "node:assert/strict"
import { reportSchedule, runReport } from "../services/reportWorker.js"
import { transition } from "../services/transition.js"

function fixture() {
  const row = { _id:"1", user_id:"u", temp_id:"t", real_campaign_id:"r",
    version:1, status:"WINNER_SENT", reportDue:new Date(0), reportAttempts:0 }
  function apply({$inc, $set, ...fields}) {
    Object.assign(row, fields, $set)
    for (const key in $inc) row[key] += $inc[key]
  }
  return { row,
    async findOneAndUpdate(query, update) {
      if (!row.reportDue || row.reportDue > query.reportDue.$lte || !query.status.$in.includes(row.status)) return null
      apply(update)
      return structuredClone(row)
    },
    async updateOne(query, update) {
      if (!Object.entries(query).every(([k,v]) => row[k] === v)) return {matchedCount:0}
      apply(update)
      return {matchedCount:1}
    }
  }
}
test("wait until one minute after latest scheduled IST send", () => {
  const result = reportSchedule({status:"AB_TEST_SENT", abTestResults:[
    {send_time:"28:12:26 10:00:00"}, {send_time:"28:12:26 09:00:00"}]}, 0)
  assert.equal(result.reportDue.toISOString(),"2026-12-28T04:31:00.000Z")
})
test("20 workers competing for one due job claim it once", async () => {
  const db = fixture()
  let calls = 0
  const handlers = {analyzeCampaign: async (_,id,doc) => {
    calls++
    await transition(db,doc,{status:"COMPLETED"})
  }}
  await Promise.all(Array.from({length:20},()=>runReport(db,handlers,()=>0)))
  assert.equal(calls,1)
  assert.equal(db.row.status,"COMPLETED")
  assert.equal(db.row.reportDue,null)
})
test("restart recovers an expired lease and rejects a stale write", async () => {
  const db = fixture()
  const stale = structuredClone(db.row)
  db.row.reportDue = new Date(300000)
  const handlers = {analyzeCampaign: async (_,id,doc) => transition(db,doc,{status:"COMPLETED"})}
  assert.equal(await runReport(db,handlers,()=>299999),false)
  assert.equal(await runReport(db,handlers,()=>300000),true)
  await assert.rejects(transition(db,stale,{status:"FAILED"}),/already/)
  assert.equal(db.row.status,"COMPLETED")
})
test("two failures then recovery use the same test campaign without dispatch", async () => {
  const db = fixture()
  db.row.status = "AB_TEST_SENT"
  let calls = 0
  const handlers = {collectAbTestMetrics:async (owner,id,doc)=>{
    assert.equal(id,"t")
    if (++calls < 3) throw Error("pending")
    await transition(db,doc,{status:"WINNER_PENDING_CONFIRMATION"})
  }}
  for (const now of [0,60000,180000]) await runReport(db,handlers,()=>now)
  assert.equal(calls,3)
  assert.equal(db.row.status,"WINNER_PENDING_CONFIRMATION")
  assert.equal(db.row.reportError,null)
})
test("six failures stop polling until manual intervention",async()=>{
  const db = fixture()
  const handlers = {analyzeCampaign:async()=>{throw Error("pending")}}
  for(const now of [0,1,3,7,15,31]) await runReport(db,handlers,()=>now*60000)
  assert.equal(db.row.reportAttempts,6)
  assert.equal(db.row.reportDue,null)
  assert.match(db.row.reportError,/exhausted/)
  assert.equal(await runReport(db,handlers,()=>9999999),false)
})
