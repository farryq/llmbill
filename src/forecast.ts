import type { BillReport, UsageEvent } from './scanner.js';

export interface BurnRateForecast {
  activeDays: number;
  avgDailyUsd: number;
  projected30dUsd: number;
  topModel?: string;
  topProject?: string;
}

export function filterEventsSince(events: UsageEvent[], sinceDate?: string): UsageEvent[] {
  if (!sinceDate) return events;
  const norm = sinceDate.trim();
  return events.filter((e) => e.date >= norm);
}

export function computeBurnRateForecast(report: BillReport): BurnRateForecast {
  const activeDays = Math.max(1, report.byDay.length);
  const avgDailyUsd = Math.round((report.totalCostUsd / activeDays) * 10000) / 10000;
  const projected30dUsd = Math.round(avgDailyUsd * 30 * 100) / 100;
  const topModel = report.byModel[0]?.key;
  const topProject = report.byProject[0]?.key;
  return {
    activeDays,
    avgDailyUsd,
    projected30dUsd,
    topModel,
    topProject,
  };
}
