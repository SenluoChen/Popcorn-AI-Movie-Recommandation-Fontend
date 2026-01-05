type PlotsJson = {
  generatedAt?: string;
  byImdbId?: Record<string, string>;
};

let plotsPromise: Promise<Map<string, string>> | null = null;

type ParsedPlots = {
  data: PlotsJson;
  map: Map<string, string>;
  etag?: string;
};

let parsedPlotsPromise: Promise<ParsedPlots> | null = null;

type PlotRow = { imdbId: string; plot: string };
type MetaRow = {
  key: string;
  generatedAt?: string;
  etag?: string;
  cachedAt?: number;
};

const DB_NAME = "popcorn-cache";
const DB_VERSION = 1;
const STORE_PLOTS = "plots";
const STORE_META = "meta";
const META_KEY = "plots_by_imdb";

let dbPromise: Promise<IDBDatabase> | null = null;
let ensureIndexPromise: Promise<void> | null = null;

function isBrowser(): boolean {
  return typeof window !== "undefined" && typeof indexedDB !== "undefined";
}

function openDb(): Promise<IDBDatabase> {
  if (!isBrowser()) return Promise.reject(new Error("IndexedDB not available"));
  if (dbPromise) return dbPromise;

  dbPromise = new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_PLOTS)) {
        db.createObjectStore(STORE_PLOTS, { keyPath: "imdbId" });
      }
      if (!db.objectStoreNames.contains(STORE_META)) {
        db.createObjectStore(STORE_META, { keyPath: "key" });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error || new Error("Failed to open IndexedDB"));
  });

  return dbPromise;
}

function idbRequestToPromise<T = any>(req: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error || new Error("IndexedDB request failed"));
  });
}

async function setMeta(next: MetaRow): Promise<void> {
  if (!isBrowser()) return;
  try {
    const db = await openDb();
    const tx = db.transaction(STORE_META, "readwrite");
    const store = tx.objectStore(STORE_META);
    store.put(next);
    await new Promise<void>((resolve, reject) => {
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error || new Error("IndexedDB transaction failed"));
      tx.onabort = () => reject(tx.error || new Error("IndexedDB transaction aborted"));
    });
  } catch {
    // 忽略錯誤
  }
}

async function getPlotFromDb(imdbId: string): Promise<string> {
  if (!isBrowser()) return "";
  try {
    const db = await openDb();
    const tx = db.transaction(STORE_PLOTS, "readonly");
    const store = tx.objectStore(STORE_PLOTS);
    const row = await idbRequestToPromise<PlotRow | undefined>(store.get(imdbId) as any);
    return row && row.plot ? String(row.plot) : "";
  } catch {
    return "";
  }
}

async function hasAnyPlots(): Promise<boolean> {
  if (!isBrowser()) return false;
  try {
    const db = await openDb();
    const tx = db.transaction(STORE_PLOTS, "readonly");
    const store = tx.objectStore(STORE_PLOTS);
    const c = await idbRequestToPromise<number>(store.count());
    return c > 0;
  } catch {
    return false;
  }
}

function parsePlotsJson(data: PlotsJson): Map<string, string> {
  const byImdbId =
    data && typeof data === "object" && data.byImdbId && typeof data.byImdbId === "object" ? data.byImdbId : {};
  const out = new Map<string, string>();
  for (const [k, v] of Object.entries(byImdbId)) {
    const imdbId = String(k || "").trim();
    if (!/^tt\d+$/i.test(imdbId)) continue;
    const plot = String(v || "").trim();
    if (!plot) continue;
    out.set(imdbId, plot);
  }
  return out;
}

async function fetchPlotsJsonParsed(): Promise<ParsedPlots> {
  if (parsedPlotsPromise) return parsedPlotsPromise;

  parsedPlotsPromise = (async () => {
    const resp = await fetch("/plots_by_imdb.json", { cache: "force-cache" });
    const etag = String(resp.headers.get("etag") || "").trim() || undefined;
    if (!resp.ok) return { data: {}, map: new Map(), etag };
    const data: PlotsJson = await resp.json().catch(() => ({} as any));
    const map = parsePlotsJson(data);
    return { data, map, etag };
  })();

  return parsedPlotsPromise;
}

