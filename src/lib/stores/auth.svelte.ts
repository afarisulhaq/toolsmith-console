export interface AccountInfo {
  username: string;
  displayName: string;
  email: string | null;
  avatarUrl: string | null;
  role: string;
  /** False for accounts created with Google that have not set a password yet. */
  hasPassword: boolean;
  googleLinked: boolean;
}

export interface AuthStatus {
  authenticated: boolean;
  username?: string | null;
  user?: AccountInfo | null;
  /** Sign in with Google is configured on this server. */
  google?: boolean;
}

class AuthStore {
  username = $state<string | null>(null);
  account = $state<AccountInfo | null>(null);
  googleEnabled = $state(false);

  setUsername(username: string | null | undefined) {
    this.username = username?.trim() || null;
  }

  setStatus(status: AuthStatus) {
    this.setUsername(status.username);
    this.account = status.user ?? null;
    this.googleEnabled = Boolean(status.google);
  }

  async refresh() {
    try {
      const response = await fetch('/control/v1/auth/status');
      if (response.ok) this.setStatus(await response.json() as AuthStatus);
    } catch { /* keep the last known state */ }
  }

  clear() {
    this.username = null;
    this.account = null;
  }
}

export const authUser = new AuthStore();
