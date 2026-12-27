import { Decimal } from 'decimal.js';
import { describe, expect, it } from 'vitest';
import { buildBrief } from './brief-engine.js';
import { calculateFacts } from './facts.js';
import { evaluateFlags } from './flags.js';
import type { DailyPrice, Facts, StockHistory } from './types.js';

const BRIEF_DATE = '2026-01-31';

function price(date: string, close: number | string, volume = 1000): DailyPrice {
  return { date, close: new Decimal(close), volume: new Decimal(volume) };
}

/** Consecutive January days ending on BRIEF_DATE. */
function pricesFrom(closes: (number | string)[], volumes: number[] = []): DailyPrice[] {
  const firstDay = 31 - closes.length + 1;
  return closes.map((close, index) =>
    price(`2026-01-${String(firstDay + index).padStart(2, '0')}`, close, volumes[index]),
  );
}

/** 20 flat days at 100, then the given close and volume on the brief date. */
function flatThen(close: number | string, volume = 1000): DailyPrice[] {
  return [...pricesFrom([...Array(20).fill(100), close]).slice(0, 20), price(BRIEF_DATE, close, volume)];
}

function stock(symbol: string, prices: DailyPrice[]): StockHistory {
  return { symbol, name: `${symbol} Ltd`, sector: 'Test', prices };
}

function facts(overrides: Partial<Record<keyof Facts, number | string>> = {}): Facts {
  const values = { close: 100, dayChangePct: 0, volumeRatio: 1, high20: 110, low20: 90, ...overrides };
  return {
    close: new Decimal(values.close),
    dayChangePct: new Decimal(values.dayChangePct),
    volumeRatio: new Decimal(values.volumeRatio),
    high20: new Decimal(values.high20),
    low20: new Decimal(values.low20),
  };
}

const codes = (input: Facts) => evaluateFlags(input).map((flag) => flag.code);

describe('calculateFacts', () => {
  it('compares the close with the previous trading day', () => {
    const result = calculateFacts(pricesFrom([...Array(19).fill(100), 80, 84]));
    expect(result.close.toNumber()).toBe(84);
    expect(result.dayChangePct.toNumber()).toBe(5);
  });

  it('averages the previous 20 volumes without the brief date', () => {
    const volumes = [...Array(10).fill(1000), ...Array(10).fill(3000), 5000];
    const result = calculateFacts(pricesFrom(Array(21).fill(100), volumes));
    expect(result.volumeRatio.toNumber()).toBe(2.5);
  });

  it('takes the 20-day high and low from closes before the brief date', () => {
    const result = calculateFacts(pricesFrom([120, 90, ...Array(18).fill(100), 500]));
    expect(result.high20.toNumber()).toBe(120);
    expect(result.low20.toNumber()).toBe(90);
  });

  it('ignores days older than the 20-day window', () => {
    const result = calculateFacts(pricesFrom([999, ...Array(20).fill(100), 100], [9_000_000]));
    expect(result.high20.toNumber()).toBe(100);
    expect(result.volumeRatio.toNumber()).toBe(1);
  });

  it('is exact where floating point is not', () => {
    // In plain JavaScript numbers, (1.1 - 1) / 1 * 100 is 10.000000000000009.
    const result = calculateFacts(pricesFrom([...Array(20).fill(1), '1.1']));
    expect(result.dayChangePct.toString()).toBe('10');
  });

  it('refuses to run on fewer than 21 prices', () => {
    expect(() => calculateFacts(pricesFrom(Array(20).fill(100)))).toThrow('needs 21 prices');
  });
});

