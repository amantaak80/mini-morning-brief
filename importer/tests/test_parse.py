from datetime import date
from decimal import Decimal
from pathlib import Path

import pytest

from price_import.parse import InvalidFile, parse_csv

HEADER = "date,symbol,name,sector,open,high,low,close,volume"
VALID = "2026-12-17,ALPHAENG,Alpha Engineering Ltd,Capital Goods,100,110,95,105.5,5000"
SAMPLE_CSV = Path(__file__).parents[2] / "data" / "sample_prices.csv"


def parse(*rows):
    return parse_csv([HEADER, *rows])


def test_reads_a_valid_row():
    result = parse(VALID)
    assert result.skipped == []
    assert result.rows[0].key == ("ALPHAENG", date(2026, 12, 17))
    assert result.rows[0].close == Decimal("105.5")
    assert result.rows[0].volume == 5000


@pytest.mark.parametrize(
    ("old", "new", "reason"),
    [
        ("2026-12-17", "2026-13-01", "date '2026-13-01' is not a real"),
        ("ALPHAENG", "", "symbol is empty"),
        ("5000", "", "volume is empty"),
        ("5000", "0", "volume '0' is not a positive"),
        ("5000", "12.5", "volume '12.5' is not a positive"),
        ("105.5", "-5", "close '-5' is not a positive"),
        ("105.5", "NaN", "close 'NaN' is not a positive"),
        ("105.5", "abc", "close 'abc' is not a number"),
        ("110", "104", "high is below"),
        ("95", "101", "low is above"),
        ("5000", "5000,extra", "too many columns"),
    ],
)
def test_skips_invalid_rows_with_a_reason(old, new, reason):
    result = parse(VALID.replace(old, new))
    assert result.rows == []
    assert reason in result.skipped[0].reason
    assert result.skipped[0].line == 2


def test_keeps_one_copy_of_an_exact_repeat():
    result = parse(VALID, VALID)
    assert len(result.rows) == 1
    assert "exact repeat" in result.skipped[0].reason


def test_keeps_the_first_of_two_conflicting_rows():
    result = parse(VALID, VALID.replace("5000", "9000"))
    assert [row.volume for row in result.rows] == [5000]
    assert "conflicts" in result.skipped[0].reason


def test_an_invalid_row_does_not_block_a_later_valid_one():
    result = parse(VALID.replace("5000", ""), VALID)
    assert len(result.rows) == 1
    assert len(result.skipped) == 1


def test_rejects_a_file_without_the_expected_columns():
    with pytest.raises(InvalidFile, match="volume"):
        parse_csv(["date,symbol,name,sector,open,high,low,close"])


def test_sample_file_has_exactly_four_bad_rows():
    with SAMPLE_CSV.open(newline="", encoding="utf-8-sig") as file:
        result = parse_csv(file)
    assert len(result.rows) == 441
    assert len(result.skipped) == 4
