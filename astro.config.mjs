import { defineConfig } from "astro/config";
import sitemap from "@astrojs/sitemap";
import { copyFile, mkdir, readdir } from "node:fs/promises";
import { fileURLToPath } from "node:url";

const POSTS_DIR = new URL("./src/content/posts/", import.meta.url);

/**
 * Build-time theme selection. `@import "@theme"` at the top of
 * src/styles/global.css resolves to src/styles/themes/<THEME>.css, so
 * `THEME=slate npm run build` ships that file's tokens and nothing else
 * changes. The default is current, the look the site ships today. An alias
 * means there is no generated active.css to go stale and nothing to ignore
 * in git. `npm run build` and `npm run dev` both run
 * scripts/check-themes.mjs first, which exits 1 on an unknown name or a
 * theme missing a token.
 *
 * "@theme-raw" is the same file as text, for src/layouts/Base.astro: the
 * two <meta name="theme-color"> tags hold the light and dark --bg as
 * literals, because a content attribute cannot hold a var(), and
 * src/lib/theme-bg.mjs reads them out of this text. One alias pair means
 * the metas and the stylesheet cannot name different themes.
 */
const THEME = process.env.THEME || "current";
const THEME_FILE = fileURLToPath(
  new URL(`./src/styles/themes/${THEME}.css`, import.meta.url),
);

/**
 * Copies the markdown sources verbatim into the build output, so every post is
 * readable as plain markdown at /posts/<slug>.md next to its rendered
 * /posts/<slug>/ page. Nothing is transformed: it is a byte copy of the file in
 * src/content/posts/, which is also what GitHub serves on the raw endpoint.
 */
function rawMarkdown() {
  return {
    name: "raw-markdown",
    hooks: {
      "astro:build:done": async ({ dir, logger }) => {
        const out = new URL("./posts/", dir);
        await mkdir(out, { recursive: true });
        const names = (await readdir(POSTS_DIR)).filter((n) => n.endsWith(".md"));
        for (const name of names) {
          await copyFile(new URL(name, POSTS_DIR), new URL(name, out));
        }
        logger.info(`copied ${names.length} raw markdown post(s) to posts/`);
      },
    },
  };
}

export default defineConfig({
  site: "https://jonathanlaperle.com",
  // sitemap() needs no filter here: it is handed the five real pages (/, /about/,
  // /posts/, /posts/<slug>/, /work/) and never sees 404.html or rss.xml, so
  // there is nothing to exclude. public/robots.txt points at sitemap-index.xml.
  integrations: [sitemap(), rawMarkdown()],
  vite: {
    resolve: {
      alias: { "@theme": THEME_FILE, "@theme-raw": `${THEME_FILE}?raw` },
    },
  },
  markdown: {
    shikiConfig: {
      themes: { light: "github-light", dark: "github-dark" },
      wrap: true,
    },
  },
});
