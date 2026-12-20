#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
import chalk from 'chalk';
import { Command } from 'commander';
import { computeBurnRateForecast, filterEventsSince, loadConfig, simulateModelSwitch } from './forecast.js';
import {
  renderCsvReport,
  renderHtmlReport,
  renderMarkdownReport,
  renderTerminalReport,
} from './reporter.js';
import { buildBillReport, buildDemoEvents, discoverAndScanLogs } from './scanner.js';

const program = new Command();

program
  .name('llmbill')
  .description(
    '1-second local AI coding agent cost & token ledger — scan Claude Code & Codex JSONL logs for daily spend, anomaly spikes, burn-rate forecast & cache hit rates.'
  )
  .version('0.6.2')
  .option('-d, --days <n>', 'Number of days to include (0 = all time)')
  .option('--since <YYYY-MM-DD>', 'Only include events on or after this ISO date')
  .option('--what-if <model>', 'Simulate total spend & savings if all sessions ran on another model (e.g. deepseek-r1, gpt-4o-mini)')
  .option('--config <path>', 'Path to .llmbillrc.json config file')
  .option('-p, --path <dirOrFile>', 'Custom JSONL file or log directory to scan')
  .option('-f, --format <type>', 'Output format: table | json | markdown | html | csv', 'table')
  .option('-o, --out <path>', 'Write report to file')
  .option('--export-csv <path>', 'Export daily token & USD ledger to CSV (compatible with tabpeek & figforge)')
  .option('-b, --budget <usd>', 'Exit with code 1 if spend exceeds this USD threshold')
  .option('--demo', 'Run with realistic demo agent sessions (no local logs needed)', false)
  .action((opts) => {
    try {
      const cfg = opts.demo ? {} : loadConfig(process.cwd(), opts.config ? String(opts.config) : undefined);
      const days =
        opts.days !== undefined ? Number.parseInt(String(opts.days), 10) : cfg.days ?? 7;
      const budgetUsd =
        opts.budget !== undefined ? Number.parseFloat(String(opts.budget)) : cfg.budgetUsd;
      const rawEvents = opts.demo ? buildDemoEvents() : discoverAndScanLogs({ customPath: opts.path });
      const events = filterEventsSince(rawEvents, opts.since ? String(opts.since) : undefined);
      const report = buildBillReport(events, {
        days: opts.since ? 0 : Number.isFinite(days) ? days : 7,
        budgetUsd: budgetUsd !== undefined && Number.isFinite(budgetUsd) ? budgetUsd : undefined,
      });
      const forecast = computeBurnRateForecast(report, cfg.spikeMultiplier ?? 2.0);
      const whatIf = opts.whatIf ? simulateModelSwitch(events, String(opts.whatIf)) : undefined;

      if (opts.exportCsv) {
        const csvDest = path.resolve(String(opts.exportCsv));
        fs.mkdirSync(path.dirname(csvDest), { recursive: true });
        fs.writeFileSync(csvDest, renderCsvReport(report), 'utf8');
        console.log(chalk.green(`✓ Daily CSV ledger exported to ${csvDest}`));
      }

      const fmt = String(opts.format).toLowerCase();
      let output: string;
      if (fmt === 'json') output = JSON.stringify({ ...report, forecast, ...(whatIf ? { whatIf } : {}) }, null, 2);
      else if (fmt === 'markdown') {
        const forecastNote = `\n\n> **Burn Rate:** $${forecast.avgDailyUsd.toFixed(2)}/active-day → Projected 30d: **$${forecast.projected30dUsd.toFixed(2)}**${
          forecast.spikes.length > 0
            ? ` · Spikes: ${forecast.spikes.map((s) => `\`${s.date}\` ($${s.costUsd.toFixed(2)}, ${s.ratioToAvg}x)`).join(', ')}`
            : ''
        }`;
        const whatIfMd = whatIf
          ? `\n> **What-If (\`${whatIf.targetModel}\`):** $${whatIf.simulatedCostUsd.toFixed(2)} vs $${whatIf.actualCostUsd.toFixed(2)} actual (${whatIf.savingsUsd >= 0 ? 'saves' : 'adds'} **$${Math.abs(whatIf.savingsUsd).toFixed(2)}** / ${Math.abs(whatIf.savingsPct)}%)`
          : '';
        output = renderMarkdownReport(report) + forecastNote + whatIfMd;
      }
      else if (fmt === 'html') output = renderHtmlReport(report);
      else if (fmt === 'csv') output = renderCsvReport(report);
      else {
        const spikeNote =
          forecast.spikes.length > 0
            ? ` · Spikes: ${forecast.spikes.map((s) => `${s.date} ($${s.costUsd.toFixed(2)}, ${s.ratioToAvg}x)`).join(', ')}`
            : '';
        const whatIfNote = whatIf
          ? `\n  What-If (${whatIf.targetModel}): $${whatIf.simulatedCostUsd.toFixed(2)} vs $${whatIf.actualCostUsd.toFixed(2)} actual (${whatIf.savingsUsd >= 0 ? 'saves' : 'adds'} $${Math.abs(whatIf.savingsUsd).toFixed(2)} / ${Math.abs(whatIf.savingsPct)}%)`
          : '';
        output =
          renderTerminalReport(report) +
          `\n  Burn Rate: $${forecast.avgDailyUsd.toFixed(2)}/active-day → Projected 30d: $${forecast.projected30dUsd.toFixed(2)}${spikeNote}${whatIfNote}\n`;
      }

      if (opts.out) {
        const dest = path.resolve(String(opts.out));
        fs.mkdirSync(path.dirname(dest), { recursive: true });
        fs.writeFileSync(dest, output, 'utf8');
        console.log(chalk.green(`✓ Report written to ${dest}`));
      } else {
        console.log(output);
      }

      if (!opts.demo && report.budgetExceeded) {
        process.exitCode = 1;
      }
    } catch (err) {
      console.error(chalk.red(`Error: ${err instanceof Error ? err.message : String(err)}`));
      process.exitCode = 2;
    }
  });

program.parse();
