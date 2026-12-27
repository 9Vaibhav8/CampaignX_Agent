import test from "node:test"
import assert from "node:assert/strict"
import { readFileSync } from "node:fs"
import { campaignAccess } from "../middleware/campaignAccess.js"

test("all 11 campaign routes require authentication and 9 mutation routes check ownership before handlers", () => {
  const source = readFileSync(new URL("../routes/campaignRoutes.js", import.meta.url), "utf8")
  const parts = source.split("router.use(protect)")
  assert.equal(parts.length, 2)
  assert.doesNotMatch(parts[0], /router\.(get|post)/)
  const routes = parts[1].split("\n").filter(line => /^router\.(post|get)/.test(line))
  assert.equal(routes.length, 11)
  assert.equal(routes.filter(line => !line.includes('"/create"') && line.includes(", owned,")).length, 9)
})

for (const [name, owner, id, expected] of [
  ["owner via temporary ID", "alice", "temp", 200],
  ["owner via provider ID", "alice", "real", 200],
  ["other account via temporary ID", "bob", "temp", 404],
  ["other account via provider ID", "bob", "real", 404],
  ["legacy campaign", undefined, "temp", 404],
  ["invalid ID", "alice", {}, 400],
]) test(name, async () => {
  const record = { user_id: owner, temp_id: "temp", real_campaign_id: "real" }
  const guard = campaignAccess({ exists: async query => {
    assert.equal(query.user_id, "alice")
    return query.user_id === record.user_id && query.$or.some(filter =>
      Object.entries(filter).every(([key, value]) => record[key] === value))
  } })
  let result
  const response = { status(code) { result = code; return this }, json() {} }
  await guard({ user: { _id: "alice" }, params: {}, body: { campaign_id: id, user_id: owner } },
    response, () => { result = 200 })
  assert.equal(result, expected)
})

import { statusHandler } from "../services/status.js"

for (const owner of ["alice", "bob", undefined]) {
  test("status lookup scopes a single query to the owner " + owner, async () => {
    let reads = 0, code = 200, body
    const model = { findOne(filter) {
      reads++
      assert.deepEqual(filter, { user_id: "alice", temp_id: "t" })
      return { select() { return this }, lean() {
        return owner === filter.user_id ? {status:"COMPLETED"} : null
      } }
    } }
    await statusHandler(model, 3)({user:{_id:"alice"}, params:{campaign_id:"t"}}, {
      status(value) { code = value; return this }, json(value) { body = value }
    })
    assert.equal(reads, 1)
    assert.equal(code, owner === "alice" ? 200 : 404)
    if (code === 200) assert.equal(body.status, "COMPLETED")
  })
}
