import { campaignProvider } from "../services/campaignProvider.js"
import { summarizeReport } from "./metrics.js"
import axios from "axios"
import "dotenv/config"

export const getCampaignReport = async (campaignId) => {

  let response
  try {
    response = await campaignProvider(axios).report(campaignId)
  } catch (e) {
    const status = e?.response?.status
    const detail = e?.response?.data?.message || e.message
    throw new Error(`[getCampaignReport] API call failed (${status}): ${detail}`)
  }

  const { data, total_rows } = response

  if (!Array.isArray(data)) {
    throw new Error("[getCampaignReport] Unexpected response — data field is not an array")
  }

  const summary = summarizeReport(data, total_rows ?? data.length)
  return response.simulated ? { ...summary, simulated: true } : summary
}
