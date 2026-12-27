export const fields = "status real_campaign_id relaunchResults abMetrics abTestResults metrics finalScore optimizationHistory winner optimizationResult reportError reportDue reportAttempts -_id"

export const statusHandler = (Campaign, MAX_OPTIMIZATION_ATTEMPTS) => async (req, res) => {
  try {
    const doc = await Campaign.findOne({ user_id: req.user._id, temp_id: req.params.campaign_id }).select(fields).lean()
    if (!doc) return res.status(404).json({ message: "Campaign not found" })

    const attemptsSoFar = doc.optimizationHistory?.length ?? 0
    const optResult = doc.optimizationResult ?? null


    const attempts_remaining = Math.max(0, MAX_OPTIMIZATION_ATTEMPTS - attemptsSoFar)

    const needsOptApproval = doc.status === "OPTIMIZATION_PENDING_APPROVAL"
    const needsWinnerConfirm = doc.status === "WINNER_PENDING_CONFIRMATION"


    const optimization_preview = (needsOptApproval && optResult?.variants?.length)
      ? optResult.variants.map(v => ({
        micro_segment: v.micro_segment,
        base_segment: v.base_segment,
        diagnosis: v.diagnosis ?? null,
        subject: v.campaign?.subject,
        body: v.campaign?.body,
        cta: v.campaign?.cta,
        send_time: v.send_time,
        style: v.campaign?.style_applied,
        tone: v.campaign?.tone_applied,
      }))
      : null


    const winner = doc.winner
      ? {
        id: doc.winner.id,
        score: doc.winner.score ?? null,
        metrics: doc.winner.metrics ?? null,
        campaign: doc.winner.campaign ?? null,
      }
      : null

    res.json({
      status: doc.status,
      report_error: doc.reportError ?? null,
      report_attempts: doc.reportAttempts ?? 0,
      report_due: doc.reportDue ?? null,
      real_campaign_id: doc.real_campaign_id ?? null,
      relaunch_results: doc.relaunchResults ?? null,

      ab_metrics: doc.abMetrics ?? null,
      ab_test_results: doc.abTestResults ?? null,
      metrics: doc.metrics ?? null,
      score: doc.finalScore ?? null,
      max_reached: doc.status === "COMPLETED" && (doc.optimizationHistory?.length ?? 0) >= MAX_OPTIMIZATION_ATTEMPTS,

      winner,
      attempts_remaining,


      approval_required: needsOptApproval || needsWinnerConfirm,

      overall_diagnosis: needsOptApproval ? (optResult?.overall_diagnosis ?? null) : null,
      micro_segments_found: needsOptApproval ? (optResult?.micro_segments?.length ?? 0) : 0,
      variants_generated: needsOptApproval ? (optResult?.variants?.length ?? 0) : 0,
      optimization_mode: needsOptApproval ? (optResult?.mode ?? null) : null,
      optimization_preview,
    })
  } catch (error) {
    console.error("[getCampaignStatus]", error.message)
    res.status(500).json({ message: error.message })
  }
}

