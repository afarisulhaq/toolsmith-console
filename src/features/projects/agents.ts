/** Known MCP clients -> official site, for showing their own favicon. */
const SITES: [RegExp, string][] = [
  [/cursor/i, "cursor.com"],
  [/windsurf|codeium/i, "windsurf.com"],
  [/claude|anthropic/i, "claude.ai"],
  [/chatgpt/i, "chatgpt.com"],
  [/openai|codex/i, "openai.com"],
  [/gemini/i, "gemini.google.com"],
  [/copilot|github/i, "github.com"],
  [/visual studio code|vs ?code/i, "code.visualstudio.com"],
  [/\bzed\b/i, "zed.dev"],
  [/\bcline\b/i, "cline.bot"],
  [/kiro/i, "kiro.dev"],
  [/jetbrains|intellij|pycharm|webstorm/i, "jetbrains.com"],
  [/perplexity/i, "perplexity.ai"],
  [/mistral|le ?chat/i, "mistral.ai"],
];

export function agentSite(name: string): string {
  for (const [pattern, site] of SITES) if (pattern.test(name)) return site;
  return "";
}

/** Favicon URLs to try in order: the site's own, then Google's favicon service. */
export function agentIcons(name: string): string[] {
  const site = agentSite(name);
  return site ? [`https://${site}/favicon.ico`, `https://www.google.com/s2/favicons?domain=${site}&sz=64`] : [];
}

export function isHuman(name: string): boolean {
  return name === "Console" || name === "Toolsmith UI";
}

export function timeAgo(iso: string | null | undefined, now = Date.now()): string {
  if (!iso) return "—";
  const seconds = Math.max(0, Math.round((now - Date.parse(iso)) / 1000));
  if (seconds < 45) return "baru saja";
  const minutes = Math.round(seconds / 60);
  if (minutes < 60) return `${minutes} mnt lalu`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return `${hours} jam lalu`;
  const days = Math.round(hours / 24);
  if (days < 30) return `${days} hari lalu`;
  return new Date(iso).toLocaleDateString("id-ID", { day: "numeric", month: "short", year: "numeric" });
}
