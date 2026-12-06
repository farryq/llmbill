import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { computeUsageCostUsd } from './pricing.js';

export interface UsageEvent {
  timestamp: string;
  date: string;
  source: 'claude-code' | 'codex' | 'custom';
  project: string;
  sessionId: string;
  model: string;
  inputTokens: number;
  outputTokens: number;
  cacheReadTokens: number;
  cacheWriteTokens: number;
  costUsd: number;
}

export interface GroupSummary {
  key: string;
  events: number;
  inputTokens: number;
  outputTokens: number;
  cacheReadTokens: number;
  totalTokens: number;
  costUsd: number;
}

export interface BillReport {
  days: number;
  eventCount: number;
  sessionCount: number;
  totalInputTokens: number;
  totalOutputTokens: number;
  totalCacheReadTokens: number;
  totalCacheWriteTokens: number;
  totalTokens: number;
  cacheHitRatePct: number;
  totalCostUsd: number;
  budgetUsd?: number;
  budgetExceeded: boolean;
  byDay: GroupSummary[];
  byModel: GroupSummary[];
  byProject: GroupSummary[];
  topSessions: GroupSummary[];
}

function walkJsonl(dir: string, out: string[], depth = 0): void {
  if (depth > 4 || !fs.existsSync(dir)) return;
  let entries: fs.Dirent[];
  try {
    entries = fs.readdirSync(dir, { withFileTypes: true });
  } catch {
    return;
  }
  for (const e of entries) {
    const full = path.join(dir, e.name);
    if (e.isDirectory()) walkJsonl(full, out, depth + 1);
    else if (e.isFile() && e.name.endsWith('.jsonl')) out.push(full);
  }
}

function asNumber(v: unknown): number {
  return typeof v === 'number' && Number.isFinite(v) && v >= 0 ? v : 0;
}

export function parseUsageJsonlFile(
  filePath: string,
  source: 'claude-code' | 'codex' | 'custom'
): UsageEvent[] {
  let raw: string;
  try {
    raw = fs.readFileSync(filePath, 'utf8');
  } catch {
    return [];
  }

  const events: UsageEvent[] = [];
  const project = path.basename(path.dirname(filePath)) || 'default';
  const sessionId = path.basename(filePath, '.jsonl');
  const fallbackDate = fs.statSync(filePath).mtime.toISOString().slice(0, 10);

  for (const line of raw.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || !trimmed.startsWith('{')) continue;
    let obj: Record<string, unknown>;
    try {
      obj = JSON.parse(trimmed) as Record<string, unknown>;
    } catch {
      continue;
    }

    // Support Claude Code (`message.usage`), Codex (`payload.info.last_token_usage` / `usage`), and generic JSONL (`usage`)
    const msg = obj.message && typeof obj.message === 'object' ? (obj.message as Record<string, unknown>) : undefined;
    const payload = obj.payload && typeof obj.payload === 'object' ? (obj.payload as Record<string, unknown>) : undefined;
    const info = payload?.info && typeof payload.info === 'object' ? (payload.info as Record<string, unknown>) : undefined;

    const usageObj =
      (msg?.usage && typeof msg.usage === 'object' ? (msg.usage as Record<string, unknown>) : undefined) ??
      (info?.last_token_usage && typeof info.last_token_usage === 'object'
        ? (info.last_token_usage as Record<string, unknown>)
        : undefined) ??
      (obj.usage && typeof obj.usage === 'object' ? (obj.usage as Record<string, unknown>) : undefined);

    if (!usageObj) continue;

    const inputTokens = asNumber(usageObj.input_tokens ?? usageObj.prompt_tokens);
    const outputTokens = asNumber(usageObj.output_tokens ?? usageObj.completion_tokens);
    const cacheReadTokens = asNumber(usageObj.cache_read_input_tokens ?? usageObj.cached_input_tokens);
    const cacheWriteTokens = asNumber(usageObj.cache_creation_input_tokens);
    if (inputTokens + outputTokens + cacheReadTokens + cacheWriteTokens === 0) continue;

    const model = String(msg?.model ?? obj.model ?? payload?.model ?? 'claude-sonnet-4-5');
    const tsRaw = String(obj.timestamp ?? obj.created_at ?? `${fallbackDate}T00:00:00Z`);
    const date = /^\d{4}-\d{2}-\d{2}/.test(tsRaw) ? tsRaw.slice(0, 10) : fallbackDate;
    const costUsd = computeUsageCostUsd(model, {
      inputTokens,
      outputTokens,
      cacheReadTokens,
      cacheWriteTokens,
    });

    events.push({
      timestamp: tsRaw,
      date,
      source,
      project: String(obj.project ?? project),
      sessionId: String(obj.session_id ?? sessionId),
      model,
      inputTokens,
      outputTokens,
      cacheReadTokens,
      cacheWriteTokens,
      costUsd,
    });
  }

  return events;
}

