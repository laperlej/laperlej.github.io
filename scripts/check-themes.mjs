#!/usr/bin/env node
/*
 * Checks the theme contract before a build. Exits 1 and names every
 * problem it found; exits 0 silently when the tree is clean.
 *
 * CSS has no way to fail on a missing custom property: an undefined
 * var(--accent) falls back to the initial value and the page renders with
 * black links instead of stopping. So the check runs here, wired into
 * `npm run build`, `npm run dev`, scripts/preview-themes.sh and the CI
 * step in .github/workflows/deploy.yml.
 *
 * What it enforces:
 *   1. Every src/styles/themes/<name>.css defines all 14 themeable tokens
 *      in :root and all 8 colour tokens in the dark block.
 *   2. A theme file holds values only: :root blocks and one
 *      prefers-color-scheme: dark block, no other selector, no token
 *      outside the contract.
 *   3. Its header carries `Theme: <name>` matching the filename and a
 *      one-line `Description:`, which scripts/preview-themes.sh reads.
 *   4. global.css defines the 8 structural tokens and no themeable one.
 *   5. No colour literal anywhere in src/ outside a theme file, except
 *      the two <meta name="theme-color"> tags in src/layouts/Base.astro,
 *      whose content attribute cannot hold a var().
 *   6. THEME names a file that exists, when THEME is set.
 */

