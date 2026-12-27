import test from "node:test"
import assert from "node:assert/strict"
import { aggregateMetrics, summarizeReport } from "../services/metrics.js"

const hit = { ED: "Y", EO: "Y", EC: "Y" }
const missed = { ED: "N", EO: "Y", EC: "Y" }
test("empty report", () => assert.equal(summarizeReport([]).click_rate, 0))
test("zero deliveries remain zero", () => assert.equal(summarizeReport([missed]).delivered, 0))
test("exclude undelivered engagement", () => {
  const m = summarizeReport([hit, missed, { ED: "Y", EO: "Y" }])
  assert.deepEqual([m.sent,m.delivered,m.open_rate,m.click_rate], [3,2,1,0.5])
})
test("reject incomplete reports", () => assert.throws(() => summarizeReport([hit], 2), /Incomplete/))
test("pool unequal segments by delivery count", () => {
  const small = summarizeReport(Array(10).fill(hit))
  const large = summarizeReport(Array(90).fill({ ED: "Y" }))
  const m = aggregateMetrics([small, large])
  assert.deepEqual([m.delivered,m.open_rate,m.click_rate], [100,0.1,0.1])
})
