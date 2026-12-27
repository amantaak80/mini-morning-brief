import type { Decimal } from 'decimal.js';
import { REQUIRED_DAYS } from './facts.js';
import type { Facts } from './types.js';

const rupees = new Intl.NumberFormat('en-IN', {
  style: 'currency',
  currency: 'INR',
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

export function factsSentence(symbol: string, facts: Facts): string {
  const close = rupees.format(facts.close.toNumber());
  const change = describeChange(facts.dayChangePct);
  const ratio = facts.volumeRatio.toFixed(1);
  return `${symbol} closed at ${close}, ${change}, on ${ratio} times its 20-day average volume.`;
}

export function notEnoughHistorySentence(symbol: string, days: number): string {
  return `${symbol} has ${days} of the ${REQUIRED_DAYS} trading days needed for a brief.`;
}

export function noTradeSentence(symbol: string): string {
  return `${symbol} has no price data for this date.`;
}

function describeChange(pct: Decimal): string {
  if (pct.isZero()) return 'unchanged';
  const direction = pct.isPositive() ? 'up' : 'down';
  const size = pct.abs().toFixed(2);
  // "up 0.00%" would read as a mistake when the price did move a little.
  return size === '0.00' ? `${direction} less than 0.01%` : `${direction} ${size}%`;
}
