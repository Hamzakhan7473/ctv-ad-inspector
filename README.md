# ctv-ad-inspector

[![CI](https://github.com/Hamzakhan7473/ctv-ad-inspector/actions/workflows/ci.yml/badge.svg)](https://github.com/Hamzakhan7473/ctv-ad-inspector/actions/workflows/ci.yml)

Troubleshooting and analytics toolkit for video ads on CTV/OTT streaming.

## Problem

Streaming publishers often cannot tell why a TV ad failed. The tag may redirect
through several servers, return empty XML, point at a creative a television
cannot play, skip the tracking pixels that prove an impression happened, or
break an HLS playlist when ads are stitched on the server. This project makes
that path visible: inspect a VAST or VMAP tag, play a sample break, stitch a
simplified SSAI playlist, and chart delivery metrics from labeled synthetic
events.

## Architecture

```mermaid
flowchart LR
  subgraph ui [Next.js UI]
    Inspect["/inspect"]
    Player["/player"]
    Ssai["/ssai"]
    Dash["/dashboard"]
  end

  subgraph api [Express API]
    Inspector[VAST/VMAP inspector]
    Events[Event ingest]
    Stitch[SSAI stitch and validate]
    Analytics[Analytics queries]
  end

  Db[(PostgreSQL)]
  Seed[Python SYNTHETIC seed]
  Notebook[EDA notebook]

  Inspect --> Inspector
  Player --> Events
  Ssai --> Stitch
  Dash --> Analytics
  Events --> Db
  Seed --> Db
  Analytics --> Db
  Notebook --> Db
```

The inspector fetches a tag, follows wrappers, and applies the validation
rules below. The player records ad lifecycle events. The dashboard reads SQL
views over those events.

## Features

- VAST/VMAP inspector with wrapper tracing, hop timing, and plain-English findings
- Built-in examples for a valid tag, no fill, and a broken wrapper
- Player test bench for pre-roll, skippable, VMAP mid-roll, post-roll, and error tags
- Event pipeline that stores ad lifecycle events in Postgres
- Simplified SSAI demo that inserts an ad pod on HLS segment boundaries
- Delivery dashboard for fill, impression, completion, errors, quartiles, and latency
- Python seed and EDA notebook over **SYNTHETIC** playback events

## Demo

The inspector catching a broken wrapper chain:

![Inspector catching a broken wrapper](docs/demo-inspector.gif)

## Screenshots

### `/inspect`

![Inspector results for a valid VAST tag](docs/screenshots/inspect.png)

### `/player`

![Player test bench and live event log](docs/screenshots/player.png)

### `/ssai`

![SSAI before and after playlist stitch](docs/screenshots/ssai.png)

### `/dashboard`

![Delivery dashboard with synthetic metrics](docs/screenshots/dashboard.png)

## Quickstart

Requirements: Node.js 22, Python 3.11, Docker.

```bash
cp .env.example .env
docker compose up --build
```

Then open:

- Web: http://localhost:3000
- Inspector: http://localhost:3000/inspect
- Player: http://localhost:3000/player
- SSAI: http://localhost:3000/ssai
- Dashboard: http://localhost:3000/dashboard
- API health: http://localhost:4000/health

Run the test suite:

```bash
make test
```

Seed **SYNTHETIC** delivery events after Postgres is up, then reload the
dashboard:

```bash
make migrate
make seed
```

The seed writes about 50,000 generated ad events. Every seeded row is labeled
`source = SYNTHETIC`.

Useful commands:

```bash
make install
make lint
make test
make up
make down
```

Local Next.js development uses port 3002 when you run the web app outside
Compose. Point `CORS_ORIGIN` at that origin.

## Validation rule catalog

Inspector findings from `POST /inspect`:

| Rule | Severity | VAST code | What it catches |
| --- | --- | --- | --- |
| `XML_PARSE_ERROR` | error | 100 | Response is not well-formed XML |
| `BAD_DURATION` | error | 101 | Missing or malformed `<Duration>` |
| `WRAPPER_TIMEOUT` | error | 301 | A wrapper hop exceeded 5 seconds |
| `WRAPPER_DEPTH_EXCEEDED` | error | 302 | Wrapper chain deeper than 5 hops |
| `EMPTY_VAST_NO_FILL` | warning | 303 | Valid VAST with no ads |
| `MISSING_MEDIAFILE` | error | 403 | No usable linear media file |
| `HTTP_ERROR` | error | — | Fetch failed or wrapper URL could not be resolved |
| `WRAPPER_LOOP` | error | — | The same wrapper URL appeared twice |
| `MISSING_IMPRESSION` | error | — | InLine ad has no impression tracker |
| `NO_CTV_COMPATIBLE_MEDIA` | error | — | Only VPAID or JavaScript creatives |
| `NON_HTTPS_URL` | warning | — | Tag, media, or tracker uses HTTP |

SSAI findings from `POST /ssai/validate`:

| Rule | Severity | What it catches |
| --- | --- | --- |
| `missing-target-duration` | error | Playlist has no `#EXT-X-TARGETDURATION` |
| `segment-exceeds-target-duration` | error | A segment is longer than target duration |
| `missing-ad-segments` | error | Ad playlist URIs never appear after stitch |
| `missing-discontinuity` | error | Ad pod is missing surrounding discontinuity tags |
| `break-not-on-boundary` | warning | Requested break is not on a segment edge |
| `ad-duration-mismatch` | error | Stitched ad length differs from the ad playlist |

Per-rule symptoms, root cause, and fix steps are in
[docs/troubleshooting-playbook.md](docs/troubleshooting-playbook.md).
VAST, VMAP, wrappers, and SSAI terms are in
[docs/vast-primer.md](docs/vast-primer.md).

## Tech stack

| Area | Choice |
| --- | --- |
| Web | Next.js, TypeScript, Tailwind, Recharts |
| API | Node.js, TypeScript, Express, Zod |
| XML | fast-xml-parser |
| Player | Video.js + videojs-ima |
| Analytics | Python 3.11, pandas, Jupyter |
| Database | PostgreSQL 16 (Docker Compose) |
| Tests | Vitest, pytest |
| CI | GitHub Actions |
| Lint | ESLint, Prettier, ruff |

## What I learned about CTV ad delivery

A TV ad call is a short, fragile supply chain. The player asks for a tag, the
tag may wrap through several servers, and only the last InLine document has
the media file. Each hop adds latency. On a living-room device that budget is
small, so a slow or looping wrapper looks like a skipped break.

Fill and playback are different questions. An empty VAST is often a no-fill,
which is a sales outcome. A VAST with a creative a TV cannot play is a
delivery failure. CTV players generally want MP4 or HLS over HTTPS. VPAID and
JavaScript creatives belong to browsers.

Tracking is part of delivery. Impression pixels prove the ad was shown.
Quartiles show whether the viewer stayed. If those URLs are missing or
blocked, the dashboard under-counts even when the video played.

SSAI changes who owns the break. The server rewrites the HLS playlist, snaps
the pod to a segment boundary, and marks encoder changes with
`#EXT-X-DISCONTINUITY`. The player sees one stream. A bad stitch can break
content playback, so playlist validation matters as much as the VAST tag.

Delivery metrics only make sense with honest labels. This repo uses public
sample tags and synthetic events so the dashboard can be demonstrated without
advertiser logs.

## Limitations

- Inspector examples use saved fixture XML. Live ad-server fetching is available from the Tag URL tab.
- Wrapper tracing stops at 5 hops and 5 seconds per hop.
- The player uses public sample tags and a public sample MP4. Device type is a label chosen in the UI.
- In this project's HTTP browser environment, the sample ad SDK has returned error 1005 when requesting ads. The event log still records that failure.
- SSAI rewrites HLS playlist text. Packager, CDN, DRM, and live stitching sit outside this demo.
- Dashboard charts need Postgres plus `make seed`. The seed is generated **SYNTHETIC** data.
- Docker Compose publishes Postgres on 5432 by default. If that port is already taken, map another host port and point `DATABASE_URL` at it.
- The GitHub Actions badge reflects the default branch after those commits are pushed.

## Data policy

Use only public sample ad tags and clearly labeled synthetic event data.
Seeded playback rows use `source = SYNTHETIC` in Postgres and the same label
in the dashboard, notebook, and this README.

## License

MIT. See [LICENSE](LICENSE).
