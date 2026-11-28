/*
 * The two <meta name="theme-color"> values, read out of the active theme.
 *
 * A meta content attribute cannot hold a var(), so the colour has to reach
 * the HTML as a literal. src/layouts/Base.astro carried #f2f3f4 and
 * #0c0f12, the --bg pair of current.css, so every other theme shipped
 * mobile browser chrome painted in current's colours above its own page.
 * Base.astro now imports the active theme's text through the "@theme-raw"
 * alias in astro.config.mjs, the same file "@theme" imports as a
 * stylesheet, and takes the pair from here. Adding a theme stays one file:
 * no shared file to edit, nothing to keep in sync.
 *
 * The parse is strict on purpose. A missing :root --bg, a missing dark
 * --bg, or a --bg holding a var() throws and the build stops, naming the
 * file and the block. A default would reinstate the bug and say nothing.
 *
 * .mjs, not .ts, because scripts/check-themes.mjs imports the same
 * functions under plain node and asserts the extraction over every theme
 * in src/styles/themes/.
 */

const DARK_AT = "@media (prefers-color-scheme: dark)";
// The at-rule however it is spaced, so a missing dark block is reported as
// a missing dark block and never as a missing space.
const DARK_RE = /@media[^{]*\(\s*prefers-color-scheme\s*:\s*dark\s*\)[^{]*(?=\{)/;
// --bg only: after `--bg` of `--bg-2` comes a dash, not a colon.
const BG_RE = /--bg\s*:\s*([^;}]+)/g;

/* Replaces every comment with the same number of characters, so byte
 * offsets still line up with the original file. */
export function blankComments(css) {
  return css.replace(/\/\*[\s\S]*?\*\//g, (m) => " ".repeat(m.length));
}

/* Body of the block whose opening brace follows `from`, brace-matched. */
export function blockAt(css, from) {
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

/* The --bg a browser would use for a region: the last one declared wins,
 * as it does in the cascade. */
function lastBg(region, where, which) {
  let value = null;
  for (const m of region.matchAll(BG_RE)) value = m[1].trim();
  if (!value) {
    throw new Error(
      `${where}: ${which} declares no --bg, so the ` +
        '<meta name="theme-color"> for that scheme cannot be derived',
    );
  }
  if (value.includes("var(")) {
    throw new Error(
      `${where}: --bg in ${which} is "${value}", and a ` +
        '<meta name="theme-color"> content attribute cannot hold a var(): ' +
        "--bg has to be a literal colour",
    );
  }
  return value;
}

/**
 * The light and dark --bg of one theme file.
 *
 * @param {string} css   the theme file's text
 * @param {string} where its path, for the error message
 * @returns {{ light: string, dark: string }}
 */
export function backgroundsFrom(css, where = "theme") {
  const blanked = blankComments(css);
  const at = blanked.match(DARK_RE);
  if (!at) {
    throw new Error(
      `${where}: no "${DARK_AT}" block, so there is no dark --bg for ` +
        '<meta name="theme-color">',
    );
  }
  const dark = blockAt(blanked, at.index + at[0].length);
  if (!dark) {
    throw new Error(
      `${where}: the "${DARK_AT}" block is never closed, so its --bg ` +
        "cannot be read",
    );
  }
  const light = blanked.slice(0, at.index) + blanked.slice(dark.end + 1);
  return {
    light: lastBg(light, where, ":root"),
    dark: lastBg(dark.body, where, "the dark block"),
  };
}

/** The theme this build ships, the name astro.config.mjs resolves. */
export function activeTheme() {
  return process.env.THEME || "current";
}
