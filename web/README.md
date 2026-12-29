# ASMR.ONE Studio Web Frontend

React + TypeScript + Vite client served statically by FastAPI (`server/main_server.py`) at `http://127.0.0.1:8000`.

## Development

```bash
cd web
npm ci
npm run dev      # Vite dev server with /api and /ws proxy to 127.0.0.1:8000
```

## Checks & Production Build

```bash
npm run lint     # Oxlint across web/src
npm test         # Vitest unit tests
npm run build    # TypeScript (tsc -b) + Vite bundle -> web/dist/
```

Production HTML (`index.html`) is served with `Cache-Control: no-store, no-cache, must-revalidate` so new builds load on first visit without manual refreshes, while hashed bundles under `web/dist/assets/` are cached as `immutable`.
