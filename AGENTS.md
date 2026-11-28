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
- `src/styles/global.css`: all the CSS, light and dark palettes included.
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
