import { Injectable } from '@nestjs/common';
import { notFound } from '../common/api-errors.js';
import { BriefRepository } from './brief.repository.js';
import { buildBrief } from './engine/brief-engine.js';
import type { BriefCard } from './engine/types.js';

export interface Brief {
  date: string;
  cards: BriefCard[];
}

@Injectable()
export class BriefService {
  constructor(private readonly repository: BriefRepository) {}

  listDates(): Promise<string[]> {
    return this.repository.findDates();
  }

  async getBrief(requestedDate?: string): Promise<Brief> {
    const date = await this.resolveDate(requestedDate);
    const stocks = await this.repository.findWatchlistHistory(date);
    return { date, cards: buildBrief(stocks, date) };
  }

  private async resolveDate(requestedDate?: string): Promise<string> {
    const dates = await this.repository.findDates();
    const latest = dates[0];
    if (!latest) throw notFound('NO_DATA', 'No price data has been imported yet');
    if (!requestedDate) return latest;
    if (!dates.includes(requestedDate)) {
      throw notFound(
        'NO_DATA_FOR_DATE',
        `No price data for ${requestedDate}. The latest date is ${latest}.`,
      );
    }
    return requestedDate;
  }
}
