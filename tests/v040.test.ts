import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { computeBurnRateForecast, loadConfig } from '../src/forecast.js';
import type { BillReport } from '../src/scanner.js';

describe('llmbill v0.4.0 spike detector & config', () => {
  it('flags daily spend spikes >= 2x average and loads .llmbillrc.json', () => {
    const fakeReport: BillReport = {
      days: 4,
      eventCount: 4,
      sessionCount: 4,
      totalInputTokens: 1000,
      totalOutputTokens: 1000,
      totalCacheReadTokens: 0,
      totalCacheWriteTokens: 0,
      totalTokens: 2000,
      cacheHitRatePct: 0,
      totalCostUsd: 13,
      budgetExceeded: false,
      byDay: [
        { key: '2026-12-01', events: 1, inputTokens: 100, outputTokens: 100, cacheReadTokens: 0, totalTokens: 200, costUsd: 1 },
        { key: '2026-12-02', events: 1, inputTokens: 100, outputTokens: 100, cacheReadTokens: 0, totalTokens: 200, costUsd: 1 },
        { key: '2026-12-03', events: 1, inputTokens: 100, outputTokens: 100, cacheReadTokens: 0, totalTokens: 200, costUsd: 1 },
        { key: '2026-12-04', events: 1, inputTokens: 700, outputTokens: 700, cacheReadTokens: 0, totalTokens: 1400, costUsd: 10 },
      ],
      byModel: [],
      byProject: [],
      topSessions: [],
    };
    const fc = computeBurnRateForecast(fakeReport, 2.0);
    expect(fc.spikes).toHaveLength(1);
    expect(fc.spikes[0].date).toBe('2026-12-04');

    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'llmbill-v4-'));
    fs.writeFileSync(path.join(tmp, '.llmbillrc.json'), JSON.stringify({ budgetUsd: 50 }), 'utf8');
    expect(loadConfig(tmp).budgetUsd).toBe(50);
    fs.rmSync(tmp, { recursive: true, force: true });
  });
});
