# AGENTS.md

jonathanlaperle.com. Astro 7, static output, no client JavaScript. `npm run build`
writes `dist/`; `npm run dev` serves it at localhost:4321.

## MANDATORY REVIEW

No post ships without being reviewed against the `blog-post-review` skill at
https://github.com/laperlej/skills (`claude plugin marketplace add
laperlej/skills`). Run it on the post file before committing. This is a
requirement, not a suggestion: an unreviewed post does not get committed.

## Three traps

The first two have each bitten three separate agents; the third shipped live in
all four posts.

**Whitespace between elements on separate template lines is removed.** Astro
strips it, so

```astro
<a href={url}>{title}</a>
<time datetime={iso}>{date}</time>
```

renders with a 0px gap and reads as `Hello worldNov 26, 2026`. Put an explicit
`{" "}` between them, at the end of the first line. Fixed once in the index post
list (commit 15d0cab) and twice in `src/pages/about/index.astro`. Check new
inline pairs in the rendered HTML, not in the template.

**HTML entities in component attributes are double-escaped.** `title="Work
&middot; Jonathan Laperle"` puts the literal text `&middot;` in the browser tab,
because the attribute value is escaped again when `Base.astro` writes it into
`<title>`: `dist/404.html` carried `<title>404 &amp;middot; ...</title>`. Use the
character itself or the JS escape, as the five pages passing `·` to `Base` now
do. Entities in element text (`&larr;` in a link) are fine; attributes break.

**Fenced code lines over 73 characters wrap instead of scrolling.**
`shikiConfig.wrap: true` in `astro.config.mjs:39` writes
`white-space: pre-wrap; word-wrap: break-word` inline on every `pre`, so the
`overflow-x: auto` in `.prose pre` never scrolls and a long line folds. The
budget is 73 characters: 13px monospace, 7.83px per character, in the 574px
content box of a 606px block. Measured by growing a line of `x` inside a real
`pre` at a 1440px viewport until `Range.getClientRects()` returned two boxes; 74
wraps. The same measurement at a 400px viewport gives 41 characters.

The rule is 73 characters or fewer per fenced line, and no trailing comment in
an alignment column. `install -m 755 tui-test ~/.local/bin/` padded to a
`# any directory on PATH` at column 54 was 76 characters and shipped with `PATH`
alone on the next line at the left margin. No alignment column survives, because
no command fits 41 characters on a phone, so the comment goes on its own line
above the command it describes. Shorten a line only when it is a genuine command
and the shortening cannot change what it runs; a backslash continuation is safe,
including inside a double-quoted string (verified in sh, bash and zsh). Check
with `awk 'length($0)>73'` over the post, then look at the block in a browser.

## Themes

`src/styles/global.css` holds every selector and no value a theme should
own. The values are one file per theme in `src/styles/themes/`, and the
`@import "@theme"` on line 20 of global.css resolves to
`src/styles/themes/<THEME>.css` through the Vite alias in
`astro.config.mjs:53`. `THEME` defaults to `current`, the look the site
ships. `THEME=slab npm run build` ships that file instead. The bundler
makes the choice, so the client still gets zero JavaScript: there is no
switcher and no second stylesheet.

**The 30 tokens.** 22 are themeable, 8 are not.

```
themeable  type     --mono --sans
           colour   --bg --bg-2 --text --muted --rule --rule-strong
                    --accent --accent-text
           prose    --prose-size --prose-leading --prose-gap
                    --lead-size
           heading  --h1-size --h2-size --h3-size
                    --heading-leading
           measure  --wrap --measure --label-col --gutter
structural spacing  --s1 --s2 --s3 --s4 --s5 --s6 --s7 --s8
```

The prose group is the reading column: `--prose-size` and
`--prose-leading` are the `body` font size and line height everything
inherits, `--prose-gap` is the margin between prose blocks
(`.prose > * + *`), `--lead-size` is `.lead`. `--h1-size` holds the whole
`clamp(1.5rem, 1.15rem + 1.6vw, 2.125rem)`, so a theme sets its own floor,
slope and ceiling. Listing rows (`.entry-desc` at 1rem, `.post-entry p` at
0.9375rem) and the mono chrome (0.8125rem down to 0.6875rem) keep their
own sizes: they are not the reading column, and a density theme gets its
screenful from the prose group plus `--measure`.

Two sizes are pinned and must stay that way. `.prose pre` is 0.8125rem,
13px, because the 73-character fenced-line budget above is measured at
that size and four published posts are written to it; moving it rewraps
every fenced block. Inline code is 0.875em of the prose size, 14.875px at
the default, and has no line budget because `overflow-wrap: anywhere`
breaks it. `scripts/check-themes.mjs` fails on a code-size token in a
theme and on a `var()` in either declaration, naming the budget.

The spacing scale is structural because selectors read two steps at once:
`.band + .band` sets a `--s7` margin against a `--s6` padding and
`.site-footer` sets `--s8` against `--s4`. A theme owning one step and not
the ratio breaks the rhythm. `--prose-gap` is themeable because exactly
one selector reads it. `color-scheme: light dark` stays in global.css for
a simpler reason: every theme ships both schemes, so there is nothing to
pick. The two breakpoints (34rem, 54rem) are not tokens at all.

