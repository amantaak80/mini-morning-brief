import type { Decimal } from 'decimal.js';

export interface DailyPrice {
  date: string;
  close: Decimal;
  volume: Decimal;
}

/** One stock with its prices up to the brief date, oldest first. */
export interface StockHistory {
  symbol: string;
  name: string;
  sector: string;
  prices: DailyPrice[];
}

/** Unrounded facts. Flags and ordering use these, never the rounded ones. */
export interface Facts {
  close: Decimal;
  dayChangePct: Decimal;
  volumeRatio: Decimal;
  high20: Decimal;
  low20: Decimal;
}

export type FlagLevel = 'critical' | 'caution' | 'info';

export interface Flag {
  code: 'LARGE_MOVE' | 'NOTABLE_MOVE' | 'VOLUME_SPIKE' | 'NEW_20_DAY_HIGH' | 'NEW_20_DAY_LOW';
  label: string;
  level: FlagLevel;
}

export type CardStatus = 'OK' | 'NOT_ENOUGH_HISTORY' | 'NO_TRADE';

/** What the API returns for one stock. Numbers are rounded for display. */
export interface BriefCard {
  symbol: string;
  name: string;
  sector: string;
  status: CardStatus;
  facts: {
    close: number;
    dayChangePct: number;
    volumeRatio: number;
    high20: number;
    low20: number;
  } | null;
  flags: Flag[];
  sentence: string;
}