describe('evaluateFlags', () => {
  it.each([
    ['5', ['LARGE_MOVE']],
    ['-5', ['LARGE_MOVE']],
    ['4.9999', ['NOTABLE_MOVE']],
    ['-4.9999', ['NOTABLE_MOVE']],
    ['2', ['NOTABLE_MOVE']],
    ['-2', ['NOTABLE_MOVE']],
    ['1.9999', []],
    ['-1.9999', []],
  ])('day change of %s%% gives %j', (dayChangePct, expected) => {
    expect(codes(facts({ dayChangePct }))).toEqual(expected);
  });

  it.each([
    ['2', ['VOLUME_SPIKE']],
    ['1.9999', []],
  ])('volume ratio of %s gives %j', (volumeRatio, expected) => {
    expect(codes(facts({ volumeRatio }))).toEqual(expected);
  });

  it.each([
    ['110.01', ['NEW_20_DAY_HIGH']],
    ['110', []],
    ['90', []],
    ['89.99', ['NEW_20_DAY_LOW']],
  ])('close of %s in a 90 to 110 range gives %j', (close, expected) => {
    expect(codes(facts({ close }))).toEqual(expected);
  });

  it('gives each flag the level from the rules', () => {
    const all = [
      ...evaluateFlags(facts({ dayChangePct: 6, volumeRatio: 3, close: 120 })),
      ...evaluateFlags(facts({ dayChangePct: -3, close: 80 })),
    ];
    expect(all.map(({ code, level }) => [code, level])).toEqual([
      ['LARGE_MOVE', 'critical'],
      ['VOLUME_SPIKE', 'caution'],
      ['NEW_20_DAY_HIGH', 'info'],
      ['NOTABLE_MOVE', 'caution'],
      ['NEW_20_DAY_LOW', 'info'],
    ]);
  });
});

describe('buildBrief', () => {
  const only = (prices: DailyPrice[]) => buildBrief([stock('AAA', prices)], BRIEF_DATE)[0]!;

  it('shows "not enough history" and no flags with 20 days of data', () => {
    const card = only(pricesFrom([...Array(19).fill(100), 200]));
    expect(card).toMatchObject({ status: 'NOT_ENOUGH_HISTORY', facts: null, flags: [] });
    expect(card.sentence).toBe('AAA has 20 of the 21 trading days needed for a brief.');
  });

  it('gives a full card with exactly 21 days of data', () => {
    expect(only(flatThen(100)).status).toBe('OK');
  });

  it('does not reuse an older day when the stock has no row for the date', () => {
    const stale = [price('2026-01-01', 100), ...flatThen(100)].slice(0, 21);
    expect(only(stale)).toMatchObject({ status: 'NO_TRADE', facts: null, flags: [] });
  });

  it('decides flags on exact values, not on the rounded ones it shows', () => {
    const card = only(flatThen('104.999'));
    expect(card.facts?.dayChangePct).toBe(5);
    expect(card.flags.map((flag) => flag.code)).toEqual(['NOTABLE_MOVE', 'NEW_20_DAY_HIGH']);
  });

  it.each([
    [flatThen('103.2', 2600), 'AAA closed at ₹103.20, up 3.20%, on 2.6 times its 20-day average volume.'],
    [flatThen('96.8'), 'AAA closed at ₹96.80, down 3.20%, on 1.0 times its 20-day average volume.'],
    [flatThen(100), 'AAA closed at ₹100.00, unchanged, on 1.0 times its 20-day average volume.'],
    [flatThen('100.001'), 'AAA closed at ₹100.00, up less than 0.01%, on 1.0 times its 20-day average volume.'],
    [flatThen(123456), 'AAA closed at ₹1,23,456.00, up 123356.00%, on 1.0 times its 20-day average volume.'],
  ])('builds the sentence from the facts (%#)', (prices, sentence) => {
    expect(only(prices).sentence).toBe(sentence);
  });

  it('orders by highest flag level, then by size of move, then cards without facts', () => {
    const infoPrices = [...pricesFrom([...Array(20).fill(100), 101])];
    const cards = buildBrief(
      [
        stock('SHORT', pricesFrom([100, 200])),
        stock('QUIET', flatThen(100)),
        stock('INFO', infoPrices),
        stock('CAUTION_SMALL', flatThen('97.5')),
        stock('CAUTION_BIG', flatThen('104')),
        stock('CRITICAL_SMALL', flatThen(106)),
        stock('CRITICAL_BIG_FALL', flatThen(92)),
      ],
      BRIEF_DATE,
    );
    expect(cards.map((card) => card.symbol)).toEqual([
      'CRITICAL_BIG_FALL',
      'CRITICAL_SMALL',
      'CAUTION_BIG',
      'CAUTION_SMALL',
      'INFO',
      'QUIET',
      'SHORT',
    ]);
  });

  it('ranks a caution flag above a larger move that only has an info flag', () => {
    const cards = buildBrief(
      [stock('INFO', flatThen('101.5')), stock('SPIKE', flatThen(100, 2000))],
      BRIEF_DATE,
    );
    expect(cards.map((card) => card.symbol)).toEqual(['SPIKE', 'INFO']);
  });
});
