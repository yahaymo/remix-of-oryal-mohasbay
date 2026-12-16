import { describe, expect, it } from "vitest";
import { splitStageCosts } from "./stage-costs";

describe("production stage costs", () => {
  it("separates carpentry, assembly and sanding", () => {
    expect(splitStageCosts([{ stage: "النجارة", cost: 100 }, { stage: "تجميع", cost: 20 }, { stage: "صنفرة", cost: 5 }])).toEqual({ carpentry: 100, assembly: 20, sanding: 5, painting: 0, unassigned: 0 });
  });
  it("includes preparation and finishing in painting without losing unassigned costs", () => {
    expect(splitStageCosts([{ stage: "تجهيز وأساس", cost: 10 }, { stage: "دهان وتلوين", cost: 20 }, { stage: "تشطيب نهائي", cost: 30 }, { cost: 7 }])).toEqual({ carpentry: 0, assembly: 0, sanding: 0, painting: 60, unassigned: 7 });
  });
});