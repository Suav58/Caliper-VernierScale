# Design Document – Segment Division to GPS Positioning

## 1. Overview
A series of separate projects combining into a holistic understanding of development of human thought. Sharing of graphics and design approaches allows smooth transition from statge to stage.  Stress on user autonomy; staying in control of progress.
The projects starts from an Euclidean/straight edge&compass division of a segment into uneven parts. It builds into a Vernier scale and caliper, showing as the next builds on the former.  Subsequent episodes show how laser range finder and exact GPS positioning are connected. The project is interactive.  It demands and controls user's focus.

## 2. Goals / Non‑Goals
- **Goals**  
  - Fast development startup (Vite HMR)  
  - Type safety across the whole codebase  
  - Registration of progress and diffiuculties individually and across statistically assessed user profiles.
- **Non‑Goals**  
  - Server‑side rendering (?)  
  - Backend logic (?)  

## 3. Tech Stack
- **Build tool**: Vite – chosen for instant server start, fast HMR, and simple production builds.  
- **Language**: TypeScript – strict mode enabled (`strict: true`).  
- **UI framework** (?): React 18 / Vue 3 / Svelte / none.  
- **Other notable dependencies**: [e.g. Zustand for state, TanStack Query for data fetching, Vitest for testing].

## 4. Project Structure [proposed]
project-root/
├── src/
│ ├── components/ # reusable UI pieces (if applicable)
│ ├── hooks/ # custom hooks / composables
│ ├── services/ # API clients, business logic
│ ├── types/ # shared TS interfaces, enums
│ ├── utils/ # helpers
│ ├── main.ts # entry point
│ └── vite-env.d.ts # Vite client types
├── public/ # static assets
├── index.html # Vite entry HTML
├── vite.config.ts
├── tsconfig.json
└── DESIGN.md

*Explain the purpose of key folders – e.g. `services/` holds all external API communication.*

## 5. Build & Development with Vite
- **Dev server**: `npm run dev` → Vite serves on `http://localhost:5173` with HMR.  
- **Production build**: `npm run build` → outputs to `dist/` with code splitting and asset hashing.  
- **Environment variables**: prefixed with `VITE_` (e.g. `VITE_API_URL`). Loaded via `import.meta.env`.  
- **Vite config highlights** (if any):  
  - Path alias: `@` → `src/`  
  - Proxy for API during development: `/api` → `http://localhost:3000`  
  - Plugins: `@vitejs/plugin-react` (or `vue`, `svelte`), `vite-tsconfig-paths`

## 6. TypeScript Configuration
- `tsconfig.json` extends `vite/tsconfigs` or uses `"module": "ESNext"`.  
- **Strictness**: `"strict": true`, `"noUnusedLocals": true`, `"noUnusedParameters": true`.  
- **Path mapping**: mirrors the Vite alias (e.g. `"paths": { "@/*": ["./src/*"] }`).  
- Type sharing: Global types in `src/types/`. For React, component props are always typed.

## 7. State & Data Flow
- **Local UI state** – `useState` / `ref` / signals.  
- **Shared/global state** – [describe: e.g. Zustand store, React Context, Vue Pinia].  
- **Server state** – [e.g. TanStack Query with automatic caching].  
- **API client** – a single `api.ts` module using `fetch` (or axios) with typed responses.

## 8. Styling Approach
- **Method**: CSS Modules (`.module.css`) or Tailwind or plain CSS.  
- **Why**: [e.g. CSS Modules for scoped, collision‑free styles; Tailwind for rapid development].  
- **Global styles**: `src/index.css` imported in `main.ts`.

## 9. Testing Strategy
- **Unit / integration** – Vitest (because it’s Vite‑native).  
  - Tests live next to implementation: `Component.test.tsx` or in `__tests__/`.  
  - Run with `npm run test`.  
- **E2E** – Playwright or Cypress (if needed).  
- **Coverage** – enabled via `vitest --coverage`.

## 10. Performance Considerations
- **Code splitting**: Vite automatically splits dynamic imports (`import(…)`).  
- **Lazy loading** – route‑based or component‑based (e.g. `React.lazy` + Suspense).  
- **Asset optimisation**: Vite inlines small assets; larger ones are copied with a hash.  
- **Bundle analysis**: `npm run build -- --watch` and use `rollup-plugin-visualizer`.

## 11. Deployment
- **Build command**: `npm run build`  
- **Output folder**: `dist/`  
- **Hosting**: [e.g. Netlify, Vercel, GitHub Pages, AWS S3]  
- **Important**: All routing must fallback to `index.html` (SPA behaviour) – configure on the hosting side.

## 12. Open Questions / Future Work
- [e.g. Add PWA support via `vite-plugin-pwa`]  
- [e.g. Move API client to a separate worker]

