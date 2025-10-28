const GLOBAL_CAP = Number(process.env.DAILY_CAP ?? "50");

export function globalCap(): number {
  return Number.isFinite(GLOBAL_CAP) && GLOBAL_CAP > 0 ? GLOBAL_CAP : 50;
}

/** Basic deliverability guard: block if bounce > 2% over last N. */
export function shouldBlockForBounce(bounceCount: number, sentCount: number, thresholdPct = 0.02) {
  if (sentCount < 50) return false; // need some volume before gating
  const rate = bounceCount / Math.max(sentCount, 1);
  return rate > thresholdPct;
}
