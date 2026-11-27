import { defineConfig } from "astro/config";
import { copyFile, mkdir, readdir } from "node:fs/promises";

const POSTS_DIR = new URL("./src/content/posts/", import.meta.url);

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
  integrations: [rawMarkdown()],
  markdown: {
    shikiConfig: {
      themes: { light: "github-light", dark: "github-dark" },
      wrap: true,
    },
  },
});
