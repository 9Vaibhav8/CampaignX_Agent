import { summarizeReport } from "./metrics.js"
import axios from "axios"
import "dotenv/config"

export const getCampaignReport = async (campaignId) => {

  let response
  try {
    response = await axios.get(
      `${process.env.CAMPAIGNX_BASE_URL}/api/v1/get_report`,
      {
        params:  { campaign_id: campaignId },
        headers: { "X-API-Key": process.env.CAMPAIGNX_API_KEY },
        timeout: 15_000,
      }
    )
  } catch (e) {
    const status = e?.response?.status
    const detail = e?.response?.data?.message || e.message
    throw new Error(`[getCampaignReport] API call failed (${status}): ${detail}`)
  }

  const { data, total_rows } = response.data

  if (!Array.isArray(data)) {
    throw new Error("[getCampaignReport] Unexpected response — data field is not an array")
  }

  return summarizeReport(data, total_rows ?? data.length)
}
