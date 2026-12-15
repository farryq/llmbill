import { describe, expect, it } from "vitest";
import { buildDemoEvents, simulateModelSwitch } from "../src/index.js";

describe("llmbill v0.6.0 --what-if model switch simulator", () => {
  it("simulates spend and savings when switching to a cheaper model", () => {
    const events = buildDemoEvents();
    const sim = simulateModelSwitch(events, "gpt-4o-mini");
    expect(sim.actualCostUsd).toBeGreaterThan(0);
    expect(sim.simulatedCostUsd).toBeLessThan(sim.actualCostUsd);
    expect(sim.savingsUsd).toBeGreaterThan(0);
    expect(sim.savingsPct).toBeGreaterThan(0);
  });
});
