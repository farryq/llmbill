# 💸 llmbill

**1-second local AI coding agent cost & token ledger — scan Claude Code (`~/.claude/projects`) and Codex (`~/.codex/sessions`) JSONL logs to see your exact daily spend, prompt-cache hit rate, per-project breakdown, and most expensive sessions.**

[![CI](https://github.com/farryq/llmbill/actions/workflows/ci.yml/badge.svg)](https://github.com/farryq/llmbill/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)
[![Node >= 20](https://img.shields.io/badge/Node-%3E%3D20-339933?logo=node.js&logoColor=white)](https://nodejs.org)

> 100% local · Zero network calls · Zero telemetry.  
> Part of the **AI Agent Cost & Context Suite** alongside [`mcpweigh`](https://github.com/mcpweigh/mcpweigh), [`ruleweigh`](https://github.com/farryq/ruleweigh), and [`tokendiff`](https://github.com/farryq/tokendiff).

---

## Quick Start

```bash
# Preview immediately with realistic demo sessions (no local logs needed)
npx @farryq/llmbill --demo

# Audit your real local Claude Code & Codex usage from the last 7 days
npx @farryq/llmbill --days 7

# Export a standalone dark-mode HTML cost dashboard
npx @farryq/llmbill --days 30 --format html --out ai-bill.html

# Enforce a daily/window USD budget alert in scripts
npx @farryq/llmbill --days 7 --budget 25
```

---

## License

[MIT](LICENSE) © 2026 llmbill contributors
