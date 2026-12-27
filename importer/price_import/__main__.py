"""Command line entry point: python -m price_import --csv <file>"""

import argparse
import logging
import os
import sys

import psycopg

from .load import load_prices
from .parse import InvalidFile, ParseResult, parse_csv

log = logging.getLogger("price_import")


def main() -> int:
    logging.basicConfig(level=logging.INFO, format="%(levelname)s %(message)s")
    parser = argparse.ArgumentParser(description="Load a price CSV into PostgreSQL.")
    parser.add_argument("--csv", required=True, help="path of the CSV file")
    args = parser.parse_args()

    database_url = os.environ.get("DATABASE_URL")
    if not database_url:
        log.error("DATABASE_URL is not set")
        return 1

    try:
        with open(args.csv, newline="", encoding="utf-8-sig") as file:
            result = parse_csv(file)
    except (OSError, UnicodeDecodeError, InvalidFile) as error:
        log.error("cannot read %s: %s", args.csv, error)
        return 1

    log_skipped(result)
    if not result.rows:
        log.error("no valid rows found, nothing imported")
        return 1

    try:
        summary = load_prices(database_url, result.rows)
    except psycopg.Error as error:
        log.error("import failed, no rows were saved: %s", error)
        return 1
    log.info(
        "done: %d inserted, %d updated, %d unchanged, %d skipped",
        summary.inserted, summary.updated, summary.unchanged, len(result.skipped),
    )
    return 0


def log_skipped(result: ParseResult) -> None:
    for row in result.skipped:
        log.warning("skipped line %d: %s | %s", row.line, row.reason, row.raw)


if __name__ == "__main__":
    sys.exit(main())
