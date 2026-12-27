import { Injectable } from '@nestjs/common';
import { Decimal } from 'decimal.js';
import { Database } from '../database/database.js';
import { REQUIRED_DAYS } from './engine/facts.js';
import type { StockHistory } from './engine/types.js';

// Dates are cast to text because the driver would otherwise build a JavaScript
// Date in the server's time zone, which can shift the day.
interface HistoryRow {
  symbol: string;
  name: string;
  sector: string;
  date: string | null;
  close: string | null;
  volume: string | null;
}

@Injectable()
export class BriefRepository {
  constructor(private readonly database: Database) {}

  /** Every date with at least one price, newest first. */
  async findDates(): Promise<string[]> {
    const rows = await this.database.query<{ date: string }>(
      'SELECT DISTINCT trade_date::text AS date FROM daily_prices ORDER BY date DESC',
    );
    return rows.map((row) => row.date);
  }

  /** Watchlist stocks with their last REQUIRED_DAYS prices up to the date, oldest first. */
  async findWatchlistHistory(upToDate: string): Promise<StockHistory[]> {
    const rows = await this.database.query<HistoryRow>(
      `SELECT i.symbol, i.name, i.sector,
              p.trade_date::text AS date, p.close, p.volume
       FROM watchlist w
       JOIN instruments i USING (symbol)
       LEFT JOIN LATERAL (
         SELECT trade_date, close, volume
         FROM daily_prices
         WHERE symbol = w.symbol AND trade_date <= $1
         ORDER BY trade_date DESC
         LIMIT $2
       ) p ON true
       ORDER BY i.symbol, p.trade_date`,
      [upToDate, REQUIRED_DAYS],
    );
    return groupByStock(rows);
  }
}

function groupByStock(rows: HistoryRow[]): StockHistory[] {
  const stocks = new Map<string, StockHistory>();
  for (const { symbol, name, sector, date, close, volume } of rows) {
    const stock = stocks.get(symbol) ?? { symbol, name, sector, prices: [] };
    stocks.set(symbol, stock);
    // The LEFT JOIN returns one row of nulls for a stock with no prices yet.
    if (date !== null && close !== null && volume !== null) {
      stock.prices.push({ date, close: new Decimal(close), volume: new Decimal(volume) });
    }
  }
  return [...stocks.values()];
}
