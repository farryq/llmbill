import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { renderCsvReport, renderHtmlReport, renderMarkdownReport } from '../src/reporter.js';
import { buildBillReport, buildDemoEvents, discoverAndScanLogs } from '../src/scanner.js';

const tempDirs: string[] = [];

function makeTempDir(): string {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'llmbill-test-'));
  tempDirs.push(dir);
  return dir;
}

afterEach(() => {
  while (tempDirs.length > 0) {
    const dir = tempDirs.pop();
    if (dir) fs.rmSync(dir, { recursive: true, force: true });
  }
});

describe('llmbill', () => {
  it('scans Claude Code and Codex JSONL session logs and calculates cost and cache hit rate', () => {
    const home = makeTempDir();
    const claudeDir = path.join(home, '.claude', 'projects', 'demo-app');
    fs.mkdirSync(claudeDir, { recursive: true });
    const today = new Date().toISOString().slice(0, 10);
    fs.writeFileSync(
      path.join(claudeDir, 'session-1.jsonl'),
      [
        JSON.stringify({
          timestamp: `${today}T10:00:00Z`,
          message: {
            model: 'claude-sonnet-4-5',
            usage: {
              input_tokens: 100_000,
              output_tokens: 10_000,
              cache_read_input_tokens: 900_000,
            },
          },
        }),
      ].join('\n'),
      'utf8'
    );

    const events = discoverAndScanLogs({ homeDir: home });
    expect(events).toHaveLength(1);

    const report = buildBillReport(events, { days: 7, budgetUsd: 0.5 });
    expect(report.totalTokens).toBe(1_010_000);
    expect(report.cacheHitRatePct).toBe(90.0);
    expect(report.totalCostUsd).toBeGreaterThan(0.5);
    expect(report.budgetExceeded).toBe(true);
    expect(renderMarkdownReport(report)).toContain('llmbill — AI Agent Cost Summary');
    expect(renderHtmlReport(report)).toContain('<!doctype html>');
  });

  it('builds demo report cleanly', () => {
    const report = buildBillReport(buildDemoEvents(), { days: 7 });
    expect(report.sessionCount).toBe(3);
    expect(report.totalCostUsd).toBeGreaterThan(0);
    expect(renderCsvReport(report)).toContain('date,turns,input_tokens,output_tokens,cache_read_tokens,total_tokens,cost_usd');
  });
});
