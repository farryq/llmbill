#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
import chalk from 'chalk';
import { Command } from 'commander';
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
    '1-second local AI coding agent cost & token ledger — scan Claude Code & Codex JSONL logs for daily spend and cache hit rates.'
  )
  .version('0.2.0')
  .option('-d, --days <n>', 'Number of days to include (0 = all time)', '7')
  .option('-p, --path <dirOrFile>', 'Custom JSONL file or log directory to scan')
  .option('-f, --format <type>', 'Output format: table | json | markdown | html | csv', 'table')
  .option('-o, --out <path>', 'Write report to file')
  .option('--export-csv <path>', 'Export daily token & USD ledger to CSV (compatible with tabpeek & figforge)')
  .option('-b, --budget <usd>', 'Exit with code 1 if spend exceeds this USD threshold')
  .option('--demo', 'Run with realistic demo agent sessions (no local logs needed)', false)
  .action((opts) => {
    try {
      const days = Number.parseInt(String(opts.days), 10);
      const budgetUsd = opts.budget !== undefined ? Number.parseFloat(String(opts.budget)) : undefined;
      const events = opts.demo ? buildDemoEvents() : discoverAndScanLogs({ customPath: opts.path });
      const report = buildBillReport(events, {
        days: Number.isFinite(days) ? days : 7,
        budgetUsd: budgetUsd !== undefined && Number.isFinite(budgetUsd) ? budgetUsd : undefined,
      });

      if (opts.exportCsv) {
        const csvDest = path.resolve(String(opts.exportCsv));
        fs.mkdirSync(path.dirname(csvDest), { recursive: true });
        fs.writeFileSync(csvDest, renderCsvReport(report), 'utf8');
        console.log(chalk.green(`✓ Daily CSV ledger exported to ${csvDest}`));
      }

      const fmt = String(opts.format).toLowerCase();
      let output: string;
      if (fmt === 'json') output = JSON.stringify(report, null, 2);
      else if (fmt === 'markdown') output = renderMarkdownReport(report);
      else if (fmt === 'html') output = renderHtmlReport(report);
      else if (fmt === 'csv') output = renderCsvReport(report);
      else output = renderTerminalReport(report);

      if (opts.out) {
        const dest = path.resolve(String(opts.out));
        fs.mkdirSync(path.dirname(dest), { recursive: true });
        fs.writeFileSync(dest, output, 'utf8');
        console.log(chalk.green(`✓ Report written to ${dest}`));
      } else {
        console.log(output);
      }

      if (report.budgetExceeded) {
        process.exitCode = 1;
      }
    } catch (err) {
      console.error(chalk.red(`Error: ${err instanceof Error ? err.message : String(err)}`));
      process.exitCode = 2;
    }
  });

program.parse();
