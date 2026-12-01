import { execFileSync } from "node:child_process";
import { existsSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { defineConfig, type Plugin } from "vite";

/**
 * Every character past plain ASCII the game's sources hold (its words' signs, emoji and letters of other scripts), for the
 * screen to lay out once ahead, so the fonts they fall back to are found before they are first shown (src/ui/glyphs.ts).
 */
function hudGlyphs(): string {
  const seen = new Set<string>();
  for (const f of readdirSync("src", { recursive: true }) as string[])
    if (/\.(ts|css|html)$/.test(f))
      for (const ch of readFileSync(`src/${f}`, "utf8"))
        if (ch.codePointAt(0)! > 127 && !/\s/.test(ch)) seen.add(ch);
  return [...seen].sort().join("");
}

/** The commit this tree stands at (null: no git to ask, as in a tree exported without it). */
function headCommit(): string | null {
  try {
    const sha = execFileSync("git", ["rev-parse", "HEAD"], {
      encoding: "utf8",
      stdio: ["ignore", "pipe", "ignore"],
    }).trim();
    return sha || null;
  } catch {
    return null;
  }
}

const STAMP = "build-sha.txt";

/**
 * The build writes the commit it was made from beside what it made (dist/build-sha.txt), and a preview (every browser gate's
 * server) will not serve a build of another commit than the tree's: nine gates read a dist/ built that morning, before the
 * day's merges, passed eight on the old build and failed one on a replay of the new (2026-11-27). CAUSALIS_ANY_BUILD=1 serves
 * one anyway, to look at an old build on purpose; a tree with no git to ask is let be.
 */
function buildStamp(): Plugin {
  let outDir = "dist";
  return {
    name: "causalis-build-stamp",
    apply: "build",
    configResolved(c) {
      outDir = resolve(c.root, c.build.outDir);
    },
    closeBundle() {
      if (existsSync(outDir))
        writeFileSync(
          resolve(outDir, STAMP),
          `${headCommit() ?? "unknown"}
`,
        );
    },
  };
}

function servedBuildIsHead(): Plugin {
  return {
    name: "causalis-served-build-is-head",
    configurePreviewServer(server) {
      if (process.env.CAUSALIS_ANY_BUILD) return;
      const head = headCommit();
      if (!head) return;
      const dir = resolve(server.config.root, server.config.build.outDir),
        file = resolve(dir, STAMP),
        built = existsSync(file) ? readFileSync(file, "utf8").trim() : null;
      if (built !== head)
        throw new Error(
          `${dir} was built ${built ? `from ${built.slice(0, 8)}` : "with no stamp of its commit"}, but the tree is at ${head.slice(0, 8)}: ` +
            "run npm run build first (CAUSALIS_ANY_BUILD=1 serves it anyway)",
        );
    },
  };
}

// GitHub Pages serves Classic at /Causalis/ and this app at /Causalis/universe/.
export default defineConfig({
  base: process.env.GITHUB_ACTIONS ? "/Causalis/universe/" : "/",
  build: { outDir: "dist", target: "es2022", sourcemap: true },
  worker: { format: "es" },
  define: { __HUD_GLYPHS__: JSON.stringify(hudGlyphs()) },
  plugins: [buildStamp(), servedBuildIsHead()],
});
