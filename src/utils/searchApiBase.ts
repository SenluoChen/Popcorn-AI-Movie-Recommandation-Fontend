export function getSearchApiBaseUrl(): string {
  const raw =
    process.env.REACT_APP_RELIVRE_API_URL ||
    process.env.REACT_APP_API_URL ||
    "";

  const base = String(raw).trim();
  if (base) return base.endsWith("/") ? base : `${base}/`;

  // 當沒有設定環境變數時的預設行為：
  // - 本機開發：semantic search API 通常在 :3002
  // - 佈署環境：使用同來源（same-origin），以便 CloudFront 的 /search* 行為正常
  try {
    const host = String(window.location.hostname || "").toLowerCase();
    const isLocal = host === "localhost" || host === "127.0.0.1" || host === "0.0.0.0";
    if (isLocal) return "http://localhost:3002/";

    const origin = String(window.location.origin || "").trim();
    if (!origin) return "/";
    return origin.endsWith("/") ? origin : `${origin}/`;
  } catch {
    return "/";
  }
}
