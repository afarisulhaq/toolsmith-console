/**
 * Sign in with Google (OpenID Connect, authorization-code flow with PKCE).
 *
 * Shared by the Bun server (server/index.ts) and the Cloudflare Worker
 * (cloudflare/worker.ts), so it only uses fetch and WebCrypto. Storage of the
 * short-lived OAuth state and of users lives in each runtime.
 *
 * Flow: /control/v1/auth/google/start stores {state, PKCE verifier, nonce,
 * mode} server-side, binds the state to the browser with a short-lived cookie,
 * and redirects to Google. /control/v1/auth/google/callback checks the cookie
 * against the state, consumes the stored row once, exchanges the code directly
 * with Google's token endpoint (TLS, client secret, PKCE verifier) and checks the
 * ID token's issuer, audience, expiry, nonce and verified email. Because the ID
 * token comes straight from Google's token endpoint over TLS rather than through
 * the browser, its claims can be read without re-verifying the signature
 * (OpenID Connect Core 3.1.3.7).
 */

export const GOOGLE_STATE_COOKIE = "toolsmith_google_oauth";
export const GOOGLE_STATE_TTL_MS = 10 * 60 * 1000;
export const GOOGLE_CALLBACK_PATH = "/control/v1/auth/google/callback";
const AUTH_ENDPOINT = "https://accounts.google.com/o/oauth2/v2/auth";
const TOKEN_ENDPOINT = "https://oauth2.googleapis.com/token";
const ISSUERS = new Set(["https://accounts.google.com", "accounts.google.com"]);

export type GoogleMode = "login" | "link";
export interface GoogleConfig { clientId: string; clientSecret: string; redirectUri: string }
export interface GoogleProfile { subject: string; email: string; name: string | null; picture: string | null }

export interface GoogleEnv {
  TOOLSMITH_GOOGLE_CLIENT_ID?: string;
  TOOLSMITH_GOOGLE_CLIENT_SECRET?: string;
  /** Public origin of the console, e.g. https://console.example.com. */
  TOOLSMITH_PUBLIC_URL?: string;
}

/** Returns null when Google sign-in is not configured on this server. */
export function googleConfig(env: GoogleEnv, requestUrl: URL): GoogleConfig | null {
  const clientId = env.TOOLSMITH_GOOGLE_CLIENT_ID?.trim() ?? "";
  const clientSecret = env.TOOLSMITH_GOOGLE_CLIENT_SECRET?.trim() ?? "";
  if (!clientId || !clientSecret) return null;
  let origin = requestUrl.origin;
  const configured = env.TOOLSMITH_PUBLIC_URL?.trim();
  if (configured) {
    try { origin = new URL(configured).origin; } catch { /* fall back to the request origin */ }
  }
  return { clientId, clientSecret, redirectUri: origin + GOOGLE_CALLBACK_PATH };
}

const b64url = (bytes: Uint8Array) => {
  let text = "";
  for (const byte of bytes) text += String.fromCharCode(byte);
  return btoa(text).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
};
export const randomToken = (bytes = 32) => b64url(crypto.getRandomValues(new Uint8Array(bytes)));
async function pkceChallenge(verifier: string) {
  return b64url(new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(verifier))));
}

export interface GoogleStart { state: string; verifier: string; nonce: string; url: string }
export async function startGoogle(config: GoogleConfig): Promise<GoogleStart> {
  const state = randomToken(), verifier = randomToken(48), nonce = randomToken();
  const url = new URL(AUTH_ENDPOINT);
  url.search = new URLSearchParams({
    client_id: config.clientId,
    redirect_uri: config.redirectUri,
    response_type: "code",
    scope: "openid email profile",
    state,
    nonce,
    code_challenge: await pkceChallenge(verifier),
    code_challenge_method: "S256",
    prompt: "select_account",
  }).toString();
  return { state, verifier, nonce, url: url.toString() };
}

export function stateCookie(value: string, maxAgeSeconds: number, secure: boolean) {
  // Lax, not Strict: the callback is a top-level navigation coming back from Google.
  return `${GOOGLE_STATE_COOKIE}=${value}; Path=/control/v1/auth/google; HttpOnly; SameSite=Lax; Max-Age=${maxAgeSeconds}${secure ? "; Secure" : ""}`;
}
export function readStateCookie(req: Request): string | null {
  const part = (req.headers.get("cookie") ?? "").split(";").map((v) => v.trim()).find((v) => v.startsWith(GOOGLE_STATE_COOKIE + "="));
  return part ? part.slice(GOOGLE_STATE_COOKIE.length + 1) : null;
}

