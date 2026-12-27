import { protect } from "../middleware/authMiddleware.js"
import { campaignAccess } from "../middleware/campaignAccess.js"
import { Campaign } from "../models/Campaign.model.js"
import express from "express"
import {
  createCampaign,
  approveCampaignController,
  rejectCampaignController,
  collectAbTestMetricsController,
  confirmAndSendWinnerController,
  approveOptimizedController,
  approveRelaunchOptimizedController,  
  analyzeCampaignController,
  relaunchCampaignController,
  getCampaignStatusHandler,
  optimizeAndRetestWinnerController,
} from "../controllers/campaignController.js"

const router = express.Router()
router.use(protect)
const owned = campaignAccess(Campaign)

// ── Step 1–4: Create campaign (Brief → Segment → Generate × 3 → Save) ────────
router.post("/create",           createCampaign)


router.post("/approve", owned, approveCampaignController)
router.post("/reject", owned, rejectCampaignController)

router.post("/collect-metrics", owned, collectAbTestMetricsController)

router.post("/confirm-winner", owned, confirmAndSendWinnerController)

router.post("/approve-optimized", owned, approveOptimizedController)


router.post("/approve-relaunch", owned, approveRelaunchOptimizedController)


router.post("/analyze", owned, analyzeCampaignController)


router.post("/relaunch", owned, relaunchCampaignController)

router.get("/status/:campaign_id", owned, getCampaignStatusHandler)
router.post("/optimize-retest", owned, optimizeAndRetestWinnerController)

export default router