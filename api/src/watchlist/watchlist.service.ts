import { Injectable } from '@nestjs/common';
import { conflict, notFound } from '../common/api-errors.js';
import { type Instrument, InstrumentsRepository } from '../instruments/instruments.repository.js';
import { WatchlistRepository } from './watchlist.repository.js';

@Injectable()
export class WatchlistService {
  constructor(
    private readonly watchlist: WatchlistRepository,
    private readonly instruments: InstrumentsRepository,
  ) {}

  list(): Promise<Instrument[]> {
    return this.watchlist.findAll();
  }

  async add(symbol: string): Promise<Instrument> {
    const instrument = await this.instruments.findBySymbol(symbol);
    if (!instrument) throw notFound('UNKNOWN_SYMBOL', `No stock has the symbol ${symbol}`);

    const added = await this.watchlist.add(symbol);
    if (!added) throw conflict('ALREADY_IN_WATCHLIST', `${symbol} is already in the watchlist`);
    return instrument;
  }

  async remove(symbol: string): Promise<void> {
    const removed = await this.watchlist.remove(symbol);
    if (!removed) throw notFound('NOT_IN_WATCHLIST', `${symbol} is not in the watchlist`);
  }
}
