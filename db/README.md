# Database

PostgreSQL 16 runs via Docker Compose. On first boot, scripts in `db/init/` run
once against an empty data volume.

Application schema (ad events, migrations, analytics views) is added in later
milestones. Until then, `schema_boot` only records that initialization succeeded.

Connect locally:

```bash
psql postgres://ctv:ctv@localhost:5432/ctv_ad_inspector
```
