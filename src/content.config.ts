import { defineCollection } from "astro:content";
import { glob } from "astro/loaders";
import { z } from "astro/zod";

// Posts are plain markdown files in src/content/posts/. Adding a post is
// dropping a .md file in there; the id (and therefore the URL) is the filename.
const posts = defineCollection({
  loader: glob({ pattern: "**/*.md", base: "./src/content/posts" }),
  schema: z.object({
    title: z.string(),
    date: z.coerce.date(),
    description: z.string().optional(),
    tags: z.array(z.string()).default([]),
    // Social card override. Omit it and the post uses public/og/<slug>.png,
    // falling back to public/og/default.png. See src/components/og.ts.
    image: z.string().optional(),
    draft: z.boolean().default(false),
  }),
});

export const collections = { posts };
