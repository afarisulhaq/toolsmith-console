/**
 * Remote Desktop (TailRemote viewer) routes in the runtime proxy, shared by
 * the Bun server and the Cloudflare Worker.
 *
 * The viewer is served by toolsmith-mcp under /api/remote-desktop/view/ and
 * shown in an iframe on the console's own origin. toolsmith-mcp needs the
 * public path the browser uses (to rewrite the viewer's root-absolute
 * URLs), and returns frame headers that allow same-origin framing only;
 * both are passed through here.
 */
export const REMOTE_VIEW_PATH = "/api/remote-desktop/view";

export function isRemoteDesktopView(path: string): boolean {
  return path === REMOTE_VIEW_PATH || path.startsWith(REMOTE_VIEW_PATH + "/");
}

export function remoteDesktopRouteAllowed(path: string, method: string): boolean {
  if (path === "/api/remote-desktop") return method === "GET";
  if (path === "/api/remote-desktop/start" || path === "/api/remote-desktop/stop") return method === "POST";
  if (isRemoteDesktopView(path)) return ["GET", "HEAD", "POST", "PUT", "PATCH", "DELETE"].includes(method);
  return false;
}

/** Public base path of the viewer, e.g. /control/v1/instances/<id>/runtime/api/remote-desktop/view */
export function remoteViewBase(incoming: URL): string {
  const match = /^(\/control\/v1\/instances\/[^/]+\/runtime)\/api\/remote-desktop\/view(?:\/|$)/.exec(incoming.pathname);
  return match ? match[1] + REMOTE_VIEW_PATH : REMOTE_VIEW_PATH;
}

/** Extra request headers the viewer sends (file transfers, languages). */
export const REMOTE_REQUEST_HEADERS = [
  "accept-language", "x-filename", "x-entry-type", "x-relative-path",
  "x-transfer-id", "x-destination", "x-destination-path",
];

/** Response headers toolsmith-mcp sets for the viewer. */
export const REMOTE_RESPONSE_HEADERS = [
  "x-frame-options", "content-security-policy", "referrer-policy", "x-content-type-options", "retry-after",
];

/** Redirects are passed through only when they stay inside the viewer. */
export function remoteRedirectAllowed(location: string | null, base: string): boolean {
  return Boolean(location && (location === base || location.startsWith(base + "/") || location.startsWith(base + "?")));
}
