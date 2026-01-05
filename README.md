# Popcorn — Natural Language Movie Recommender

Hi — I built Popcorn to let you describe the kind of movie you want in plain English (for example, "romantic comedies from the 90s") and get relevant recommendations with posters and where to watch them.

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

If you'd like, I can also help scan the git history for leaked secrets, set up a remote repository and push the code, or prepare a simple S3/CloudFront deployment script.
# Popcorn – Natural Language Movie Recommender

## Présentation
Application React/TypeScript qui transforme une description en langage naturel (ex : "Je recherche des comédies romantiques des années 90.") en recommandations de films, puis affiche les plateformes disponibles (watch providers) selon la région.

## Fonctionnalités
- Recommandation par langage naturel (règles/keywords) → TMDb search/discover
- Liste de résultats avec affiches
- Page détail film avec plateformes disponibles (stream / rent / buy)

## Setup
1) Installer

```bash
npm install
```

2) Configurer `.env`

Copier d'abord le fichier d'exemple puis renseigner vos variables localement (ne pas committer de fichiers `.env*`).

```bash
cp .env.example .env.local
```

```dotenv
REACT_APP_TMDB_API_KEY=YOUR_TMDB_V3_KEY
```

3) Lancer

```bash
npm start
```

## Notes
Les plateformes dépendent du pays/région (déduit via `navigator.language`, fallback `US`).
