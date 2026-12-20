# Ananda Lipies · আনন্দ লিপি

A bilingual (Bengali / English) digital literary journal by **Ananda Manna** — featuring poetry
(কবিতা), short stories (গল্প), novels (উপন্যাস), articles (প্রবন্ধ) and photography (আলোকচিত্র).

The project is a full-stack web application: a React single-page front end for readers plus an
Express + PostgreSQL REST API and a private admin dashboard for publishing content.

---

## Features

### For readers
- **Publication library** — Poetry, Stories, Novels and Articles, each with its own landing page.
- **Rich reading experience** — long-form content with headings, lists, tables, images, inline
  formatting, a table of contents and adjustable reader settings (theme).
- **Photography gallery** — a media gallery served from object storage.
- **Search** — submit-based quick search with cursor pagination.
- **Reviews** — readers can leave reviews; the site shows an approved rating.
- **SEO ready** — real, crawlable URLs (no hash routing), canonical tags, Open Graph / Twitter
  cards, JSON-LD structured data and a no-JavaScript fallback.

### For the author (admin dashboard)
- Email/password authentication with server-side, HttpOnly-cookie sessions.
- Create, edit and publish publications of any type.
- **Rich content editor** built on Plate, with **`.docx` and `.pdf` import** (the document is
  converted to the editor's document model).
- Media uploads (cover images, gallery photos) optimized server-side to WebP.
- Moderate reader reviews and manage sessions / account settings.

---

## Tech Stack

### Front end
| Area | Technology |
| --- | --- |
| Framework | [React 19](https://react.dev) |
| Build tool | [Vite 8](https://vite.dev) + `@vitejs/plugin-react` |
| Data fetching / caching | [TanStack Query v5](https://tanstack.com/query) |
| Rich-text editing | [Plate](https://platejs.org) (`platejs` + `@platejs/basic-nodes`, `basic-styles`, `list`, `table`) |
| Documents | `jszip` + `pdfjs-dist` for client-side `.docx` / `.pdf` import |
| Animation | `motion` |
| Routing | Small custom History-API router (real URLs, no dependency) |
| Linting | ESLint (flat config) |

### Back end
| Area | Technology |
| --- | --- |
| Runtime | [Node.js](https://nodejs.org) (>= 20), ES modules |
| Web framework | [Express 4](https://expressjs.com) |
| Database | [PostgreSQL](https://www.postgresql.org) (developed against [Neon](https://neon.tech)) via `pg` |
| Object storage | [Tigris](https://www.tigrisdata.com) (S3-compatible) via `@aws-sdk/client-s3` |
| Image processing | `sharp` |
| Auth | `bcryptjs` password hashing + database-backed sessions in an HttpOnly cookie |
| Validation | `zod` |
| Email | `@emailjs/nodejs` (OTP / password-reset codes) |
| Security & ops | `helmet`, `cors`, `compression`, `express-rate-limit`, `morgan`, `lru-cache` |
| Uploads | `multer` |

---

## Project Structure

```
literary-website/
├─ src/                     # React front end
│  ├─ components/           # UI: articles, stories, novels, poetry, photos, admin, shared…
│  ├─ pages/                # Route-level pages (one per URL section)
│  ├─ hooks/                # Data hooks (TanStack Query) + UI hooks
│  ├─ lib/                  # Router, API client, query client, docx converter
│  └─ assets/               # Images bundled with the front end
├─ public/                  # Static files served as-is (favicons, robots, sitemap…)
├─ server/                  # Express API + PostgreSQL backend
│  ├─ src/
│  │  ├─ config/            # Env, database pool, object-storage client
│  │  ├─ routes/            # Express routers (mounted under /api)
│  │  ├─ controllers/       # Request/response handling
│  │  ├─ services/          # Business logic
│  │  ├─ repositories/      # SQL data access
│  │  ├─ middlewares/       # Auth, validation, rate limiting, errors
│  │  └─ utils/             # Helpers (content mapping, dates, OTP, image…)
│  ├─ scripts/              # One-off CLI scripts (create admin, db setup)
│  └─ db/                   # Schema + seed
├─ .env                     # Local secrets — git-ignored, never committed
└─ package.json             # Front-end scripts and dependencies
```

---

## Getting Started

### Prerequisites
- Node.js 20 or newer
- A PostgreSQL database
- A Tigris (or other S3-compatible) account with a public and a private bucket

### 1. Install dependencies

```bash
# Front end (project root)
npm install

# API
npm --prefix server install
```

### 2. Configure environment variables

Create a `.env` file **in the project root** (it is git-ignored). The API loads this same file, so a
single `.env` configures both front end and back end.

Only the **names** are listed here — fill in your own values:

### 3. Set up the database

```bash
npm --prefix server run db:setup   # create the schema
npm --prefix server run db:seed    # optional: load seed data
```

Create an admin account for the dashboard:

```bash
npm --prefix server run admin:create
```

### 4. Run in development

```bash
npm run dev
```

This starts the API (`http://localhost:4000`) and the Vite dev server
(`http://localhost:5173`) together.

---

## Available Scripts

### Root (front end)
| Command | Description |
| --- | --- |
| `npm run dev` | Run the API and Vite dev server together |
| `npm run dev:web` | Vite dev server only |
| `npm run dev:api` | API only (`npm --prefix server run dev`) |
| `npm run build` | Production build to `dist/` |
| `npm run preview` | Preview the production build |
| `npm run lint` | Lint the project with ESLint |

### `server/` (API)
| Command | Description |
| --- | --- |
| `npm run dev` | Start the API with `--watch` |
| `npm start` | Start the API |
| `npm run admin:create` | Create an admin user |
| `npm run db:setup` | Create the database schema |
| `npm run db:seed` / `npm run seed` | Seed the database |

---

## API Overview

All endpoints are mounted under `/api` (plus a `/health` check):

| Base path | Purpose |
| --- | --- |
| `/api/publications` | Public publications, by type and by slug |
| `/api/media` | Gallery / media assets |
| `/api/reviews` | Reader reviews |
| `/api/otp` | One-time codes (email verification / password reset) |
| `/api/admin` | Admin authentication and content management (protected) |

---

## Security Notes

- **Secrets are never committed.** `.env` and all `.env.*` files are ignored by `.gitignore`;
  commit only placeholders, never real credentials or connection strings.
- Admin sessions are stored server-side and delivered in an **HttpOnly** cookie.
- The API applies `helmet`, CORS allow-listing, rate limiting and `zod` request validation.

---

## Author

**Ananda Manna** — Bengali author and poet, creator of *Ananda Lipies*.

> This repository contains the application code only. No production secrets or private data are
> included.
