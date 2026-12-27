-- Up Migration
CREATE TABLE instruments (
  symbol text PRIMARY KEY,
  name   text NOT NULL,
  sector text NOT NULL
);

-- The primary key makes a repeated import safe, and also serves the brief's
-- "last 21 rows for this symbol up to this date" lookup.
CREATE TABLE daily_prices (
  symbol     text    NOT NULL REFERENCES instruments (symbol),
  trade_date date    NOT NULL,
  open       numeric NOT NULL CHECK (open > 0),
  high       numeric NOT NULL CHECK (high > 0),
  low        numeric NOT NULL CHECK (low > 0),
  close      numeric NOT NULL CHECK (close > 0),
  volume     bigint  NOT NULL CHECK (volume > 0),
  PRIMARY KEY (symbol, trade_date),
  CHECK (high >= GREATEST(open, close, low)),
  CHECK (low <= LEAST(open, close, high))
);

CREATE INDEX daily_prices_trade_date_idx ON daily_prices (trade_date);

CREATE TABLE watchlist (
  symbol   text        PRIMARY KEY REFERENCES instruments (symbol),
  added_at timestamptz NOT NULL DEFAULT now()
);

-- Down Migration
DROP TABLE watchlist;
DROP TABLE daily_prices;
DROP TABLE instruments;
