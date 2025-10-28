export type KPI = {
  sends: number;
  delivered: number;
  opens: number;
  clicks: number;
  replies: number;
  meetings: number;
  bookedRate: number;
};

// Placeholder helpers; wire up SQL views as you mature analytics.
export function computeBookedRate(meetings: number, sends: number) {
  if (!sends) return 0;
  return Math.round((meetings / sends) * 1000) / 10;
}
