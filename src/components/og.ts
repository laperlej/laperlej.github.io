/**
 * Resolves the social card for a page.
 *
 * Cards are pre-rendered PNGs in public/og/, made by scripts/og-cards.py. A
 * post gets public/og/<slug>.png; everything else gets public/og/default.png.
 * The lookup is a filesystem check at build time, so a post whose card has not
 * been generated yet still ships valid card metadata pointing at the default
 * instead of a 404, and running `python3 scripts/og-cards.py --all` is all that
 * is needed to give it its own.
 *
 * A post can override the card with an `image` frontmatter field (a site
 * relative path, or a full URL).
 */
import { existsSync } from "node:fs";
import { join } from "node:path";

// Resolved against the project root rather than import.meta.url: this module is
// bundled before it runs, so import.meta.url points into the build output, not
// into src/components/.
const OG_DIR = join(process.cwd(), "public", "og");

export const DEFAULT_CARD = "/og/default.png";
export const CARD_WIDTH = 1200;
export const CARD_HEIGHT = 630;

export function cardFor(slug?: string | null, override?: string | null): string {
  if (override) return override;
  if (slug && existsSync(join(OG_DIR, `${slug}.png`))) return `/og/${slug}.png`;
  return DEFAULT_CARD;
}
