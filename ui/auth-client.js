const AUTH_STORAGE_KEY = "indmedex_auth_v1";

let cachedConfig = null;

export function getStoredSession() {
  try {
    const raw = localStorage.getItem(AUTH_STORAGE_KEY);
    if (!raw) {
      return null;
    }

    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object") {
      return null;
    }

    if (!parsed.accessToken || !parsed.refreshToken) {
      return null;
    }

    return parsed;
  } catch {
    return null;
  }
}

export function storeSession(payload) {
  const session = {
    accessToken: String(payload.access_token ?? payload.accessToken ?? ""),
    refreshToken: String(payload.refresh_token ?? payload.refreshToken ?? ""),
    expiresIn: Number(payload.expires_in ?? payload.expiresIn ?? 0),
    expiresAt: Date.now() + Number(payload.expires_in ?? payload.expiresIn ?? 0) * 1000,
    tokenType: String(payload.token_type ?? payload.tokenType ?? "bearer"),
    user: payload.user ?? null
  };

  localStorage.setItem(AUTH_STORAGE_KEY, JSON.stringify(session));
  return session;
}

function clearUrlAuthParams() {
  const cleanedUrl = `${window.location.origin}${window.location.pathname}`;
  window.history.replaceState({}, document.title, cleanedUrl);
}

export function consumeAuthSessionFromUrl() {
  const hash = window.location.hash.startsWith("#") ? window.location.hash.slice(1) : "";
  const hashParams = new URLSearchParams(hash);
  const queryParams = new URLSearchParams(window.location.search);

  const accessToken = hashParams.get("access_token") ?? queryParams.get("access_token");
  const refreshToken = hashParams.get("refresh_token") ?? queryParams.get("refresh_token");
  const expiresIn = Number(hashParams.get("expires_in") ?? queryParams.get("expires_in") ?? 0);
  const tokenType = hashParams.get("token_type") ?? queryParams.get("token_type") ?? "bearer";
  const type = hashParams.get("type") ?? queryParams.get("type") ?? null;
  const errorDescription =
    hashParams.get("error_description") ??
    queryParams.get("error_description") ??
    hashParams.get("error") ??
    queryParams.get("error");

  if (errorDescription) {
    clearUrlAuthParams();
    return { error: decodeURIComponent(errorDescription), type };
  }

  if (accessToken && refreshToken) {
    const session = storeSession({
      access_token: accessToken,
      refresh_token: refreshToken,
      expires_in: Number.isFinite(expiresIn) ? expiresIn : 0,
      token_type: tokenType
    });

    clearUrlAuthParams();
    return { session, type };
  }

  return null;
}

export async function clearSession() {
  const session = getStoredSession();
  const config = await getPublicConfig();

  if (session?.accessToken && config.supabaseUrl && config.supabaseAnonKey) {
    try {
      await fetch(`${config.supabaseUrl}/auth/v1/logout`, {
        method: "POST",
        headers: {
          apikey: config.supabaseAnonKey,
          Authorization: `Bearer ${session.accessToken}`
        }
      });
    } catch {
      // Ignore logout network errors.
    }
  }

  localStorage.removeItem(AUTH_STORAGE_KEY);
}

export async function getPublicConfig() {
  if (cachedConfig) {
    return cachedConfig;
  }

  const candidates = ["/api/public-config", "./api/public-config"];
  let lastError = null;

  for (const endpoint of candidates) {
    try {
      const response = await fetch(endpoint);
      if (!response.ok) {
        lastError = new Error(`Failed to load public config (${response.status})`);
        continue;
      }

      cachedConfig = await response.json();
      return cachedConfig;
    } catch (error) {
      lastError = error;
    }
  }

  throw lastError ?? new Error("Failed to load public config.");
}

export async function signUp(email, password, emailRedirectTo = null) {
  const config = await getPublicConfig();
  if (!config.supabaseUrl || !config.supabaseAnonKey) {
    throw new Error("Supabase public auth config is missing.");
  }

  const body = { email, password };
  if (emailRedirectTo) {
    body.options = { emailRedirectTo };
  }

  const response = await fetch(`${config.supabaseUrl}/auth/v1/signup`, {
    method: "POST",
    headers: {
      apikey: config.supabaseAnonKey,
      "Content-Type": "application/json"
    },
    body: JSON.stringify(body)
  });

  const data = await response.json();
  if (!response.ok) {
    throw new Error(data.msg || data.error_description || data.error || "Signup failed.");
  }

  if (data?.access_token && data?.refresh_token) {
    storeSession(data);
  }

  return data;
}

export async function sendPasswordReset(email, redirectTo) {
  const config = await getPublicConfig();
  if (!config.supabaseUrl || !config.supabaseAnonKey) {
    throw new Error("Supabase public auth config is missing.");
  }

  const body = { email };
  if (redirectTo) {
    body.options = { redirectTo };
  }

  const response = await fetch(`${config.supabaseUrl}/auth/v1/recover`, {
    method: "POST",
    headers: {
      apikey: config.supabaseAnonKey,
      "Content-Type": "application/json"
    },
    body: JSON.stringify(body)
  });

  const data = await response.json();
  if (!response.ok) {
    throw new Error(data.msg || data.error_description || data.error || "Failed to send reset email.");
  }

  return data;
}

export async function signIn(email, password) {
  const config = await getPublicConfig();
  if (!config.supabaseUrl || !config.supabaseAnonKey) {
    throw new Error("Supabase public auth config is missing.");
  }

  const response = await fetch(`${config.supabaseUrl}/auth/v1/token?grant_type=password`, {
    method: "POST",
    headers: {
      apikey: config.supabaseAnonKey,
      "Content-Type": "application/json"
    },
    body: JSON.stringify({ email, password })
  });

  const data = await response.json();
  if (!response.ok) {
    throw new Error(data.msg || data.error_description || data.error || "Login failed.");
  }

  return storeSession(data);
}

export async function fetchCurrentUser() {
  const session = getStoredSession();
  if (!session?.accessToken) {
    return null;
  }

  const config = await getPublicConfig();
  if (!config.supabaseUrl || !config.supabaseAnonKey) {
    return null;
  }

  const response = await fetch(`${config.supabaseUrl}/auth/v1/user`, {
    headers: {
      apikey: config.supabaseAnonKey,
      Authorization: `Bearer ${session.accessToken}`
    }
  });

  if (!response.ok) {
    if (response.status === 401) {
      localStorage.removeItem(AUTH_STORAGE_KEY);
      return null;
    }

    const message = await response.text();
    throw new Error(`Failed fetching user: ${message}`);
  }

  return response.json();
}

export async function updatePassword(newPassword) {
  const session = getStoredSession();
  if (!session?.accessToken) {
    throw new Error("You are not authenticated for password reset.");
  }

  const config = await getPublicConfig();
  if (!config.supabaseUrl || !config.supabaseAnonKey) {
    throw new Error("Supabase public auth config is missing.");
  }

  const response = await fetch(`${config.supabaseUrl}/auth/v1/user`, {
    method: "PUT",
    headers: {
      apikey: config.supabaseAnonKey,
      Authorization: `Bearer ${session.accessToken}`,
      "Content-Type": "application/json"
    },
    body: JSON.stringify({
      password: newPassword
    })
  });

  const data = await response.json();
  if (!response.ok) {
    throw new Error(data.msg || data.error_description || data.error || "Failed to update password.");
  }

  return data;
}
