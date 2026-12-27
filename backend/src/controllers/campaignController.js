import { statusHandler } from "../services/status.js"
import { transition } from "../services/transition.js"
import {
  runCampaignPipeline,
  approveCampaign,
  collectAbTestMetrics,
  confirmAndSendWinner,
  approveOptimizedCampaign,
  approveAndRelaunchOptimized,
  analyzeCampaign,
  relaunchOptimizedCampaign,
  MAX_OPTIMIZATION_ATTEMPTS,
  optimizeAndRetestWinner,
} from "../orchestrator/campaignOrchestrator.js"

import { Campaign } from "../models/Campaign.model.js"

const getStatus = (message = "") => {
  if (message.includes("not found")) return 404
  if (message.includes("already")) return 409
  if (message.includes("required") || message.includes("missing")) return 400
  return 500
}

export const createCampaign = async (req, res) => {
  try {
    const { brief } = req.body
    if (!brief) return res.status(400).json({ message: "brief is required" })
    const result = await runCampaignPipeline(req.user._id, brief)
    res.json(result)
  } catch (error) {
    console.error("[createCampaign]", error.message)
    res.status(getStatus(error.message)).json({ message: error.message })
  }
}

export const approveCampaignController = async (req, res) => {
  try {
    const { campaign_id, accepted_variant_ids, acceptedVariantIds } = req.body
    if (!campaign_id) return res.status(400).json({ message: "campaign_id is required" })

    const variantIds = accepted_variant_ids ?? acceptedVariantIds ?? ["A", "B", "C"]
    const result = await approveCampaign(req.user._id, campaign_id, variantIds)
    res.json(result)
  } catch (error) {
    console.error("[approveCampaign]", error.message)
    res.status(getStatus(error.message)).json({ message: error.message })
  }
}

export const rejectCampaignController = async (req, res) => {
  try {
    const { campaign_id, reason } = req.body
    if (!campaign_id) return res.status(400).json({ message: "campaign_id is required" })
    const doc = await Campaign.findOne({ user_id: req.user._id, temp_id: campaign_id })
    if (!doc) return res.status(404).json({ message: "Campaign not found" })
    if (doc.status !== "PENDING_APPROVAL")
      return res.status(409).json({ message: `Campaign already ${doc.status}` })
    await transition(Campaign, doc,
      { status: "REJECTED", reject_reason: reason ?? "Rejected by user" }
    )
    res.json({
      message: "Campaign rejected",
      campaign_id,
      status: "REJECTED",
      reason: reason ?? "Rejected by user",
    })
  } catch (error) {
    console.error("[rejectCampaign]", error.message)
    res.status(getStatus(error.message)).json({ message: error.message })
  }
}

export const collectAbTestMetricsController = async (req, res) => {
  try {
    const { campaign_id } = req.body
    if (!campaign_id) return res.status(400).json({ message: "campaign_id is required" })
    const result = await collectAbTestMetrics(req.user._id, campaign_id)
    res.json(result)
  } catch (error) {
    console.error("[collectAbTestMetrics]", error.message)
    res.status(getStatus(error.message)).json({ message: error.message })
  }
}

export const confirmAndSendWinnerController = async (req, res) => {
  try {
    const { campaign_id } = req.body
    if (!campaign_id) return res.status(400).json({ message: "campaign_id is required" })
    const result = await confirmAndSendWinner(req.user._id, campaign_id)
    res.json(result)
  } catch (error) {
    console.error("[confirmAndSendWinner]", error.message)
    res.status(getStatus(error.message)).json({ message: error.message })
  }
}


export const approveOptimizedController = async (req, res) => {
  try {
    const { campaign_id, approved_micro_segments } = req.body
    if (!campaign_id) return res.status(400).json({ message: "campaign_id is required" })
    const result = await approveOptimizedCampaign(req.user._id, campaign_id, approved_micro_segments ?? "all")
    res.json(result)
  } catch (error) {
    console.error("[approveOptimized]", error.message)
    res.status(getStatus(error.message)).json({ message: error.message })
  }
}


export const approveRelaunchOptimizedController = async (req, res) => {
  try {
    const { campaign_id, approved_micro_segments } = req.body
    if (!campaign_id) return res.status(400).json({ message: "campaign_id is required" })
    let doc = await Campaign.findOne({ user_id: req.user._id, temp_id: campaign_id })
    if (!doc) doc = await Campaign.findOne({ user_id: req.user._id, real_campaign_id: campaign_id })
    if (!doc) return res.status(404).json({ message: "Campaign not found" })
    const result = await approveAndRelaunchOptimized(req.user._id, doc.temp_id, approved_micro_segments ?? "all")
    res.json(result)
  } catch (error) {
    console.error("[approveRelaunchOptimized]", error.message)
    res.status(getStatus(error.message)).json({ message: error.message })
  }
}

export const analyzeCampaignController = async (req, res) => {
  try {
    const { campaign_id } = req.body
    if (!campaign_id) return res.status(400).json({ message: "campaign_id is required" })

    await new Promise(r => setTimeout(r, 500))
    const result = await analyzeCampaign(req.user._id, campaign_id)
    res.json(result)
  } catch (error) {
    console.error("[analyzeCampaign]", error.message)
    res.status(getStatus(error.message)).json({ message: error.message })
  }
}

export const relaunchCampaignController = async (req, res) => {
  try {
    const { campaign_id } = req.body
    if (!campaign_id) return res.status(400).json({ message: "campaign_id is required" })

    const doc = await Campaign.findOne({ user_id: req.user._id, real_campaign_id: campaign_id })
    if (doc?.status === "RELAUNCHED")
      return res.status(409).json({ message: "Campaign already relaunched" })
    const result = await relaunchOptimizedCampaign(req.user._id, campaign_id)
    res.json(result)
  } catch (error) {
    console.error("[relaunchCampaign]", error.message)
    res.status(getStatus(error.message)).json({ message: error.message })
  }
}

export const getCampaignStatusHandler = statusHandler(Campaign, MAX_OPTIMIZATION_ATTEMPTS)

export const optimizeAndRetestWinnerController = async (req, res) => {
  try {
    const { campaign_id } = req.body
    if (!campaign_id) return res.status(400).json({ message: "campaign_id is required" })
    // Guard against double-submit
    const doc = await Campaign.findOne({ user_id: req.user._id, temp_id: campaign_id })
    if (doc?.status === "AB_TEST_SENT")
      return res.status(409).json({ message: "Retest already in progress" })
    const result = await optimizeAndRetestWinner(req.user._id, campaign_id)
    res.json(result)
  } catch (error) {
    console.error("[optimizeAndRetestWinner]", error.message)
    res.status(getStatus(error.message)).json({ message: error.message })
  }
}