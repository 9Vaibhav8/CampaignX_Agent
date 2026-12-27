import { createServer } from "node:http"
import { once } from "node:events"
import assert from "node:assert/strict"
import { fields, statusHandler } from "../src/services/status.js"
import { campaignAccess } from "../src/middleware/campaignAccess.js"

// Reproduce the old exists + full read versus a single projected read.
// Pre-encode fixture results to isolate application-side JSON decoding.
const ids = Array.from({length:1000}, (_,i) => "customer-" + i)
const fixture = {
  user_id:"alice", temp_id:"t", customerIds:ids, testGroup:ids.slice(0,200), fullGroup:ids.slice(200),
  segmentMap:Object.fromEntries(ids.map(id => [id,{segment:"general",tags:["active"]}])),
  status:"OPTIMIZATION_PENDING_APPROVAL", real_campaign_id:"r", relaunchResults:[],
  abMetrics:[{id:"A",score:0.12}], abTestResults:[{id:"A",recipient_count:67}],
  metrics:{delivered:800,opened:160,clicked:24}, finalScore:0.081, optimizationHistory:[{}],
  winner:{id:"A",campaign:{subject:"Example"}}, optimizationResult:{mode:"test",variants:[{campaign:{body:"sample"}}]}
}
const full = JSON.stringify(fixture)
const projected = JSON.stringify(Object.fromEntries(Object.entries(fixture).filter(([k]) => fields.split(" ").includes(k))))
const reads = [0,0]
const handlers = [full,projected].map((payload,i) => {
  const model = {
    async exists() { reads[i]++; return true },
    findOne() {
      reads[i]++
      return { select(selection) {
        assert.equal(selection,fields)
        return {lean:async () => JSON.parse(payload)}
      } }
    }
  }
  const handle = statusHandler(model,3)
  const guard = campaignAccess(model)
  return (req,res) => i ? handle(req,res) : guard(req,res,() => handle(req,res))
})
const server = createServer((req,res) => {
  const i = Number(req.url === "/after")
  const response = {status(n){res.statusCode=n;return this},json(data){res.end(JSON.stringify(data))}}
  handlers[i]({user:{_id:"alice"},params:{campaign_id:"t"}},response).catch(() => res.writeHead(500).end())
})
server.listen(0,"127.0.0.1")
await once(server,"listening")
try {
  const samples = [[],[]]
  let expected
  for (let n=0;n<550;n++) {
    for (const i of n%2 ? [1,0] : [0,1]) {
      const start = performance.now()
      const response = await fetch("http://127.0.0.1:"+server.address().port+(i?"/after":"/before"))
      const body = await response.text()
      const ms = performance.now()-start
      assert.equal(response.status,200)
      expected ??= body
      assert.equal(body,expected)
      if(n>=50) samples[i].push(ms)
    }
  }
  samples.forEach((values,i) => {
    values.sort((a,b)=>a-b)
    console.log(i?"after":"before",{requests:values.length,readsPerRequest:reads[i]/550,
      fixtureBytes:Buffer.byteLength(i?projected:full),medianMs:(values[249]+values[250])/2,p95Ms:values[474]})
  })
} finally { server.close() }
