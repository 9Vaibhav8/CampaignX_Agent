export function aggregateMetrics(reports) {
  const totals = { sent: 0, delivered: 0, opened: 0, clicked: 0 }
  for (const report of reports) {
    for (const key of Object.keys(totals)) totals[key] += report[key]
  }
  const { delivered, opened, clicked } = totals
  const open_rate = delivered ? opened / delivered : 0
  const click_rate = delivered ? clicked / delivered : 0
  return { ...totals, open_rate, click_rate,
    high_open_zero_click: open_rate >= 0.2 && click_rate === 0,
    below_threshold: open_rate < 0.2 || click_rate < 0.05 }
}

export function summarizeReport(rows, total = rows.length) {
  if (Number(total) !== rows.length) throw new Error("Incomplete campaign report")
  const delivered = rows.filter(row => row.ED === "Y")
  return aggregateMetrics([{
    sent: rows.length,
    delivered: delivered.length,
    opened: delivered.filter(row => row.EO === "Y").length,
    clicked: delivered.filter(row => row.EC === "Y").length,
  }])
}
