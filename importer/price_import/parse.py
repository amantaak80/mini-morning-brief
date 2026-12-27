"""Turns the raw CSV into valid price rows plus a list of skipped rows."""

import csv
from collections.abc import Iterable
from dataclasses import dataclass, field
from datetime import date, datetime
from decimal import Decimal, InvalidOperation

COLUMNS = ("date", "symbol", "name", "sector", "open", "high", "low", "close", "volume")


class InvalidRow(ValueError):
    """The row breaks a validation rule; the message says which one."""


class InvalidFile(ValueError):
    """The file as a whole cannot be imported."""


@dataclass(frozen=True)
class PriceRow:
    trade_date: date
    symbol: str
    name: str
    sector: str
    open: Decimal
    high: Decimal
    low: Decimal
    close: Decimal
    volume: int

    @property
    def key(self) -> tuple[str, date]:
        return self.symbol, self.trade_date


@dataclass(frozen=True)
class SkippedRow:
    line: int
    reason: str
    raw: dict


@dataclass
class ParseResult:
    rows: list[PriceRow] = field(default_factory=list)
    skipped: list[SkippedRow] = field(default_factory=list)


def parse_csv(lines: Iterable[str]) -> ParseResult:
    reader = csv.DictReader(lines)
    missing = [column for column in COLUMNS if column not in (reader.fieldnames or [])]
    if missing:
        raise InvalidFile(f"missing columns: {', '.join(missing)}")

    result = ParseResult()
    accepted: dict[tuple[str, date], PriceRow] = {}
    for raw in reader:
        try:
            row = parse_row(raw)
            reject_duplicate(row, accepted.get(row.key))
        except InvalidRow as error:
            result.skipped.append(SkippedRow(reader.line_num, str(error), raw))
            continue
        accepted[row.key] = row
    result.rows = list(accepted.values())
    return result


def parse_row(raw: dict) -> PriceRow:
    # csv.DictReader stores surplus cells under the key None.
    if None in raw:
        raise InvalidRow("too many columns")
    values = {column: (raw[column] or "").strip() for column in COLUMNS}
    for column, value in values.items():
        if not value:
            raise InvalidRow(f"{column} is empty")

    row = PriceRow(
        trade_date=parse_date(values["date"]),
        symbol=values["symbol"].upper(),
        name=values["name"],
        sector=values["sector"],
        open=parse_price("open", values["open"]),
        high=parse_price("high", values["high"]),
        low=parse_price("low", values["low"]),
        close=parse_price("close", values["close"]),
        volume=parse_volume(values["volume"]),
    )
    check_price_range(row)
    return row


def parse_date(value: str) -> date:
    try:
        return datetime.strptime(value, "%Y-%m-%d").date()
    except ValueError:
        raise InvalidRow(f"date '{value}' is not a real YYYY-MM-DD date") from None


def parse_price(column: str, value: str) -> Decimal:
    try:
        price = Decimal(value)
    except InvalidOperation:
        raise InvalidRow(f"{column} '{value}' is not a number") from None
    if not price.is_finite() or price <= 0:
        raise InvalidRow(f"{column} '{value}' is not a positive number")
    return price


def parse_volume(value: str) -> int:
    if not (value.isascii() and value.isdigit()) or int(value) == 0:
        raise InvalidRow(f"volume '{value}' is not a positive whole number")
    return int(value)


def check_price_range(row: PriceRow) -> None:
    if row.high < max(row.open, row.low, row.close):
        raise InvalidRow("high is below another price of the day")
    if row.low > min(row.open, row.close):
        raise InvalidRow("low is above another price of the day")


def reject_duplicate(row: PriceRow, accepted: PriceRow | None) -> None:
    if accepted is None:
        return
    if row == accepted:
        raise InvalidRow("exact repeat of an earlier row")
    raise InvalidRow("conflicts with an earlier valid row for the same symbol and date")
