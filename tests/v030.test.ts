import { describe, expect, it } from 'vitest';
import { computeBurnRateForecast, filterEventsSince } from '../src/forecast.js';
import { buildBillReport, buildDemoEvents } from '../src/scanner.js';

describe('llmbill v0.3.0 burn-rate forecast & --since', () => {
  it('computes 30-day projected burn rate and filters events by --since', () => {
    const events = buildDemoEvents();
    const rep = buildBillReport(events, { days: 0 });
    const fc = computeBurnRateForecast(rep);
    expect(fc.avgDailyUsd).toBeGreaterThan(0);
    expect(fc.projected30dUsd).toBeCloseTo(fc.avgDailyUsd * 30, 1);

    const future = filterEventsSince(events, '2099-01-01');
    expect(future).toHaveLength(0);
  });
});
