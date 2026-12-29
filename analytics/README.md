# Analytics

Python 3.11 package for delivery metrics.

The seed script writes **SYNTHETIC** sessions and ad events into Postgres.
Those rows are labeled `source = SYNTHETIC`. They are generated, not captured
from a live advertiser.

```bash
python3.11 -m venv .venv
source .venv/bin/activate
pip install -e ".[dev]"
python -m ctv_analytics.seed
pytest
ruff check .
```

Open `delivery_eda.ipynb` after `DATABASE_URL` points at the seeded database.
