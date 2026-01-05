const express = require('express');
const cors = require('cors');

const app = express();

app.use(express.json({ limit: '1mb' }));

// 支援有無 CRA proxy 的情境均可執行。
app.use(
  cors({
    origin: (origin, cb) => {
      // 允許同來源或伺服器間的呼叫（沒有 Origin 標頭的情況）
      if (!origin) return cb(null, true);

      // 支援 CRA dev server 的來源（localhost/127.0.0.1）與常見的 LAN IP 範圍。
      // 在比對前先將 origin 正規化（移除尾端斜線）。
      const normalized = String(origin).replace(/\/+$/, "");

      const allowed = [
        /^http:\/\/(localhost|127\.0\.0\.1|0\.0\.0\.0):3000$/,
        /^http:\/\/localhost:3001$/,
        /^http:\/\/192\.168\.\d{1,3}\.\d{1,3}:3000$/,
        /^http:\/\/10\.\d{1,3}\.\d{1,3}\.\d{1,3}:3000$/,
        /^http:\/\/172\.(1[6-9]|2\d|3[0-1])\.\d{1,3}\.\d{1,3}:3000$/,
      ];

      const ok = allowed.some((re) => re.test(normalized));
      return cb(ok ? null : new Error(`CORS blocked origin: ${origin}`), ok);
    },
    credentials: true,
  })
);

function parseCookies(req) {
  const header = req.headers.cookie || '';
  const out = {};
  header.split(';').forEach((part) => {
    const [k, ...rest] = part.trim().split('=');
    if (!k) return;
    out[k] = decodeURIComponent(rest.join('=') || '');
  });
  return out;
}

function setCookie(res, name, value, opts = {}) {
  const parts = [`${name}=${encodeURIComponent(value)}`];
  parts.push('Path=/');
  parts.push('HttpOnly');
  parts.push('SameSite=Lax');
  if (opts.maxAge === 0) {
    parts.push('Max-Age=0');
  } else if (typeof opts.maxAge === 'number') {
    parts.push(`Max-Age=${opts.maxAge}`);
  }
  res.setHeader('Set-Cookie', parts.join('; '));
}

const sessions = new Map();
const users = new Map();

function randomId() {
  return Math.random().toString(36).slice(2) + Math.random().toString(36).slice(2);
}

function getSession(req) {
  const cookies = parseCookies(req);
  const sid = cookies.sid;
  if (!sid) return null;
  return sessions.get(sid) || null;
}

function requireUser(req, res) {
  const sess = getSession(req);
  if (!sess?.email) {
    res.status(401).json({ error: 'Not logged in' });
    return null;
  }
  const user = users.get(sess.email);
  if (!user) {
    res.status(401).json({ error: 'Not logged in' });
    return null;
  }
  return user;
}

function publicUser(user) {
  return {
    email: user.email,
  };
}

app.get('/health', (req, res) => {
  res.json({ ok: true });
});

// ---- Auth ----
app.get('/auth/me', (req, res) => {
  const user = requireUser(req, res);
  if (!user) return;
  res.json({ ok: true, user: publicUser(user) });
});

app.post('/auth/refresh', (req, res) => {
  const user = requireUser(req, res);
  if (!user) return;
  res.json({ ok: true, user: publicUser(user) });
});

app.post('/auth/login', (req, res) => {
  const { email, password } = req.body || {};
  if (!email || !password) return res.status(400).json({ error: 'Missing email/password' });

  const existing = users.get(String(email));
  if (!existing) return res.status(401).json({ error: 'User not found (mock backend)' });
  if (!existing.confirmed) return res.status(401).json({ error: 'User not confirmed (mock backend)' });

  const sid = randomId();
  sessions.set(sid, { email: existing.email, createdAt: Date.now() });
  setCookie(res, 'sid', sid, { maxAge: 60 * 60 * 24 * 7 });

  res.json({ ok: true, user: publicUser(existing) });
});

app.post('/auth/signup', (req, res) => {
  const { email, password } = req.body || {};
  if (!email || !password) return res.status(400).json({ error: 'Missing email/password' });

  const e = String(email);
  if (!users.has(e)) {
    users.set(e, { email: e, confirmed: false, favorites: [] });
  }

  // 模擬一個確認步驟以符合前端型別（frontend expectations）。
  res.json({ ok: true, next: 'confirm', userConfirmed: false });
});

app.post('/auth/confirm', (req, res) => {
  const { email, code } = req.body || {};
  if (!email || !code) return res.status(400).json({ error: 'Missing email/code' });

  const e = String(email);
  const user = users.get(e);
  if (!user) return res.status(404).json({ error: 'User not found' });

  // 在 mock 後端接受任何確認碼（測試用）。
  user.confirmed = true;

  const sid = randomId();
  sessions.set(sid, { email: user.email, createdAt: Date.now() });
  setCookie(res, 'sid', sid, { maxAge: 60 * 60 * 24 * 7 });

  res.json({ ok: true });
});

app.post('/auth/logout', (req, res) => {
  const sess = getSession(req);
  if (sess) {
    const cookies = parseCookies(req);
    if (cookies.sid) sessions.delete(cookies.sid);
  }
  setCookie(res, 'sid', '', { maxAge: 0 });
  res.json({ ok: true });
});

// 提供 /auth 根路徑的友善回應，避免直接呼叫 /auth/ 時出現 404
app.get(['/auth', '/auth/'], (req, res) => {
  res.json({
    ok: true,
    message: 'Mock auth root. Available endpoints are listed below.',
    endpoints: [
      '/auth/me (GET)',
      '/auth/login (POST)',
      '/auth/signup (POST)',
      '/auth/confirm (POST)',
      '/auth/logout (POST)'
    ]
  });
});

// ---- Favorites ----
app.get('/favorites', (req, res) => {
  const user = requireUser(req, res);
  if (!user) return;

  res.json({ ok: true, items: user.favorites || [] });
});

app.post('/favorites/toggle', (req, res) => {
  const user = requireUser(req, res);
  if (!user) return;

  const movie = req.body || {};
  const tmdbId = Number(movie.tmdbId);
  if (!Number.isFinite(tmdbId)) return res.status(400).json({ error: 'Invalid tmdbId' });

  user.favorites = Array.isArray(user.favorites) ? user.favorites : [];
  const idx = user.favorites.findIndex((m) => Number(m.tmdbId) === tmdbId);
  if (idx >= 0) {
    user.favorites.splice(idx, 1);
  } else {
    user.favorites.push({
      tmdbId,
      title: String(movie.title || ''),
      year: movie.year ? String(movie.year) : undefined,
      posterUrl: movie.posterUrl ? String(movie.posterUrl) : undefined,
    });
  }

  res.json({ ok: true, items: user.favorites });
});

const port = Number(process.env.PORT || 3001);
app.listen(port, () => {
  console.log(`[mock-backend] listening on http://localhost:${port}`);
});
