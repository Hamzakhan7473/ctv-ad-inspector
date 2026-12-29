# Database

PostgreSQL 16 runs via Docker Compose. On first boot, scripts in `db/init/` run
once against an empty data volume.

Application schema lives in `db/migrations/`. The API applies pending files on
startup when `DATABASE_URL` is set. You can also run:

```bash
make migrate
```

`001_ad_events.sql` creates:

- `sessions` — one player run, with device type and tag id
- `ad_events` — ad lifecycle events for that session

Connect locally:

```bash
psql postgres://ctv:ctv@localhost:5432/ctv_ad_inspector
```
