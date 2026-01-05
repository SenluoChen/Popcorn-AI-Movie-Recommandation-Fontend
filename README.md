# Popcorn - Natural Language Movie Recommender

I built Popcorn to let you describe the kind of movie you want in plain English (for example, "romantic comedies from the 90s") and get relevant recommendations with posters and where to watch them.

What it does

- Converts natural-language queries into TMDb-based recommendations
- Shows results with posters and basic metadata
- Provides movie detail pages with available streaming/rental/purchase providers by region

Quick start (local development)

1. Install dependencies

```bash
npm install
```

2. Set up environment variables

Copy the example env file and add your keys locally. Don't commit any `.env*` files.

```bash
cp .env.example .env.local
```

Add your TMDb key to `.env.local`:

```env
REACT_APP_TMDB_API_KEY=YOUR_TMDB_V3_KEY
```

3. Run the app

- Start the mock backend (development):

```bash
npm run mock:server
```

- Start the frontend dev server:

```bash
npm start
```

- Or start both together for convenience:

```bash
npm run dev:mock
```

Build for production

```bash
npm run build
```

Notes

- The project includes a simple mock backend at `mock-backend/` that implements auth and favorites for local testing.
- During development the CRA dev server proxies requests to `http://localhost:3001` (see `package.json` > `proxy`).
- `.env*` files are listed in `.gitignore`. If you discover any secrets already committed, remove them from the git history before pushing.

Where to look

- App source: `src/`
- Mock backend: `mock-backend/server.js`
- CI config: `.github/workflows/ci.yml`
