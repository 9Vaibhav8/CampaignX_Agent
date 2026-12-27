const states = ["AB_TEST_SENT", "WINNER_SENT", "RELAUNCHED"]
const minute = 60_000
const lease = 5 * minute
const limit = 6
const majority = { writeConcern: { w: "majority" } }

function scheduledAt(value) {
  const parts = /^(\d\d):(\d\d):(\d\d) (\d\d):(\d\d):(\d\d)$/.exec(value)
  if (!parts) return 0
  const [, day, month, year, h, m, s] = parts.map(Number)
  return Date.UTC(2000 + year, month - 1, day, h, m - 330, s)
}

// Persist the schedule in the same write as the send result.
export function reportSchedule(change, now = Date.now()) {
  if (!states.includes(change.status)) return { reportDue: null, reportError: null }
  const sends = change.abTestResults ?? change.relaunchResults ?? [change]
  const last = Math.max(now, ...sends.map(row => scheduledAt(row.send_time)))
  return { reportDue: new Date(last + minute), reportAttempts: 0, reportError: null }
}

export async function runReport(Model, handlers, clock = Date.now) {
  const now = clock()
  // The due time doubles as a lease. A new version fences out stale workers.
  const doc = await Model.findOneAndUpdate(
    { status: { $in: states }, reportDue: { $lte: new Date(now) }, user_id: { $ne: null } },
    { $set: { reportDue: new Date(now + lease) }, $inc: { version: 1, reportAttempts: 1 } },
    { sort: { reportDue: 1 }, new: true, ...majority }
  )
  if (!doc) return false
  let timer
  try {
    if (doc.reportAttempts > limit) throw Error("Expired final lease")
    const work = doc.status === "AB_TEST_SENT"
      ? handlers.collectAbTestMetrics(doc.user_id, doc.temp_id, doc)
      : handlers.analyzeCampaign(doc.user_id, doc.real_campaign_id, doc)
    await Promise.race([work, new Promise((_, reject) => {
      timer = setTimeout(() => reject(Error("Report timeout")), lease - minute)
    })])
  } catch {
    const exhausted = doc.reportAttempts >= limit
    const due = exhausted ? null : new Date(clock() + minute * 2 ** (doc.reportAttempts - 1))
    await Model.updateOne(
      { _id: doc._id, user_id: doc.user_id, version: doc.version, status: doc.status },
      { $set: { reportDue: due, reportError: exhausted ? "Automatic report attempts exhausted. Request metrics manually." : "Report pending retry." }, $inc: { version: 1 } },
      majority
    )
    console.warn("Report attempt failed", doc.temp_id, doc.reportAttempts)
  } finally { clearTimeout(timer) }
  return true
}

export function startReports(Model, handlers) {
  async function tick() {
    let active = false
    try { active = await runReport(Model, handlers) }
    catch (error) { console.error("Report worker error", error.name) }
    setTimeout(tick, active ? 100 : 10000).unref()
  }
  void tick()
}
