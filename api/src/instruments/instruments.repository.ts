import { Injectable } from '@nestjs/common';
import { Database } from '../database/database.js';

export interface Instrument {
  symbol: string;
  name: string;
  sector: string;
}

@Injectable()
export class InstrumentsRepository {
  constructor(private readonly database: Database) {}

  findAll(): Promise<Instrument[]> {
    return this.database.query<Instrument>(
      'SELECT symbol, name, sector FROM instruments ORDER BY symbol',
    );
  }

  async findBySymbol(symbol: string): Promise<Instrument | undefined> {
    const rows = await this.database.query<Instrument>(
      'SELECT symbol, name, sector FROM instruments WHERE symbol = $1',
      [symbol],
    );
    return rows[0];
  }
}