**A theme cannot ship horizontal overflow, because of two clamps.**
Symptom: `scrollWidth` larger than `clientWidth`, the trap above, from a
token rather than from content. Measured by overriding each token on the
built pages: `--gutter: -10rem` made the page 720px wide at a 400px
viewport, and `--label-col: 200rem` pushed `/about/` 2237px past a 1440px
viewport. Every other hostile value was already bounded by the `min()` in
`.wrap` and the `minmax(0, 1fr)` in each grid, including `--measure`,
`--wrap` and `--prose-size` at 400rem, 400rem and 8rem. The rule:
`.wrap` reads `max(0px, var(--gutter))` and `.band` reads
`min(var(--label-col), 40%)`. Both resolve to today's values, 20px and
120px of the 832px row. `scripts/check-themes.mjs` fails if either clamp
leaves global.css, and fails a theme that writes a negative length.

**Colours come from tokens, with no exception.** Symptom: a literal in a
component renders the same under both schemes, so one of the two ships the
wrong swatch. The two `<meta name="theme-color">` tags in
`src/layouts/Base.astro:69-70` were the exception, and they were the bug:
hardcoded at `#f2f3f4` and `#0c0f12`, the `--bg` pair of current, they
painted mobile browser chrome in current's colours above every other
theme's page. Four theme agents reported it.

The pair is derived now. `Base.astro:3` imports the active theme as text
through the `@theme-raw` alias (`astro.config.mjs:60`, the same
`THEME_FILE` that `@theme` loads as a stylesheet), and
`src/lib/theme-bg.mjs` returns the `--bg` of `:root` and of the dark
block. So a theme is still one file: it has no shared file to edit and
nothing to keep in sync. The parse is strict. A missing `--bg` in either
block, or one holding a `var()`, throws with the file and the block named
and the build exits 1, verified at both messages; a fallback default would
put the original bug back and say nothing.
`scripts/check-themes.mjs` asserts the extraction over every file in
`src/styles/themes/`, so a theme that breaks the parse fails the check
instead of shipping, and it now fails on a colour literal anywhere in
`src/**/*.{css,astro,ts}`, those two meta tags included.

**Adding a theme** is one file and nothing else: copy
`src/styles/themes/current.css` to `src/styles/themes/<name>.css` and
change the values. No registry, no import to edit. The header needs a
`Theme: <name>` line matching the filename and a one-line `Description:`,
which `scripts/preview-themes.sh` prints in its index.

A theme defines all 22 themeable tokens in `:root` and all 8 colour tokens
in its `@media (prefers-color-scheme: dark)` block; it may override the
other 14 there too. It carries no selector but `:root`. CSS cannot fail on a
missing token (an undefined `var(--accent)` falls back to the initial value
and links render black), so `node scripts/check-themes.mjs` fails instead,
naming every missing one. It runs from `npm run build`, `npm run dev`,
`scripts/preview-themes.sh` and the workflow's check step.

**Comparing themes.** `bash scripts/preview-themes.sh [name ...]` builds
each theme into `.preview/<name>/` and serves it on its own port from 4321,
with an index on 4320. One port per theme, not one base path: each build is
served at `/` with the absolute URLs production uses, so nothing is
rewritten for the preview.

## Do not break

- `public/CNAME` must contain exactly `jonathanlaperle.com` and must survive to
  `dist/CNAME`. Without it, branch-based publishing serves the apex domain as a
  404. The workflow asserts the file's contents.
- The `rawMarkdown` integration in `astro.config.mjs` copies every
  `src/content/posts/*.md` byte for byte to `dist/posts/<slug>.md`, so each post
  is readable as its own source at `/posts/<slug>.md`. Do not replace it with a
  re-serialization, and do not let another integration write into `dist/posts/`
  after it. The workflow runs `cmp` on every pair.
- Zero bytes of client JavaScript. No `client:*` directives, no `<script>`, no
  framework integration. Interactions are CSS only. Check the page source for
  `<script` before claiming a change is done.
- No horizontal overflow at a 400px viewport. The post page once measured
  `scrollWidth` 935 against `clientWidth` 400, from one unbreakable URL in
  inline code. After any layout or content change, check
  `document.documentElement.scrollWidth` at 400px on every page.

## Adding a post

1. Drop a `.md` file in `src/content/posts/`. The filename is the URL slug.
   Frontmatter schema lives in `src/content.config.ts`.
2. Run the `blog-post-review` skill against it. See MANDATORY REVIEW above.
3. Run `python3 scripts/og-cards.py --all`. Social cards are pre-rendered PNGs
   in `public/og/`; a post with no card falls back to `public/og/default.png`,
   which is correct but generic. The script needs Pillow and reads the macOS
   system fonts, so run it locally, not in CI.
4. `rm -rf dist && npm run build`. The feed at `/rss.xml` carries the full
   rendered post, so a post that renders wrong is wrong in two places.

## Where things are

- `src/layouts/Base.astro`: the only layout. Head, metadata, social card tags.
- `src/styles/global.css`: every selector, no palette. See Themes above.
- `src/styles/themes/<name>.css`: one palette per file, light and dark.
- `src/lib/theme-bg.mjs`: the light and dark `--bg` of the active theme, for
  the two `<meta name="theme-color">` tags. Imported by `Base.astro` and by
  `scripts/check-themes.mjs`, which is why it is `.mjs` and not `.ts`.
- `src/pages/rss.xml.ts`: the feed, full post content via the container API.
- `src/components/projects.ts`: the project list, plus star counts fetched from
  api.github.com during the build. On failure it falls back to `fallbackStars`
  with a `console.warn` and the build still passes, so the page can ship stale
  numbers. The workflow passes `GITHUB_TOKEN`; unauthenticated, a shared runner
  IP hits the 60 requests/hour limit.

## Writing

No em dashes, no en dashes, no exclamation marks, no intensifiers. Every claim
ends in a number, a path, a command or a failure mode. Applies to posts, page
copy, commits and this file.