export function discoverAndScanLogs(options: { homeDir?: string; customPath?: string } = {}): UsageEvent[] {
  const events: UsageEvent[] = [];
  if (options.customPath) {
    const abs = path.resolve(options.customPath);
    if (fs.existsSync(abs) && fs.statSync(abs).isFile()) {
      return parseUsageJsonlFile(abs, 'custom');
    }
    const files: string[] = [];
    walkJsonl(abs, files);
    for (const f of files) events.push(...parseUsageJsonlFile(f, 'custom'));
    return events;
  }

  const home = options.homeDir ?? os.homedir();
  const roots: Array<{ dir: string; source: 'claude-code' | 'codex' }> = [
    { dir: path.join(home, '.claude', 'projects'), source: 'claude-code' },
    { dir: path.join(home, '.codex', 'sessions'), source: 'codex' },
  ];

  for (const r of roots) {
    const files: string[] = [];
    walkJsonl(r.dir, files);
    for (const f of files) events.push(...parseUsageJsonlFile(f, r.source));
  }
  return events;
}

function summarizeBy(events: UsageEvent[], keyFn: (e: UsageEvent) => string, sortByKeyDesc = false): GroupSummary[] {
  const map = new Map<string, GroupSummary>();
  for (const e of events) {
    const key = keyFn(e);
    const cur = map.get(key) ?? {
      key,
      events: 0,
      inputTokens: 0,
      outputTokens: 0,
      cacheReadTokens: 0,
      totalTokens: 0,
      costUsd: 0,
    };
    cur.events += 1;
    cur.inputTokens += e.inputTokens;
    cur.outputTokens += e.outputTokens;
    cur.cacheReadTokens += e.cacheReadTokens;
    cur.totalTokens += e.inputTokens + e.outputTokens + e.cacheReadTokens + e.cacheWriteTokens;
    cur.costUsd += e.costUsd;
    map.set(key, cur);
  }
  const rows = [...map.values()].map((r) => ({ ...r, costUsd: Number(r.costUsd.toFixed(4)) }));
  if (sortByKeyDesc) {
    return rows.sort((a, b) => b.key.localeCompare(a.key));
  }
  return rows.sort((a, b) => b.costUsd - a.costUsd);
}

export function buildBillReport(
  allEvents: UsageEvent[],
  options: { days?: number; budgetUsd?: number; nowMs?: number } = {}
): BillReport {
  const days = options.days ?? 7;
  const nowMs = options.nowMs ?? Date.now();
  const cutoffDate = new Date(nowMs - days * 86_400_000).toISOString().slice(0, 10);
  const events = days > 0 ? allEvents.filter((e) => e.date >= cutoffDate) : allEvents;

  const totalInputTokens = events.reduce((s, e) => s + e.inputTokens, 0);
  const totalOutputTokens = events.reduce((s, e) => s + e.outputTokens, 0);
  const totalCacheReadTokens = events.reduce((s, e) => s + e.cacheReadTokens, 0);
  const totalCacheWriteTokens = events.reduce((s, e) => s + e.cacheWriteTokens, 0);
  const totalTokens = totalInputTokens + totalOutputTokens + totalCacheReadTokens + totalCacheWriteTokens;
  const totalInputPool = totalInputTokens + totalCacheReadTokens + totalCacheWriteTokens;
  const cacheHitRatePct =
    totalInputPool > 0 ? Number(((totalCacheReadTokens / totalInputPool) * 100).toFixed(1)) : 0;
  const totalCostUsd = Number(events.reduce((s, e) => s + e.costUsd, 0).toFixed(4));
  const sessions = new Set(events.map((e) => `${e.project}/${e.sessionId}`));

  return {
    days,
    eventCount: events.length,
    sessionCount: sessions.size,
    totalInputTokens,
    totalOutputTokens,
    totalCacheReadTokens,
    totalCacheWriteTokens,
    totalTokens,
    cacheHitRatePct,
    totalCostUsd,
    budgetUsd: options.budgetUsd,
    budgetExceeded: options.budgetUsd !== undefined ? totalCostUsd > options.budgetUsd : false,
    byDay: summarizeBy(events, (e) => e.date, true),
    byModel: summarizeBy(events, (e) => e.model),
    byProject: summarizeBy(events, (e) => e.project),
    topSessions: summarizeBy(events, (e) => `${e.project}/${e.sessionId}`).slice(0, 5),
  };
}

export function buildDemoEvents(): UsageEvent[] {
  const today = new Date().toISOString().slice(0, 10);
  const yest = new Date(Date.now() - 86_400_000).toISOString().slice(0, 10);
  const raw: Array<Omit<UsageEvent, 'costUsd'>> = [
    {
      timestamp: `${today}T09:15:00Z`,
      date: today,
      source: 'claude-code',
      project: 'checkout-service',
      sessionId: 'sess-refactor-auth',
      model: 'claude-sonnet-4-5',
      inputTokens: 180_000,
      outputTokens: 32_000,
      cacheReadTokens: 1_250_000,
      cacheWriteTokens: 45_000,
    },
    {
      timestamp: `${today}T14:20:00Z`,
      date: today,
      source: 'codex',
      project: 'analytics-worker',
      sessionId: 'sess-sql-migration',
      model: 'gpt-5',
      inputTokens: 95_000,
      outputTokens: 18_500,
      cacheReadTokens: 420_000,
      cacheWriteTokens: 0,
    },
    {
      timestamp: `${yest}T19:40:00Z`,
      date: yest,
      source: 'claude-code',
      project: 'checkout-service',
      sessionId: 'sess-heavy-mcp-loop',
      model: 'claude-opus-4-5',
      inputTokens: 210_000,
      outputTokens: 28_000,
      cacheReadTokens: 640_000,
      cacheWriteTokens: 60_000,
    },
  ];
  return raw.map((e) => ({
    ...e,
    costUsd: computeUsageCostUsd(e.model, e),
  }));
}
