import chalk from 'chalk';
import Table from 'cli-table3';
import type { BillReport } from './scanner.js';

export function renderTerminalReport(report: BillReport): string {
  const lines: string[] = [];
  lines.push(chalk.bold.cyan(`\n  llmbill — Local AI Coding Agent Cost Ledger (Last ${report.days}d)\n`));
  lines.push(
    `  Total Spend   : ${chalk.bold.green(`$${report.totalCostUsd.toFixed(2)}`)} across ${report.sessionCount} session(s) (${report.eventCount} turns)`
  );
  lines.push(
    `  Total Tokens  : ${chalk.bold(report.totalTokens.toLocaleString())} (cache hit rate: ${chalk.cyan(`${report.cacheHitRatePct}%`)})\n`
  );

  const dayTable = new Table({
    head: ['Date', 'Turns', 'Total Tokens', 'Cache Read', 'Est. USD'],
    style: { head: ['cyan'] },
  });
  for (const row of report.byDay) {
    dayTable.push([
      row.key,
      String(row.events),
      row.totalTokens.toLocaleString(),
      row.cacheReadTokens.toLocaleString(),
      `$${row.costUsd.toFixed(2)}`,
    ]);
  }
  lines.push(dayTable.toString());

  if (report.byModel.length > 0) {
    const modelTable = new Table({
      head: ['Model', 'Turns', 'Total Tokens', 'Est. USD'],
      style: { head: ['cyan'] },
    });
    for (const row of report.byModel) {
      modelTable.push([row.key, String(row.events), row.totalTokens.toLocaleString(), `$${row.costUsd.toFixed(2)}`]);
    }
    lines.push(`\n${modelTable.toString()}`);
  }

  if (report.budgetExceeded && report.budgetUsd !== undefined) {
    lines.push(
      chalk.red(`\n  ✗ Spend budget exceeded: $${report.totalCostUsd.toFixed(2)} > $${report.budgetUsd.toFixed(2)}`)
    );
  }
  lines.push(
    chalk.gray(
      '\n  Tip: Cut context bloat with `npx @farryq/mcpweigh`, `npx @farryq/ruleweigh`, and `npx @farryq/tokendiff`.'
    )
  );
  return `${lines.join('\n')}\n`;
}

export function renderCsvReport(report: BillReport): string {
  const header = 'date,turns,input_tokens,output_tokens,cache_read_tokens,total_tokens,cost_usd';
  const rows = report.byDay.map(
    (r) =>
      `${r.key},${r.events},${r.inputTokens},${r.outputTokens},${r.cacheReadTokens},${r.totalTokens},${r.costUsd.toFixed(4)}`
  );
  return `${[header, ...rows].join('\n')}\n`;
}

export function renderMarkdownReport(report: BillReport): string {
  const rows = report.byDay.map(
    (r) => `| ${r.key} | ${r.events} | ${r.totalTokens.toLocaleString()} | ${r.cacheReadTokens.toLocaleString()} | $${r.costUsd.toFixed(2)} |`
  );
  return [
    `## llmbill — AI Agent Cost Summary (Last ${report.days}d)`,
    '',
    `- **Total Spend**: **$${report.totalCostUsd.toFixed(2)}** (${report.sessionCount} sessions, ${report.eventCount} turns)`,
    `- **Total Tokens**: ${report.totalTokens.toLocaleString()} (Prompt Cache Hit Rate: ${report.cacheHitRatePct}%)`,
    '',
    '| Date | Turns | Total Tokens | Cache Read | Est. USD |',
    '| :--- | ---: | ---: | ---: | ---: |',
    ...rows,
    '',
  ].join('\n');
}

export function renderHtmlReport(report: BillReport): string {
  const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  const dayRows = report.byDay
    .map(
      (r) =>
        `<tr><td>${esc(r.key)}</td><td>${r.events}</td><td>${r.totalTokens.toLocaleString()}</td><td>${r.cacheReadTokens.toLocaleString()}</td><td><strong>$${r.costUsd.toFixed(2)}</strong></td></tr>`
    )
    .join('');
  const projRows = report.byProject
    .map(
      (r) =>
        `<tr><td><code>${esc(r.key)}</code></td><td>${r.events}</td><td>${r.totalTokens.toLocaleString()}</td><td><strong>$${r.costUsd.toFixed(2)}</strong></td></tr>`
    )
    .join('');
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>llmbill Cost Dashboard</title><style>body{background:#0b1020;color:#e5e7eb;font-family:system-ui,sans-serif;max-width:960px;margin:2rem auto;padding:0 1rem}h1{color:#38bdf8}table{width:100%;border-collapse:collapse;margin:1rem 0 2rem}th,td{border-bottom:1px solid #1f2937;padding:.6rem;text-align:left}th{color:#7dd3fc}</style></head><body><h1>llmbill Cost Dashboard (Last ${report.days}d)</h1><p>Total Spend: <strong>$${report.totalCostUsd.toFixed(2)}</strong> &middot; Tokens: <strong>${report.totalTokens.toLocaleString()}</strong> &middot; Cache Hit Rate: <strong>${report.cacheHitRatePct}%</strong></p><h2>Daily Breakdown</h2><table><thead><tr><th>Date</th><th>Turns</th><th>Total Tokens</th><th>Cache Read</th><th>Est. USD</th></tr></thead><tbody>${dayRows}</tbody></table><h2>By Project</h2><table><thead><tr><th>Project</th><th>Turns</th><th>Total Tokens</th><th>Est. USD</th></tr></thead><tbody>${projRows}</tbody></table></body></html>`;
}
