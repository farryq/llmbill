import { describe, expect, it } from 'vitest';
import { computeCacheSavingsUsd, resolveModelPrice } from '../src/pricing.js';

describe('llmbill v0.5.0 cache savings & DeepSeek/Qwen pricing', () => {
  it('computes exact USD saved via prompt caching and resolves DeepSeek/Qwen pricing', () => {
    expect(resolveModelPrice('deepseek-r1').inputPer1M).toBe(0.55);
    expect(resolveModelPrice('qwen-3-coder').inputPer1M).toBe(0.3);
    // 1M cached sonnet tokens: $3.00 full - $0.30 cached = $2.70 saved
    expect(computeCacheSavingsUsd('claude-sonnet-4-5', 1_000_000)).toBe(2.7);
  });
});
