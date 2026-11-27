---
title: "Hello world"
date: 2026-11-26
description: "Placeholder post. Delete this file once the first real post lands."
tags: ["meta"]
draft: false
---

Placeholder so the build has something to render. Delete
`src/content/posts/hello-world.md` when the first real post replaces it.

## Adding a post

Drop a `.md` file in `src/content/posts/`. The filename becomes the URL, so
`src/content/posts/wine-dll-load-path.md` is served at
`/posts/wine-dll-load-path/`. Frontmatter fields:

| field         | required | notes                                      |
| ------------- | -------- | ------------------------------------------ |
| `title`       | yes      | string                                     |
| `date`        | yes      | `YYYY-MM-DD`; sorts the index, newest first |
| `description` | no       | shown under the title on the index          |
| `tags`        | no       | array of strings, defaults to `[]`          |
| `draft`       | no       | `true` hides it from the index              |

Nothing else to run: `npm run build` picks the file up through the `posts`
content collection defined in `src/content.config.ts`.

## The markdown stays the markdown

Posts are never converted into an intermediate format. Each file is readable
three ways:

- rendered, at `/posts/<slug>/`
- raw over HTTP, at `/posts/<slug>.md` (copied byte for byte at build time)
- raw from the repo, at
  `https://raw.githubusercontent.com/laperlej/laperlej.github.io/main/src/content/posts/<slug>.md`

That is deliberate: agents reading this site should get the source, not a
re-serialization of it.

```sh
curl -s https://jonathanlaperle.com/posts/hello-world.md
```
