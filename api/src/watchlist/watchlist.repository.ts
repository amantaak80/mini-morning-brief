import { Injectable } from '@nestjs/common';
import { Database } from '../database/database.js';
import type { Instrument } from '../instruments/instruments.repository.js';

@Injectable()
export class WatchlistRepository {
  constructor(private readonly database: Database) {}

  findAll(): Promise<Instrument[]> {
    return this.database.query<Instrument>(
      `SELECT i.symbol, i.name, i.sector
       FROM watchlist w
       JOIN instruments i USING (symbol)
       ORDER BY i.symbol`,
    );
  }

  /** Returns false when the symbol was already there. */
  async add(symbol: string): Promise<boolean> {
    const rows = await this.database.query(
      'INSERT INTO watchlist (symbol) VALUES ($1) ON CONFLICT DO NOTHING RETURNING symbol',
      [symbol],
    );
    return rows.length > 0;
  }

  /** Returns false when the symbol was not there. */
  async remove(symbol: string): Promise<boolean> {
    const rows = await this.database.query(
      'DELETE FROM watchlist WHERE symbol = $1 RETURNING symbol',
      [symbol],
    );
    return rows.length > 0;
  }
}
