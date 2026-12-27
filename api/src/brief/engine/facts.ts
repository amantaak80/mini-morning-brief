import { Decimal } from 'decimal.js';
import type { DailyPrice, Facts } from './types.js';

export const LOOKBACK_DAYS = 20;
/** The brief date itself plus the 20 trading days before it. */
export const REQUIRED_DAYS = LOOKBACK_DAYS + 1;

/** Expects at least REQUIRED_DAYS prices, oldest first, ending on the brief date. */
export function calculateFacts(prices: DailyPrice[]): Facts {
  const window = prices.slice(-REQUIRED_DAYS);
  const today = window.at(-1);
  const yesterday = window.at(-2);
  if (!today || !yesterday || window.length < REQUIRED_DAYS) {
    throw new Error(`calculateFacts needs ${REQUIRED_DAYS} prices, got ${prices.length}`);
  }

  const previousDays = window.slice(0, -1);
  const previousCloses = previousDays.map((day) => day.close);
  return {
    close: today.close,
    dayChangePct: percentChange(yesterday.close, today.close),
    volumeRatio: today.volume.div(average(previousDays.map((day) => day.volume))),
    high20: Decimal.max(...previousCloses),
    low20: Decimal.min(...previousCloses),
  };
}

function percentChange(from: Decimal, to: Decimal): Decimal {
  return to.minus(from).div(from).times(100);
}

function average(values: Decimal[]): Decimal {
  return Decimal.sum(...values).div(values.length);
}