import { readdirSync, readFileSync, existsSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { join, basename } from "node:path";

const ROOT = fileURLToPath(new URL("..", import.meta.url));
const THEMES_DIR = join(ROOT, "src/styles/themes");
const GLOBAL_CSS = join(ROOT, "src/styles/global.css");

// The contract. Adding a token here is a change to every theme file.
const TYPE = ["--mono", "--sans"];
const COLOUR = [
  "--bg",
  "--bg-2",
  "--text",
  "--muted",
  "--rule",
  "--rule-strong",
  "--accent",
  "--accent-text",
];
const MEASURE = ["--wrap", "--measure", "--label-col", "--gutter"];
const THEMEABLE = [...TYPE, ...COLOUR, ...MEASURE];
const STRUCTURAL = ["--s1", "--s2", "--s3", "--s4", "--s5", "--s6", "--s7", "--s8"];

const DARK_AT = "@media (prefers-color-scheme: dark)";
// Matches the at-rule however it is spaced, so the error below is about a
// missing dark block and never about a missing space.
const DARK_RE = /@media[^{]*\(\s*prefers-color-scheme\s*:\s*dark\s*\)[^{]*(?=\{)/;

const errors = [];
const fail = (where, msg) => errors.push(`${where}: ${msg}`);

/* Replaces every comment with the same number of characters, so byte
 * offsets still line up with the original file. */
function blankComments(css) {
  return css.replace(/\/\*[\s\S]*?\*\//g, (m) => " ".repeat(m.length));
}

/* Body of the block whose opening brace follows `from`, brace-matched. */
function blockAt(css, from) {
  const open = css.indexOf("{", from);
  if (open === -1) return null;
  let depth = 0;
  for (let i = open; i < css.length; i++) {
    if (css[i] === "{") depth++;
    else if (css[i] === "}" && --depth === 0) {
      return { body: css.slice(open + 1, i), start: open, end: i };
    }
  }
  return null;
}

function declaredIn(body) {
  return [...body.matchAll(/(--[a-z0-9-]+)\s*:/g)].map((m) => m[1]);
}

/* Every `:root` rule in a region: its tokens and its span, selector
 * included, so the caller can cut the rule out and look at what is left. */
function rootRules(region) {
  const out = [];
  for (const m of region.matchAll(/:root\s*(?=\{)/g)) {
    const block = blockAt(region, m.index);
    if (block) out.push({ tokens: declaredIn(block.body), from: m.index, to: block.end });
  }
  return out;
}

/* Whatever is left of a region once its :root rules are cut out. */
function residue(region) {
  const rules = rootRules(region);
  let left = region;
  for (const r of [...rules].reverse()) {
    left = left.slice(0, r.from) + left.slice(r.to + 1);
  }
  return left.trim();
}

function missing(required, got) {
  return required.filter((t) => !got.includes(t));
}

function checkTheme(file) {
  const name = basename(file, ".css");
  const where = `src/styles/themes/${basename(file)}`;
  const raw = readFileSync(file, "utf8");

  const header = raw.match(/^\s*\/\*[\s\S]*?\*\//);
  const head = header ? header[0] : "";
  const literal = name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  if (!new RegExp(`^[^\\S\\n]*\\*[^\\S\\n]*Theme:[^\\S\\n]*${literal}[^\\S\\n]*$`, "m").test(head)) {
    fail(where, `header needs a line "* Theme: ${name}" matching the filename`);
  }
  if (!/^[^\S\n]*\*[^\S\n]*Description:[^\S\n]*\S.*$/m.test(head)) {
    fail(where, 'header needs a line "* Description: <one line>"');
  }

  const css = blankComments(raw);
  const at = css.match(DARK_RE);
  if (!at) {
    fail(where, `no "${DARK_AT}" block: a theme ships light and dark`);
    return;
  }
  const darkIndex = at.index;
  const dark = blockAt(css, darkIndex + at[0].length);
  const light = css.slice(0, darkIndex) + css.slice(dark.end + 1);

  const lightTokens = rootRules(light).flatMap((r) => r.tokens);
  const darkTokens = rootRules(dark.body).flatMap((r) => r.tokens);

  const gapLight = missing(THEMEABLE, lightTokens);
  if (gapLight.length) {
    fail(where, `:root is missing ${gapLight.join(", ")}`);
  }
  const gapDark = missing(COLOUR, darkTokens);
  if (gapDark.length) {
    fail(where, `the dark block is missing ${gapDark.join(", ")}`);
  }

  for (const t of new Set([...lightTokens, ...darkTokens])) {
    if (THEMEABLE.includes(t)) continue;
    const hint = STRUCTURAL.includes(t)
      ? "structural, it belongs to global.css"
      : "not in the contract, see AGENTS.md";
    fail(where, `defines ${t}: ${hint}`);
  }

  /* A theme is values: cut out its :root rules and nothing may be left,
   * or the file carries a rule that belongs in global.css. */
  for (const [label, region] of [
    ["outside the dark block", light],
    ["inside the dark block", dark.body],
  ]) {
    const left = residue(region);
    if (left) {
      fail(
        where,
        `${label} it holds ${JSON.stringify(left.slice(0, 40))}: a theme is ` +
          "values, rules live in global.css",
      );
    }
  }
}

function checkGlobal() {
  const where = "src/styles/global.css";
  const raw = readFileSync(GLOBAL_CSS, "utf8");
  const css = blankComments(raw);
  if (!/^\s*@import\s+"@theme";/m.test(css)) {
    fail(where, 'no `@import "@theme";`: nothing would load a theme');
  }
  const declared = new Set(declaredIn(css));
  for (const t of missing(STRUCTURAL, [...declared])) {
    fail(where, `is missing the structural token ${t}`);
  }
  for (const t of THEMEABLE) {
    if (declared.has(t)) fail(where, `defines the themeable token ${t}: it belongs to a theme`);
  }
}

/* Colour literals. &#9733; is a decimal HTML entity, not a colour, so the
 * match needs a non-& character before the #. */
function checkLiterals() {
  const skip = new Set(["content", "styles/themes"]);
  const walk = (dir, rel = "") => {
    for (const e of readdirSync(dir, { withFileTypes: true })) {
      const next = rel ? `${rel}/${e.name}` : e.name;
      if (skip.has(next)) continue;
      if (e.isDirectory()) walk(join(dir, e.name), next);
      else if (/\.(css|astro|ts)$/.test(e.name)) {
        const lines = readFileSync(join(dir, e.name), "utf8").split("\n");
        lines.forEach((line, i) => {
          if (!/(^|[^&])#[0-9a-fA-F]{3,8}\b/.test(line)) return;
          if (/<meta name="theme-color"/.test(line)) return;
          fail(`src/${next}:${i + 1}`, `colour literal outside a theme: ${line.trim()}`);
        });
      }
    }
  };
  walk(join(ROOT, "src"));
}

const files = existsSync(THEMES_DIR)
  ? readdirSync(THEMES_DIR)
      .filter((n) => n.endsWith(".css"))
      .sort()
  : [];

if (!files.length) {
  fail("src/styles/themes", "no theme file found");
}
for (const n of files) checkTheme(join(THEMES_DIR, n));
checkGlobal();
checkLiterals();

const wanted = process.env.THEME;
if (wanted && !files.includes(`${wanted}.css`)) {
  fail(
    "THEME",
    `no src/styles/themes/${wanted}.css. Available: ${files
      .map((n) => basename(n, ".css"))
      .join(", ")}`,
  );
}

if (errors.length) {
  console.error(`theme check failed, ${errors.length} problem(s):`);
  for (const e of errors) console.error(`  ${e}`);
  process.exit(1);
}
