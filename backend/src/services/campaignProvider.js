import { randomUUID } from "node:crypto"

const size = 1000
function cohort() {
  return Array.from({ length: size }, (_, i) => ({
    customer_id: "demo-" + (i + 1), Full_name: "Sample " + (i + 1),
    Age: 20 + i % 55, Monthly_Income: 18000 + (i * 7919) % 200000,
    Kids_in_Household: i % 3, Family_Size: 1 + i % 5,
    Occupation: ["Salaried", "Student", "Business", "Retired"][i % 4],
    App_Installed: i % 3 ? "Y" : "N", Social_Media_Active: i % 5 ? "Y" : "N",
    Gender: i % 2 ? "Female" : "Male", Marital_Status: i % 3 ? "Married" : "Single"
  }))
}

// The ID stores the sample size and seed so report retries survive restarts.
const demo = {
  mode: "demo",
  async customers() { return cohort() },
  async send({ list_customer_ids: ids }) {
    const allowed = new Set(cohort().map(c => c.customer_id))
    if (!ids.length || ids.length > size || !ids.every(id => allowed.has(id)))
      throw new Error("Demo delivery requires synthetic recipients")
    return { campaign_id: "demo-" + ids.length + "-" + randomUUID(), simulated: true }
  },
  async report(id) {
    const match = /^demo-([1-9]\d{0,3})-([a-f0-9]{8})-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/.exec(id)
    if (!match || Number(match[1]) > size) throw new Error("Expected a demo report ID")
    let seed = parseInt(match[2], 16)
    const sample = () => {
      seed = (Math.imul(1664525, seed) + 1013904223) >>> 0
      return seed / 4294967296
    }
    const data = Array.from({ length: Number(match[1]) }, () => {
      const delivered = sample() < 0.96
      const opened = delivered && sample() < 0.3
      return { ED: delivered ? "Y" : "N", EO: opened ? "Y" : "N",
        EC: opened && sample() < 0.2 ? "Y" : "N" }
    })
    return { data, total_rows: data.length, simulated: true }
  }
}

export function campaignProvider(http, env = process.env) {
  const mode = (env.CAMPAIGN_MODE ?? "live").trim().toLowerCase()
  if (mode === "demo") return demo
  if (mode !== "live") throw new Error("CAMPAIGN_MODE must be demo or live")
  const url = env.CAMPAIGNX_BASE_URL?.trim().replace(/\/+$/, "")
  const key = env.CAMPAIGNX_API_KEY?.trim()
  if (!url || !key) throw new Error("Live mode requires CAMPAIGNX_BASE_URL and CAMPAIGNX_API_KEY")
  const headers = { "X-API-Key": key }
  function guard(id) {
    if (String(id).trim().startsWith("demo-")) throw new Error("Demo IDs cannot be used in live mode")
  }
  return {
    mode,
    async customers() {
      const res = await http.get(url + "/api/v1/get_customer_cohort", { headers, timeout: 10000 })
      return res.data.data
    },
    async send(payload) {
      payload.list_customer_ids.forEach(guard)
      const res = await http.post(url + "/api/v1/send_campaign", payload, {
        headers: { ...headers, "Content-Type": "application/json" }, timeout: 15000
      })
      return res.data
    },
    async report(id) {
      guard(id)
      const res = await http.get(url + "/api/v1/get_report", {
        headers, params: { campaign_id: id }, timeout: 15000
      })
      return res.data
    }
  }
}
