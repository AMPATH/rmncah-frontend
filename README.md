# rmncah-frontend

The AMPATH RMNCAH platform frontend: one app for **MPDSR** (maternal and perinatal death
surveillance and response), **EmONC** mentorship, and platform administration (users and roles).

Built with React, TypeScript and Vite, using the IBM Carbon Design System.

## What runs where

| Part | Data from | Port |
| --- | --- | --- |
| This app (Vite dev server) | — | 5173 |
| MPDSR, sign-in, platform administration | [rmncah-backend](https://github.com/AMPATH/rmncah-backend) (NestJS + MySQL) | 3000 |
| EmONC and site assessments | Local JSON server (`emoncdb.json`, `site-assessments.json`) | 3001 |

MPDSR has no demo data: it needs the backend running.

## Set up

1. Install Node.js 20.19+ or 22.12+ (what Vite needs).
2. Install packages: `npm install`
3. Copy the settings: `cp .env.example .env`. The defaults work for local development.
4. Start the backend (see its own README), so it answers on `http://localhost:3000/api`.

## Run

```bash
npm run dev
```

This starts the app on <http://localhost:5173> and the EmONC JSON server on port 3001 together.
To run them separately: `npm run dev:web` (app only) and `npm run api` (JSON server only).

In development, Vite forwards the app's API calls:

- `/api` and `/backend` → the backend on port 3000
- `/emonc-api` and `/assessment-api` → the JSON server on port 3001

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
