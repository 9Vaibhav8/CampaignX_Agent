export const campaignAccess = Campaign => async (req, res, next) => {
  const id = req.params.campaign_id ?? req.body?.campaign_id
  if (typeof id !== "string" || !id.trim()) {
    return res.status(400).json({ message: "campaign_id is required" })
  }
  const record = await Campaign.exists({
    user_id: req.user._id,
    $or: [{ temp_id: id }, { real_campaign_id: id }]
  })
  if (!record) return res.status(404).json({ message: "Campaign not found" })
  next()
}
