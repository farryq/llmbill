import fs from 'node:fs';
import path from 'node:path';
import type { BillReport, UsageEvent } from './scanner.js';
import { computeUsageCostUsd } from './pricing.js';

export interface ModelSwitchSimulation {
  targetModel: string;
  actualCostUsd: number;
  simulatedCostUsd: number;
  savingsUsd: number;
  savingsPct: number;
}

export function simulateModelSwitch(events: UsageEvent[], targetModel: string): ModelSwitchSimulation {
  let actualCostUsd = 0;
  let simulatedCostUsd = 0;
  for (const e of events) {
    actualCostUsd += e.costUsd;
    simulatedCostUsd += computeUsageCostUsd(targetModel, {
      inputTokens: e.inputTokens,
      outputTokens: e.outputTokens,
      cacheReadTokens: e.cacheReadTokens,
      cacheWriteTokens: e.cacheWriteTokens,
    });
  }
  const savingsUsd = actualCostUsd - simulatedCostUsd;
  const savingsPct = actualCostUsd > 0 ? Number(((savingsUsd / actualCostUsd) * 100).toFixed(1)) : 0;
  return {
    targetModel,
    actualCostUsd: Number(actualCostUsd.toFixed(4)),
    simulatedCostUsd: Number(simulatedCostUsd.toFixed(4)),
    savingsUsd: Number(savingsUsd.toFixed(4)),
    savingsPct,
  };
}

export interface LlmbillConfig {
  days?: number;
  budgetUsd?: number;
  spikeMultiplier?: number;
}

export interface SpendSpike {
  date: string;
  costUsd: number;
  ratioToAvg: number;
}

export interface BurnRateForecast {
  activeDays: number;
  avgDailyUsd: number;
  projected30dUsd: number;
  topModel?: string;
  topProject?: string;
  spikes: SpendSpike[];
}

export function loadConfig(baseDir: string, explicitPath?: string): LlmbillConfig {
  const candidate = explicitPath
    ? path.resolve(explicitPath)
    : path.join(path.resolve(baseDir), '.llmbillrc.json');
  if (!fs.existsSync(candidate) || !fs.statSync(candidate).isFile()) return {};
  return JSON.parse(fs.readFileSync(candidate, 'utf8')) as LlmbillConfig;
}

export function filterEventsSince(events: UsageEvent[], sinceDate?: string): UsageEvent[] {
  if (!sinceDate) return events;
  const norm = sinceDate.trim();
  return events.filter((e) => e.date >= norm);
}

export function computeBurnRateForecast(
  report: BillReport,
  spikeMultiplier = 2.0
): BurnRateForecast {
  const activeDays = Math.max(1, report.byDay.length);
  const avgDailyUsd = Math.round((report.totalCostUsd / activeDays) * 10000) / 10000;
  const projected30dUsd = Math.round(avgDailyUsd * 30 * 100) / 100;
  const topModel = report.byModel[0]?.key;
  const topProject = report.byProject[0]?.key;
  const spikes: SpendSpike[] =
    avgDailyUsd > 0
      ? report.byDay
          .filter((d) => d.costUsd >= avgDailyUsd * spikeMultiplier)
          .map((d) => ({
            date: d.key,
            costUsd: d.costUsd,
            ratioToAvg: Math.round((d.costUsd / avgDailyUsd) * 100) / 100,
          }))
      : [];

  return {
    activeDays,
    avgDailyUsd,
    projected30dUsd,
    topModel,
    topProject,
    spikes,
  };
}
