import { Decimal } from 'decimal.js';
import { calculateFacts, REQUIRED_DAYS } from './facts.js';
import { evaluateFlags, highestRank } from './flags.js';
import { factsSentence, noTradeSentence, notEnoughHistorySentence } from './sentence.js';
import type { BriefCard, CardStatus, Facts, Flag, StockHistory } from './types.js';

interface Evaluation {
  stock: StockHistory;
  status: CardStatus;
  facts: Facts | null;
  flags: Flag[];
}

/** The whole brief: evaluate each stock, order the results, format them as cards. */
export function buildBrief(stocks: StockHistory[], briefDate: string): BriefCard[] {
  return stocks
    .map((stock) => evaluate(stock, briefDate))
    .sort(compareEvaluations)
    .map(toCard);
}

function evaluate(stock: StockHistory, briefDate: string): Evaluation {
  if (stock.prices.length < REQUIRED_DAYS) {
    return { stock, status: 'NOT_ENOUGH_HISTORY', facts: null, flags: [] };
  }
  if (stock.prices.at(-1)?.date !== briefDate) {
    return { stock, status: 'NO_TRADE', facts: null, flags: [] };
  }
  const facts = calculateFacts(stock.prices);
  return { stock, status: 'OK', facts, flags: evaluateFlags(facts) };
}

function compareEvaluations(a: Evaluation, b: Evaluation): number {
  return (
    highestRank(b.flags) - highestRank(a.flags) ||
    moveSize(b).comparedTo(moveSize(a)) ||
    a.stock.symbol.localeCompare(b.stock.symbol)
  );
}

/** Cards without facts get -1, which places them after a stock that moved 0%. */
function moveSize({ facts }: Evaluation): Decimal {
  return facts ? facts.dayChangePct.abs() : new Decimal(-1);
}

function toCard({ stock, status, facts, flags }: Evaluation): BriefCard {
  const { symbol, name, sector } = stock;
  return {
    symbol,
    name,
    sector,
    status,
    facts: facts && roundFacts(facts),
    flags,
    sentence: buildSentence(stock, status, facts),
  };
}

function buildSentence(stock: StockHistory, status: CardStatus, facts: Facts | null): string {
  if (facts) return factsSentence(stock.symbol, facts);
  return status === 'NO_TRADE'
    ? noTradeSentence(stock.symbol)
    : notEnoughHistorySentence(stock.symbol, stock.prices.length);
}

function roundFacts(facts: Facts): NonNullable<BriefCard['facts']> {
  const round = (value: Decimal) => value.toDecimalPlaces(2).toNumber();
  return {
    close: round(facts.close),
    dayChangePct: round(facts.dayChangePct),
    volumeRatio: round(facts.volumeRatio),
    high20: round(facts.high20),
    low20: round(facts.low20),
  };
}
