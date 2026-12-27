/**
 * Runtime API calls can include external MCP connection tests. Upstream
 * servers allow up to 120 seconds, so the proxy leaves a small transport
 * margin instead of aborting at 15 seconds.
 */
export const RUNTIME_REQUEST_TIMEOUT_MS = 125_000;
