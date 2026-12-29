# ctv-ad-inspector

Troubleshooting and analytics toolkit for video ads on CTV/OTT streaming.

This portfolio project shows how a Technical Solutions Engineer inspects ad
tags, explains failures in plain English, and turns playback events into
delivery metrics. It uses only public sample tags and synthetic data.

## Problem

Streaming publishers often cannot tell why a video ad failed. The tag may
redirect through several servers, return empty XML, point at a creative a TV
cannot play, or skip the tracking pixels that prove an impression happened.
This toolkit is meant to make that path visible.

## Stack

| Area | Choice |
| --- | --- |
| Web | Next.js, TypeScript, Tailwind |
| API | Node.js, TypeScript, Express |
| Analytics | Python 3.11, pandas, Jupyter |
| Database | PostgreSQL 16 (Docker Compose) |
| XML | fast-xml-parser |
| Player | Video.js + videojs-ima |
| Tests | Vitest, pytest |
| CI | GitHub Actions |
| Lint | ESLint, Prettier, ruff |

## Repository layout

```
web/         Next.js UI
api/         Express API
analytics/   Python analysis and notebooks
db/          PostgreSQL init scripts and migrations
docs/        VAST primer and troubleshooting notes
```

## Run locally

Requirements: Node.js 22, Python 3.11, Docker.

```bash
cp .env.example .env
make install
make test
docker compose up --build
```

Then open:

- Web: http://localhost:3000
- API health: http://localhost:4000/health
- Inspect a tag: `POST http://localhost:4000/inspect`
- Inspector UI: http://localhost:3000/inspect
- Player test bench: http://localhost:3000/player
- Event ingest: `POST http://localhost:4000/events`
- SSAI demo: http://localhost:3000/ssai
- SSAI stitch: `POST http://localhost:4000/ssai/stitch`
- Delivery dashboard: http://localhost:3000/dashboard

Seed **SYNTHETIC** delivery events after Postgres is up:

```bash
make migrate
make seed
```

The seed writes about 50,000 generated ad events. Every seeded row is labeled
`source = SYNTHETIC` in `sessions` and `ad_events`. Do not mix this set with
real advertiser logs.

See [docs/vast-primer.md](docs/vast-primer.md) for VAST, VMAP, wrappers, SSAI,
and error codes. The EDA notebook is `analytics/delivery_eda.ipynb`.

Useful commands:

```bash
make lint
make test
make up
make down
```

## Milestones

1. Repo scaffold
2. VAST/VMAP inspector API
3. Inspector UI
4. Player test bench
5. Simplified SSAI demo
6. Delivery analytics (SYNTHETIC events, SQL views, dashboard, EDA)
7. Docs and polish

## Data policy

Use only public sample ad tags and clearly labeled synthetic event data.
Seeded playback rows use `source = SYNTHETIC` in Postgres and the same label
in the dashboard, notebook, and this README. Do not load real advertiser data
into this project.
