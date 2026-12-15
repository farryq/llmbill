export interface ModelPrice {
  inputPer1M: number;
  outputPer1M: number;
  cacheReadPer1M: number;
  cacheWritePer1M: number;
}

const PRICING_TABLE: Array<{ match: RegExp; price: ModelPrice }> = [
  { match: /opus/i, price: { inputPer1M: 15.0, outputPer1M: 75.0, cacheReadPer1M: 1.5, cacheWritePer1M: 18.75 } },
  { match: /sonnet/i, price: { inputPer1M: 3.0, outputPer1M: 15.0, cacheReadPer1M: 0.3, cacheWritePer1M: 3.75 } },
  { match: /haiku/i, price: { inputPer1M: 0.8, outputPer1M: 4.0, cacheReadPer1M: 0.08, cacheWritePer1M: 1.0 } },
  { match: /gpt-5|o3|o4/i, price: { inputPer1M: 1.25, outputPer1M: 10.0, cacheReadPer1M: 0.125, cacheWritePer1M: 1.25 } },
  { match: /gpt-4o-mini/i, price: { inputPer1M: 0.15, outputPer1M: 0.6, cacheReadPer1M: 0.075, cacheWritePer1M: 0.15 } },
  { match: /gpt-4o/i, price: { inputPer1M: 2.5, outputPer1M: 10.0, cacheReadPer1M: 1.25, cacheWritePer1M: 2.5 } },
  { match: /gpt-4\.1/i, price: { inputPer1M: 2.0, outputPer1M: 8.0, cacheReadPer1M: 0.5, cacheWritePer1M: 2.0 } },
  { match: /gemini.*pro/i, price: { inputPer1M: 1.25, outputPer1M: 10.0, cacheReadPer1M: 0.31, cacheWritePer1M: 1.25 } },
  { match: /gemini.*flash/i, price: { inputPer1M: 0.15, outputPer1M: 0.6, cacheReadPer1M: 0.0375, cacheWritePer1M: 0.15 } },
  { match: /deepseek-r1/i, price: { inputPer1M: 0.55, outputPer1M: 2.19, cacheReadPer1M: 0.14, cacheWritePer1M: 0.55 } },
  { match: /deepseek/i, price: { inputPer1M: 0.27, outputPer1M: 1.1, cacheReadPer1M: 0.07, cacheWritePer1M: 0.27 } },
  { match: /qwen/i, price: { inputPer1M: 0.3, outputPer1M: 1.2, cacheReadPer1M: 0.075, cacheWritePer1M: 0.3 } },
];

const DEFAULT_PRICE: ModelPrice = {
  inputPer1M: 3.0,
  outputPer1M: 15.0,
  cacheReadPer1M: 0.3,
  cacheWritePer1M: 3.75,
};

export function resolveModelPrice(model: string): ModelPrice {
  for (const row of PRICING_TABLE) {
    if (row.match.test(model)) return row.price;
  }
  return DEFAULT_PRICE;
}

export function computeUsageCostUsd(
  model: string,
  usage: { inputTokens: number; outputTokens: number; cacheReadTokens: number; cacheWriteTokens: number }
): number {
  const p = resolveModelPrice(model);
  return (
    (usage.inputTokens / 1_000_000) * p.inputPer1M +
    (usage.outputTokens / 1_000_000) * p.outputPer1M +
    (usage.cacheReadTokens / 1_000_000) * p.cacheReadPer1M +
    (usage.cacheWriteTokens / 1_000_000) * p.cacheWritePer1M
  );
}

export function computeCacheSavingsUsd(model: string, cacheReadTokens: number): number {
  const p = resolveModelPrice(model);
  const fullCost = (cacheReadTokens / 1_000_000) * p.inputPer1M;
  const cachedCost = (cacheReadTokens / 1_000_000) * p.cacheReadPer1M;
  return Number(Math.max(0, fullCost - cachedCost).toFixed(6));
}