/** Constant-time comparison of two short ASCII strings. */
export function sameString(a: string, b: string) {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

function decodeClaims(idToken: string): Record<string, unknown> {
  const part = idToken.split(".")[1];
  if (!part) throw new Error("Malformed ID token");
  const padded = part.replace(/-/g, "+").replace(/_/g, "/") + "===".slice((part.length + 3) % 4);
  const bytes = Uint8Array.from(atob(padded), (c) => c.charCodeAt(0));
  return JSON.parse(new TextDecoder().decode(bytes)) as Record<string, unknown>;
}

/** Exchanges the code and returns the verified Google profile. Throws a short reason code on failure. */
export async function finishGoogle(config: GoogleConfig, code: string, verifier: string, nonce: string): Promise<GoogleProfile> {
  const response = await fetch(TOKEN_ENDPOINT, {
    method: "POST",
    headers: { "content-type": "application/x-www-form-urlencoded", accept: "application/json" },
    body: new URLSearchParams({
      code,
      client_id: config.clientId,
      client_secret: config.clientSecret,
      redirect_uri: config.redirectUri,
      grant_type: "authorization_code",
      code_verifier: verifier,
    }),
    // Cloudflare Workers only accept "follow" or "manual" here ("error" throws
    // before the request is sent). A redirect has no 2xx status, so "manual"
    // still refuses to follow one.
    redirect: "manual",
    signal: AbortSignal.timeout(10_000),
  });
  if (!response.ok) throw new Error("token_exchange_failed");
  const body = await response.json() as { id_token?: unknown };
  if (typeof body.id_token !== "string") throw new Error("token_exchange_failed");
  const claims = decodeClaims(body.id_token);
  if (typeof claims.iss !== "string" || !ISSUERS.has(claims.iss)) throw new Error("invalid_token");
  const aud = claims.aud;
  if (!(aud === config.clientId || (Array.isArray(aud) && aud.includes(config.clientId)))) throw new Error("invalid_token");
  if (typeof claims.exp !== "number" || claims.exp * 1000 < Date.now()) throw new Error("invalid_token");
  if (typeof claims.nonce !== "string" || !sameString(claims.nonce, nonce)) throw new Error("invalid_token");
  if (typeof claims.sub !== "string" || !claims.sub) throw new Error("invalid_token");
  if (claims.email_verified !== true || typeof claims.email !== "string") throw new Error("email_not_verified");
  return {
    subject: claims.sub,
    email: claims.email.toLowerCase(),
    name: typeof claims.name === "string" ? claims.name.slice(0, 120) : null,
    picture: typeof claims.picture === "string" && claims.picture.startsWith("https://") ? claims.picture.slice(0, 500) : null,
  };
}

/** A username derived from the email's local part, made unique by the caller's `taken` check. */
export async function usernameFor(email: string, taken: (name: string) => Promise<boolean> | boolean) {
  const base = (email.split("@")[0] ?? "user").toLowerCase().replace(/[^a-z0-9._-]/g, "").replace(/^[._-]+/, "").slice(0, 48) || "user";
  const stem = base.length >= 3 ? base : (base + "user").slice(0, 6);
  if (!(await taken(stem))) return stem;
  for (let i = 2; i < 1000; i++) {
    const name = `${stem}${i}`;
    if (!(await taken(name))) return name;
  }
  return `${stem}-${randomToken(4).toLowerCase().replace(/[^a-z0-9]/g, "")}`;
}

/** Where the browser goes after the callback; never an outside URL. */
export function afterGoogle(origin: string, mode: GoogleMode, error?: string) {
  // Sign-in problems go back to /login; linking happens from the console's Settings.
  const target = new URL(mode === "login" && error ? "/login" : "/overview", origin);
  if (error) target.searchParams.set(mode === "link" ? "google_link_error" : "auth_error", error);
  else if (mode === "link") target.searchParams.set("google", "linked");
  return target.toString();
}
