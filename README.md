# @farryq/llmbill

[![npm version](https://img.shields.io/npm/v/@farryq/llmbill)](https://www.npmjs.com/package/@farryq/llmbill)
[![CI](https://github.com/farryq/llmbill/actions/workflows/ci.yml/badge.svg)](https://github.com/farryq/llmbill/actions)
[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](./LICENSE)

**1-second local AI coding agent cost & token ledger — scan Claude Code & Codex JSONL logs for daily spend, burn-rate forecast, anomaly spikes, cache savings, and `--what-if` model switch simulations.**

## Real-World Workflows

```bash
# 1. Instant demo with a --what-if DeepSeek-R1 cost simulation
npx @farryq/llmbill --demo --what-if deepseek-r1

# 2. Audit your last 7 days of local Claude Code / Codex logs
npx @farryq/llmbill --days 7

# 3. Simulate switching all your sessions to GPT-4o-mini or DeepSeek-R1
npx @farryq/llmbill --days 30 --what-if gpt-4o-mini

# 4. Export a daily CSV ledger for spreadsheets or charts
npx @farryq/llmbill --since 2026-12-01 --export-csv spend.csv

# 5. Fail CI / local alert if weekly spend exceeds $25
npx @farryq/llmbill --days 7 --budget 25
```

## Real Terminal Output (`--demo --what-if deepseek-r1`)

```text
  Burn Rate: $4.63/active-day → Projected 30d: $138.83
  What-If (deepseek-r1): $0.82 vs $9.26 actual (saves $8.44 / 91.1%)
```

## Programmatic API

```ts
import { buildBillReport, computeCacheSavingsUsd, discoverAndScanLogs, simulateModelSwitch } from "@farryq/llmbill";

const events = discoverAndScanLogs();
const report = buildBillReport(events, { days: 30 });
const sim = simulateModelSwitch(events, "deepseek-r1");
console.log(`Switching to DeepSeek-R1 saves $${sim.savingsUsd} (${sim.savingsPct}%)`);
```

## GitHub Actions

```yaml
- uses: farryq/llmbill@v0.6.1
  with:
    days: "7"
    budget: "25"
    what-if: deepseek-r1
```

## Related Tools

- **Weigh PR Diffs Before AI Review**: [`@farryq/tokendiff`](https://github.com/farryq/tokendiff)
- **Weigh Your `CLAUDE.md` & `.cursorrules` Context Tax**: [`@farryq/ruleweigh`](https://github.com/farryq/ruleweigh)
- **Track All Your AI Subscriptions (iOS)**: [AI Subscription Cost Calculator & SubQuota](https://apps.qufengyu.com/)
