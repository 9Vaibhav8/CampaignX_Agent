import { reportSchedule } from "./reportWorker.js"
export async function transition(Model, doc, changes) {
  const result = await Model.updateOne(
    { _id: doc._id, user_id: doc.user_id, status: doc.status, version: doc.version },
    { ...changes, ...reportSchedule(changes), $inc: { version: 1 } },
    { writeConcern: { w: "majority" } }
  )
  if (result.matchedCount !== 1) {
    throw new Error("Campaign already changed. Refresh before continuing.")
  }
}

export async function dispatch(Model, doc, send) {
  await transition(Model, doc, { status: "SENDING" })
  const claim = { _id: doc._id, user_id: doc.user_id, version: doc.version + 1, status: "SENDING" }
  try {
    return await send(claim)
  } catch (error) {
    // A provider may have accepted some or all requests. Never retry blindly.
    await transition(Model, claim, {
      status: "FAILED", failureReason: "Delivery uncertain. Reconcile provider records before retrying."
    }).catch(err => console.error("Could not record dispatch failure", err.message))
    throw error
  }
}
