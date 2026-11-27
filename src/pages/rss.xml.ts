/**
 * The feed, at /rss.xml.
 *
 * Items carry the full rendered post, not a summary: the post HTML is produced
 * by rendering the same <Content /> component the page at /posts/<slug>/ uses,
 * through the container API, so the feed and the page cannot drift. Shiki
 * highlighting is baked into that component at compile time, so code blocks
 * arrive in the feed already highlighted.
 *
 * Drafts are excluded, matching src/pages/posts/index.astro.
 */
import rss from "@astrojs/rss";
import { getCollection, render } from "astro:content";
import { experimental_AstroContainer as AstroContainer } from "astro/container";
import type { APIContext } from "astro";

export async function GET(context: APIContext) {
  const site = context.site!;
  const posts = (await getCollection("posts", ({ data }) => !data.draft)).sort(
    (a, b) => b.data.date.valueOf() - a.data.date.valueOf(),
  );

  const container = await AstroContainer.create();
  const items = [];
  for (const post of posts) {
    const { Content } = await render(post);
    items.push({
      title: post.data.title,
      pubDate: post.data.date,
      description: post.data.description,
      categories: post.data.tags,
      link: `/posts/${post.id}/`,
      content: await container.renderToString(Content),
    });
  }

  return rss({
    title: "Jonathan Laperle",
    description: "Notes on software by Jonathan Laperle: what broke, what fixed it.",
    site,
    items,
    customData: "<language>en</language>",
  });
}
