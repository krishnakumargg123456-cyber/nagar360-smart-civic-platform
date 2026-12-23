# NAGAR360 – Intelligent Spatial Infrastructure for Smarter Cities

A complete, responsive Smart City management platform built around **Patna, Bihar** featuring a pixel-accurate public homepage, secure role-based login, and connected **Admin**, **Citizen**, and **Field Team** dashboards.

## Key Modules
- **Public Homepage**: Patna aerial hero, five feature cards, interactive GIS dashboard preview, five-step workflow, demo walkthrough modal, and footer.
- **Main Admin Dashboard**: Sparkline KPIs, interactive Patna GIS map (Street/Satellite), priority insights, activity feed, trend charts, waste donut, and role panel switcher.
- **Smart GIS Map**: Ward boundaries (polygons), drainage/road corridors, hotspot zones, waste bins, civic issue pins, and landmark search.
- **Civic Issues Management**: Photo upload, auto GPS capture, complaint ID tracking (`NGR-2026-XXXX`), 5-step tracker, department/staff assignment, status workflow, and citizen ratings.
- **Waste Management**: Fleet tracking (`BR-01` vehicles), dispatch controls, waste map with hotspots, collection trends, and missed pickup reporting.
- **Mobility & Infrastructure**: Roads, bridges, drainage, streetlights, traffic insights, and ward statistics.
- **Reports & Analytics**: Multi-timeframe charts, hotspot map, key insights, CSV/Excel exports, and printable PDF reports.
- **Project Management**: Budget tracking, milestone timelines, filterable table, add project modal, and interactive progress updates.
- **Field Team Operations**: Staff directory, GPS map, task assignment, attendance check-in, and before/after evidence upload.
- **Notifications & Alerts**: Severity filtering, live alert map, emergency broadcast, scheduling, and CSV alert export.
- **Settings & Help Support**: Light/Dark Mode toggle, map style, language, JSON backup export, FAQs, and Live Support Chat.

## Running Locally
```bash
npm install
npm run dev
```
The Express server and React frontend run together on `http://localhost:3000`.

## Database & Demo Data
By default, the app persists illustrative Patna pilot records in `data/nagar360-store.json` via the Express REST API (`/api/*`). Complete production PostgreSQL + PostGIS schema and seed SQL files are included at:
- `database/schema.sql`
- `database/seed.sql`

## Authentication & Security
- Passwords are hashed on the server using `scrypt` with per-user random salts.
- Session tokens are HMAC-signed Bearer tokens held strictly in JS memory.
- First-run Admin initialization is available on the Login page (`Setup Admin`) or via the `ADMIN_PASSCODE` environment variable.
- Interactive **Demo Mode** lets evaluators preview Admin, Citizen, and Field Team dashboards immediately using clearly labeled illustrative data.
