import type { AuthUser } from "./types";

type SignupResult = { next: "confirm" | "done"; userConfirmed: boolean };

function inferDefaultAuthBase(): string {
  try {
    // 本機開發情境下（CRA dev server）優先使用相對路徑，讓 CRA 的 proxy 能正確轉發到後端。
    // 注意：當透過區域網路 IP（例如 http://192.168.x.x:3000）存取 UI 時，也要保留相對路徑，
    // 否則請求會繞過 CRA proxy 而直接發到 UI 的來源。
    const port = String(window.location.port || "");
    if (port === "3000") return "";

    const host = String(window.location.hostname || "").toLowerCase();
    const isLocal = host === "localhost" || host === "127.0.0.1" || host === "0.0.0.0";
    return isLocal ? "http://localhost:3001" : window.location.origin;
  } catch {
    return 'http://localhost:3001';
  }
}

function normalizeAuthBase(rawBase: string): string {
  const cleaned = String(rawBase || "").trim().replace(/\/+$/, "");
  try {
    const pageHost = String(window.location.hostname || "").trim();
    const pagePort = String(window.location.port || "").trim();
    const url = new URL(cleaned);

    // 若 UI 是透過 LAN 存取（例如 http://192.168.x.x:3000），但 env 仍指向 localhost:3001，
    // 則把目標改寫為目前的 hostname，讓手機或其他裝置也能正常連線。
    const isPageDev = pagePort === "3000";
    const isEnvLoopback = url.hostname === "localhost" || url.hostname === "127.0.0.1";
    const isPageLoopback = pageHost === "localhost" || pageHost === "127.0.0.1" || pageHost === "0.0.0.0";
    if (isPageDev && isEnvLoopback && !isPageLoopback && pageHost) {
      url.hostname = pageHost;
      url.port = "3001";
      return url.toString().replace(/\/+$/, "");
    }
  } catch {
    // 忽略錯誤，回退使用已清理的值
  }
  return cleaned;
}

const inferredBase = inferDefaultAuthBase();
// 在 CRA 的開發環境（port 3000）時，inferredBase 會刻意為空字串（表示相對路徑）。
// 把它視為明確設定，不要再回退去讀取環境變數。
const rawBase = inferredBase === "" ? "" : (process.env.REACT_APP_AUTH_API_BASE || inferredBase);
const base = normalizeAuthBase(rawBase);

async function api<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`${base}${path}`, {
    ...init,
    headers: {
      Accept: "application/json",
      "Content-Type": "application/json",
      ...(init?.headers || {}),
    },
    credentials: "include",
  });

  const text = await res.text().catch(() => "");
  const contentType = res.headers.get("content-type") || "";

  let json: any = {};
  if (text) {
    try {
      json = JSON.parse(text);
    } catch {
      const snippet = text.slice(0, 160).replace(/\s+/g, " ").trim();
      const hint = snippet.startsWith("<!DOCTYPE") || snippet.startsWith("<html") ? "(看起來像 HTML；可能打到前端 dev server 或 404)" : "";

      // If server didn't return JSON, surface a useful error instead of "Unexpected token '<'".
      throw new Error(
        `Auth API 回傳非 JSON：HTTP ${res.status} ${res.statusText} ${hint}. ` +
          `REACT_APP_AUTH_API_BASE=${base}. content-type=${contentType || "(none)"}. ` +
          `body="${snippet}"`
      );
    }
  }

  if (!res.ok) {
    const msg = String(json?.error || res.statusText || "Request failed");
    throw new Error(msg);
  }

  return json as T;
}

export async function apiMe(): Promise<AuthUser> {
  const out = await api<{ ok: true; user: AuthUser }>("/auth/me", { method: "GET" });
  return out.user;
}

export async function apiRefresh(): Promise<AuthUser> {
  const out = await api<{ ok: true; user: AuthUser }>("/auth/refresh", { method: "POST", body: "{}" });
  return out.user;
}

export async function apiLogin(email: string, password: string): Promise<AuthUser> {
  const out = await api<{ ok: true; user: AuthUser }>("/auth/login", {
    method: "POST",
    body: JSON.stringify({ email, password }),
  });
  return out.user;
}

export async function apiSignup(email: string, password: string): Promise<SignupResult> {
  const out = await api<{ ok: true; next: "confirm" | "done"; userConfirmed: boolean }>("/auth/signup", {
    method: "POST",
    body: JSON.stringify({ email, password }),
  });
  return { next: out.next, userConfirmed: out.userConfirmed };
}

export async function apiConfirm(email: string, code: string): Promise<void> {
  await api<{ ok: true }>("/auth/confirm", {
    method: "POST",
    body: JSON.stringify({ email, code }),
  });
}

export async function apiLogout(): Promise<void> {
  await api<{ ok: true }>("/auth/logout", { method: "POST", body: "{}" });
}
