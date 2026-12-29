"""Analytics helpers for CTV ad delivery metrics."""

from ctv_analytics.generate import generate_synthetic_delivery
from ctv_analytics.metrics import (
    daily_trends,
    error_code_distribution,
    fill_rate,
    impression_rate,
    latency_percentiles,
    quartile_funnel,
)

__version__ = "0.1.0"

__all__ = [
    "daily_trends",
    "error_code_distribution",
    "fill_rate",
    "generate_synthetic_delivery",
    "impression_rate",
    "latency_percentiles",
    "quartile_funnel",
]
