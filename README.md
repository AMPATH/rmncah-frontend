# rmncah-frontend

The AMPATH RMNCAH platform frontend: one app for **MPDSR** (maternal and perinatal death
surveillance and response), **EmONC** mentorship, and platform administration (users and roles).

Built with React, TypeScript and Vite, using the IBM Carbon Design System.

## What runs where

| Part | Data from | Port |
| --- | --- | --- |
| This app (Vite dev server) | — | 5173 |
| MPDSR, sign-in, platform administration, and EmONC | [rmncah-backend](https://github.com/AMPATH/rmncah-backend) (NestJS + MySQL) | 3000 |

The backend is the source of truth for application data. MPDSR has no demo data and needs the backend running.

## Set up

1. Install Node.js 20.19+ or 22.12+ (what Vite needs).
2. Install packages: `npm install`
3. Copy the settings: `cp .env.example .env`. The defaults work for local development.
4. Start the backend (see its own README), so it answers on `http://localhost:3000/api`.

## Run

```bash
npm run dev
```

This starts the Vite development server at <http://localhost:5173>.

In development, Vite forwards the app's API calls:

- `/api` → the backend on port 3000
- `/backend` → the backend on port 3000, with the `/backend` prefix rewritten to `/api`

## Check your work

```bash
npm run lint        # code style
npx tsc -b --noEmit # types
npm test            # unit tests (Vitest)
npm run build       # production build
```

## Access

What each person sees comes from the backend: their roles, the places they work at and the
permissions those roles hold. Roles and their permissions are managed in platform administration
(`/platform`), open to System Administrators.
