"""Writes parsed price rows to PostgreSQL in one transaction."""

from dataclasses import dataclass

import psycopg

from .parse import PriceRow

UPSERT_INSTRUMENT = """
INSERT INTO instruments (symbol, name, sector)
VALUES (%s, %s, %s)
ON CONFLICT (symbol) DO UPDATE SET name = EXCLUDED.name, sector = EXCLUDED.sector
"""

# The WHERE clause leaves identical rows untouched, so a repeated import
# reports zero changes.
UPSERT_PRICE = """
INSERT INTO daily_prices AS stored (symbol, trade_date, open, high, low, close, volume)
VALUES (%s, %s, %s, %s, %s, %s, %s)
ON CONFLICT (symbol, trade_date) DO UPDATE
SET open = EXCLUDED.open, high = EXCLUDED.high, low = EXCLUDED.low,
    close = EXCLUDED.close, volume = EXCLUDED.volume
WHERE (stored.open, stored.high, stored.low, stored.close, stored.volume)
   IS DISTINCT FROM
      (EXCLUDED.open, EXCLUDED.high, EXCLUDED.low, EXCLUDED.close, EXCLUDED.volume)
"""


@dataclass(frozen=True)
class LoadSummary:
    inserted: int
    updated: int
    unchanged: int


def load_prices(database_url: str, rows: list[PriceRow]) -> LoadSummary:
    instruments = {row.symbol: (row.symbol, row.name, row.sector) for row in rows}
    prices = [
        (row.symbol, row.trade_date, row.open, row.high, row.low, row.close, row.volume)
        for row in rows
    ]
    # The connection block commits on success and rolls everything back on error.
    with psycopg.connect(database_url) as connection, connection.cursor() as cursor:
        before = count_prices(cursor)
        cursor.executemany(UPSERT_INSTRUMENT, list(instruments.values()))
        cursor.executemany(UPSERT_PRICE, prices)
        written = cursor.rowcount
        inserted = count_prices(cursor) - before
    return LoadSummary(inserted, written - inserted, len(rows) - written)


def count_prices(cursor: psycopg.Cursor) -> int:
    return cursor.execute("SELECT count(*) FROM daily_prices").fetchone()[0]
