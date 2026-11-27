/**
 * The project listing, plus star counts resolved at build time.
 *
 * One unauthenticated request to /users/laperlej/repos covers every public
 * repository, so the whole page costs a single API call. Unauthenticated
 * GitHub allows 60 requests per hour per IP and the Pages workflow does not
 * pass a token to `npm run build`, so the call can fail on a shared runner IP.
 * When it does, `fallbackStars` below is used and the build still succeeds; the
 * numbers are then stale rather than missing. Set GITHUB_TOKEN in the build
 * environment to raise the limit to 5000/hour.
 *
 * Checked 2026-11-27 against `gh repo list laperlej`.
 */

export interface Project {
  /** Repository name, also the display name. */
  name: string;
  /** Full URL, or null for repositories that are not public yet. */
  url: string | null;
  language: string;
  blurb: string;
  /** One extra line of context: where it is listed, how it installs. */
  note?: string;
  /** Last-known star count, used when the API call does not land. */
  fallbackStars: number;
  /** Shown on the landing page as well as /work/. */
  featured: boolean;
}

export const projects: Project[] = [
  {
    name: "zellij-sessionizer",
    url: "https://github.com/laperlej/zellij-sessionizer",
    language: "Rust",
    blurb:
      "A zellij plugin that turns a set of project directories into a flat, fuzzy-searchable session list. Pick a directory, get a session named after it with its cwd already set; pick one that exists and it attaches instead.",
    note: "WebAssembly plugin, listed in zellij-org/awesome-zellij",
    fallbackStars: 92,
    featured: true,
  },
  {
    name: "zellij-choose-tree",
    url: "https://github.com/laperlej/zellij-choose-tree",
    language: "Rust",
    blurb:
      "tmux choose-tree for zellij. Sessions, tabs and panes in one tree you can fold, jump into by index, or delete. It also works as a sessionpicker over a pipe, so other tools can ask it for a session name.",
    note: "WebAssembly plugin, listed in zellij-org/awesome-zellij",
    fallbackStars: 47,
    featured: true,
  },
  {
    name: "corral",
    url: null,
    language: "TypeScript",
    blurb:
      "Three Claude Code mods for running many sessions at once: a status line showing state, tool, elapsed time, cost and context; a fleet view that lists every session on the machine with the ones needing input first; and a copy tool that yields raw markdown, TSV tables and code without the gutter.",
    note: "private while the plugin APIs settle",
    fallbackStars: 0,
    featured: true,
  },
  {
    name: "skills",
    url: "https://github.com/laperlej/skills",
    language: "Markdown",
    blurb:
      "A Claude Code plugin marketplace holding agent skills pulled out of real projects. Each skill is written as a procedure and pairs every rule with the failure that rule prevents.",
    note: "claude plugin marketplace add laperlej/skills",
    fallbackStars: 0,
    featured: true,
  },
  {
    name: "claude-hop",
    url: "https://github.com/laperlej/claude-hop",
    language: "Rust",
    blurb:
      "A tmux popup that fuzzy-finds across parallel Claude Code instances and shows which ones are idle, busy or waiting on an answer. A second binding jumps straight to the most recently idle one, with no UI in the way.",
    note: "cargo install claude-hop",
    fallbackStars: 0,
    featured: false,
  },
  {
    name: "backup-rotation",
    url: "https://github.com/laperlej/backup-rotation",
    language: "Rust",
    blurb:
      "A CLI that rotates backup files by a timestamp parsed out of the filename, falling back to mtime when no format string is given.",
    fallbackStars: 0,
    featured: false,
  },
  {
    name: "maelstrom",
    url: "https://github.com/laperlej/maelstrom",
    language: "Rust",
    blurb:
      "The fly.io distributed systems challenges: broadcast, replicated counters and a replicated log, written against the Maelstrom test harness.",
    fallbackStars: 0,
    featured: false,
  },
];

type StarMap = Record<string, number>;

async function fetchStars(): Promise<StarMap | null> {
  const token = process.env.GITHUB_TOKEN;
  const headers: Record<string, string> = {
    accept: "application/vnd.github+json",
    "user-agent": "jonathanlaperle.com-build",
  };
  if (token) headers.authorization = `Bearer ${token}`;

  try {
    const res = await fetch(
      "https://api.github.com/users/laperlej/repos?per_page=100&type=owner",
      { headers, signal: AbortSignal.timeout(8000) },
    );
    if (!res.ok) return null;
    const repos = (await res.json()) as Array<{
      name?: unknown;
      stargazers_count?: unknown;
    }>;
    if (!Array.isArray(repos)) return null;
    const stars: StarMap = {};
    for (const repo of repos) {
      if (typeof repo?.name === "string" && typeof repo?.stargazers_count === "number") {
        stars[repo.name] = repo.stargazers_count;
      }
    }
    return Object.keys(stars).length > 0 ? stars : null;
  } catch {
    return null;
  }
}

let cached: Promise<StarMap | null> | null = null;

export interface ResolvedProject extends Project {
  stars: number;
}

/**
 * Projects with star counts filled in. Memoised, so building /work/ and / in
 * the same run makes one request, not two.
 */
export async function getProjects(): Promise<ResolvedProject[]> {
  cached ??= fetchStars();
  const stars = await cached;
  if (!stars) {
    console.warn(
      "[projects] GitHub star counts unavailable; using fallbackStars from src/components/projects.ts",
    );
  }
  return projects.map((project) => ({
    ...project,
    stars: stars?.[project.name] ?? project.fallbackStars,
  }));
}
