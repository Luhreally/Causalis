import type { BeastPlan, MeadowPlan } from "../bridge/index.ts";

export function seaLife(lines: MeadowPlan["lineages"], age: number) {
  return lines
    .filter(
      (l) =>
        l.body && l.niche === "swimmer" && l.arose <= age && (l.died === null || l.died >= age),
    )
    .sort((a, b) => b.arose - a.arose)
    .slice(0, 3);
}

// The inherited genes remain available to descendants. Express the parts used in this habitat.
export function habitatBody(b: BeastPlan, water: boolean, shore = false): BeastPlan {
  if (!water && !shore && b.moves !== "swim") return b;
  const { look, ...body } = b;
  if (water)
    return {
      ...body,
      moves: "swim",
      legs: 0,
      wings: 0,
      fins: Math.max(2, b.fins),
      neck: Math.min(0.12, b.neck),
      tail: Math.max(0.32, b.tail),
      covering: b.covering === "feathers" || b.covering === "fur" ? "slick" : b.covering,
      features: b.features.filter((f) => !/(horn|hoof|beak|antler|mane|feather)/i.test(f)),
      ...(look && b.moves === "swim" && !b.wings && !b.legs ? { look } : {}),
    };
  // Low, short neck and a balancing tail at the water's edge.
  return {
    ...body,
    moves: b.legs >= 6 ? "crawl" : b.legs ? "walk" : "slither",
    legs: b.legs,
    wings: 0,
    fins: 0,
    neck: Math.min(0.18, b.neck),
    tail: Math.max(0.38, b.tail),
    features: b.features.filter((f) => !/(horn|hoof|beak|antler|mane|feather)/i.test(f)),
  };
}
