export type Outpost = {
  sites: string[];
  ore: number;
  water: number;
  air: number;
  green: number;
  survey: number;
  landed: boolean;
  hull: number;
  rewarded?: boolean;
};
export function newPost(): Outpost {
  return {
    sites: Array(25).fill(""),
    ore: 2,
    water: 0,
    air: 0,
    green: 0,
    survey: 0,
    landed: false,
    hull: 0,
  };
}
export function develop(p: Outpost, i: number, tool: string, rich: boolean) {
  if (!p.landed || i < 0 || i >= 25 || !Number.isInteger(i)) return "Land first";
  const site = p.sites[i];
  if (!site) {
    p.sites[i] = rich ? "Vein" : "Ice";
    p.survey++;
    return rich ? "Mineral vein found" : "Ice deposit found";
  }
  if (site === "Vein" || site === "Ice") {
    if (site === "Vein") p.ore += 4;
    else p.water += 3;
    p.sites[i] = "Soil";
    return site === "Vein" ? "Mined 4 ore" : "Recovered 3 water";
  }
  if (site !== "Soil") return "This site already has a " + site;
  if (p.green && p.air && !p.rewarded && tool !== "Habitat")
    return "Build your first habitat before expanding";
  if (tool === "Air plant") {
    if (p.air && !p.rewarded) return "Build a grove next";
    if (p.ore < 2) return "Mine 2 ore first";
    p.ore -= 2;
    p.air++;
  } else if (tool === "Grove") {
    if (!p.air) return "Build an air plant first";
    if (p.water < 2) return "Recover 2 water first";
    p.water -= 2;
    p.green++;
  } else if (tool === "Habitat") {
    if (!p.green || !p.air) return "Grow a grove and build an air plant first";
    if (p.ore < 2 || p.water < 1) return "Need 2 ore and 1 water";
    p.ore -= 2;
    p.water--;
  } else return "Choose a building";
  p.sites[i] = tool;
  return tool + " built";
}

export function claimHabitat(p: Outpost) {
  if (p.rewarded || !p.sites.includes("Habitat")) return false;
  p.rewarded = true;
  return true;
}

export function improvement(sites: string[]) {
  return (
    sites.reduce(
      (n, t) => n + (t === "Air plant" ? 6 : t === "Grove" ? 8 : t === "Habitat" ? 4 : 0),
      0,
    ) / 100
  );
}
// Reconstruct legacy expeditions from their footprint, never from client resource totals.
export function surface(star: string, sites: string[], previous?: Outpost): Outpost | null {
  if (!Array.isArray(sites) || sites.length !== 25) return null;
  const seed = Array.from(star).reduce((v, c) => (v * 31 + c.charCodeAt(0)) >>> 0, 0);
  const p = newPost();
  p.landed = true;
  for (let i = 0; i < 25; i++) {
    const site = sites[i],
      old = previous?.sites[i];
    if (
      old &&
      (!site ||
        (old !== site &&
          (!["Ice", "Vein", "Soil"].includes(old) || site === "Ice" || site === "Vein")))
    )
      return null;
    if (site === "") continue;
    const rich = (i * 7 + seed) % 11 < 6;
    develop(p, i, "", rich);
    if (site !== p.sites[i]) develop(p, i, "", rich);
  }
  const buildings = sites.map((name, i) => ({ name, i })).filter((x) => x.name !== p.sites[x.i]);
  for (const name of ["Air plant", "Grove", "Habitat"]) {
    const first = buildings.find((x) => x.name === name);
    if (first) {
      develop(p, first.i, name, false);
      claimHabitat(p);
    }
  }
  for (const { name, i } of buildings) if (p.sites[i] !== name) develop(p, i, name, false);
  return p.sites.every((x, i) => x === sites[i]) ? p : null;
}