async function writePlotsToDb(map: Map<string, string>): Promise<void> {
  if (!isBrowser()) return;
  if (!map.size) return;

  const db = await openDb();
  const entries = Array.from(map.entries());
  const BATCH = 500;

  for (let i = 0; i < entries.length; i += BATCH) {
    const chunk = entries.slice(i, i + BATCH);
    const tx = db.transaction(STORE_PLOTS, "readwrite");
    const store = tx.objectStore(STORE_PLOTS);
    for (const [imdbId, plot] of chunk) {
      store.put({ imdbId, plot } as PlotRow);
    }
    await new Promise<void>((resolve, reject) => {
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error || new Error("IndexedDB transaction failed"));
      tx.onabort = () => reject(tx.error || new Error("IndexedDB transaction aborted"));
    });
    // 暫讓出執行緒以維持大量資料處理時的 UI 響應性
    await new Promise<void>((r) => setTimeout(r, 0));
  }
}

async function ensurePlotsIndexCached(): Promise<void> {
  if (!isBrowser()) return;
  if (ensureIndexPromise) return ensureIndexPromise;

  ensureIndexPromise = (async () => {
    const already = await hasAnyPlots();
    if (already) return;

    // 首次填充：抓取並解析一次，然後快取到 IndexedDB
    const parsed = await fetchPlotsJsonParsed().catch(() => ({ data: {}, map: new Map(), etag: undefined } as ParsedPlots));
    if (!parsed.map.size) return;

    await writePlotsToDb(parsed.map);
    await setMeta({
      key: META_KEY,
      generatedAt: String(parsed.data?.generatedAt || "").trim() || undefined,
      etag: parsed.etag,
      cachedAt: Date.now(),
    });
    })().finally(() => {
    // 讓未來需要時可以再次執行更新邏輯
    ensureIndexPromise = null;
  });

  return ensureIndexPromise;
}

// 在 app 啟動時呼叫一次（非同步）以減少第一次載入劇情時的延遲。
export function warmPlotsCacheInBackground(): void {
  if (!isBrowser()) return;
  try {
    // 若支援，利用空閒時間執行以降低對主執行緒的影響
    const ric = (window as any).requestIdleCallback as undefined | ((cb: () => void, opts?: any) => any);
    if (typeof ric === "function") {
      ric(() => {
        ensurePlotsIndexCached().catch(() => void 0);
      }, { timeout: 1500 });
      return;
    }
  } catch {
    // ignore
  }

  // 備援：下一個事件循環再執行
  setTimeout(() => {
    ensurePlotsIndexCached().catch(() => void 0);
  }, 0);
}

// 頁面最佳實務：取得單一 imdbId 的劇情（快速路徑，避免載入完整資料）
export async function getPlotByImdbId(imdbId: string): Promise<string> {
  const id = String(imdbId || "").trim();
  if (!/^tt\d+$/i.test(id)) return "";

  // 1) 先嘗試從 IndexedDB 讀取
  const cached = await getPlotFromDb(id);
  if (cached) return cached;

  // 2) 快速路徑：解析一次 JSON 並回傳結果，不用等完整 IndexedDB 填充完成（那可能較慢）
  try {
    const parsed = await fetchPlotsJsonParsed();
    const plot = String(parsed.map.get(id) || "").trim();
    if (plot) {
      // 背景啟動快取（不阻塞 UI）
      ensurePlotsIndexCached().catch(() => void 0);
      return plot;
    }
  } catch {
    // ignore
  }

  // 3) 最後手段：確保快取已建立並嘗試重讀
  try {
    ensurePlotsIndexCached().catch(() => void 0);
  } catch {
    // ignore
  }
  return "";
}

export async function loadPlotsByImdbId(): Promise<Map<string, string>> {
  if (plotsPromise) return plotsPromise;

  plotsPromise = (async () => {
    try {
      // 優先使用 IndexedDB（若可用），避免重複網路請求與 JSON.parse
      if (isBrowser()) {
        try {
          await ensurePlotsIndexCached();
          const db = await openDb();
          const tx = db.transaction(STORE_PLOTS, "readonly");
          const store = tx.objectStore(STORE_PLOTS);
          const out = new Map<string, string>();

          await new Promise<void>((resolve, reject) => {
            const req = store.openCursor();
            req.onsuccess = () => {
              const cursor = req.result;
              if (!cursor) return resolve();
              const row = cursor.value as PlotRow;
              if (row && row.imdbId && row.plot) out.set(String(row.imdbId), String(row.plot));
              cursor.continue();
            };
            req.onerror = () => reject(req.error || new Error("IndexedDB cursor failed"));
          });

          return out;
        } catch {
          // 若失敗則回退到網路載入
        }
      }

      const resp = await fetch("/plots_by_imdb.json", { cache: "force-cache" });
      if (!resp.ok) return new Map();
      const data: PlotsJson = await resp.json().catch(() => ({} as any));
      return parsePlotsJson(data);
    } catch {
      return new Map();
    }
  })();

  return plotsPromise;
}
