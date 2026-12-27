import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { Database } from '../src/database/database.js';

// These tests empty the watchlist, so they only accept a separate database:
// TEST_DATABASE_URL, already migrated and loaded with the sample CSV.
const testDatabaseUrl = process.env.TEST_DATABASE_URL;
if (!testDatabaseUrl) throw new Error('TEST_DATABASE_URL is not set');
process.env.DATABASE_URL = testDatabaseUrl;

const { AppModule } = await import('../src/app.module.js');
const { configureApp } = await import('../src/app.setup.js');

let app: INestApplication;
const http = () => request(app.getHttpServer());
const add = (symbol: unknown) => http().post('/watchlist').send({ symbol });

beforeAll(async () => {
  const module = await Test.createTestingModule({ imports: [AppModule] }).compile();
  app = module.createNestApplication();
  configureApp(app);
  await app.init();
});
beforeEach(() => app.get(Database).query('DELETE FROM watchlist'));
afterAll(() => app.close());

describe('instruments and watchlist', () => {
  it('lists the 8 sample stocks', async () => {
    const { body } = await http().get('/instruments').expect(200);
    expect(body).toHaveLength(8);
    expect(body[0]).toEqual({ symbol: 'ALPHAENG', name: 'Alpha Engineering Ltd', sector: 'Capital Goods' });
  });

  it('adds, lists and removes a stock', async () => {
    await add(' alphaeng ').expect(201);
    expect((await http().get('/watchlist').expect(200)).body).toHaveLength(1);
    await http().delete('/watchlist/alphaeng').expect(204);
    expect((await http().get('/watchlist')).body).toEqual([]);
  });

  it('explains what is wrong with a bad request', async () => {
    expect((await add('NOPE').expect(404)).body.code).toBe('UNKNOWN_SYMBOL');
    expect((await add('').expect(400)).body.code).toBe('VALIDATION_ERROR');
    expect((await add(42).expect(400)).body.code).toBe('VALIDATION_ERROR');
    expect((await http().delete('/watchlist/FALCONIT').expect(404)).body.code).toBe('NOT_IN_WATCHLIST');
    await add('FALCONIT').expect(201);
    expect((await add('FALCONIT').expect(409)).body.code).toBe('ALREADY_IN_WATCHLIST');
  });
});

describe('errors raised by the framework', () => {
  it('use the same body shape', async () => {
    const unknownRoute = await http().get('/nope').expect(404);
    expect(unknownRoute.body).toEqual({ statusCode: 404, code: 'NOT_FOUND', message: 'Cannot GET /nope' });

    const brokenJson = await http().post('/watchlist').type('json').send('{bad').expect(400);
    expect(brokenJson.body.code).toBe('BAD_REQUEST');
  });
});

describe('brief', () => {
  it('returns no cards for an empty watchlist', async () => {
    const { body } = await http().get('/brief').expect(200);
    expect(body).toEqual({ date: '2026-12-17', cards: [] });
  });

  it('matches independently calculated results for the latest date', async () => {
    for (const { symbol } of (await http().get('/instruments')).body) await add(symbol);
    const { body } = await http().get('/brief').expect(200);
    const summary = body.cards.map((card: any) => [
      card.symbol,
      card.facts?.dayChangePct ?? card.status,
      card.facts?.volumeRatio ?? null,
      card.flags.map((flag: any) => flag.label).join(', '),
    ]);
    expect(summary).toEqual([
      ['DELTAPOWER', -6.4, 3.06, 'Large move, Volume spike'],
      ['FALCONIT', 5.78, 1.01, 'Large move, New 20-day high'],
      ['ALPHAENG', 3.2, 2.64, 'Notable move, Volume spike, New 20-day high'],
      ['BHARATCHEM', -0.85, 1.18, ''],
      ['CORALBANK', 0.4, 0.92, ''],
      ['GANGAPHARMA', 0.22, 1.19, ''],
      ['EVERGREENFMCG', 0, 1.11, ''],
      ['HORIZONAUTO', 'NOT_ENOUGH_HISTORY', null, ''],
    ]);
    expect(body.cards[2].sentence).toBe(
      'ALPHAENG closed at ₹1,412.71, up 3.20%, on 2.6 times its 20-day average volume.',
    );
  });

  it('says so when a stock did not trade on the date', async () => {
    await add('GANGAPHARMA');
    const { body } = await http().get('/brief?date=2026-12-04').expect(200);
    expect(body.cards[0].status).toBe('NO_TRADE');
  });

  it.each(['2026-02-30', '17-12-2026', '2026-12-17T00:00:00Z', ''])('rejects the date "%s"', async (date) => {
    const { body } = await http().get('/brief').query({ date }).expect(400);
    expect(body.code).toBe('VALIDATION_ERROR');
  });

  it('returns 404 for a date with no data', async () => {
    const { body } = await http().get('/brief?date=2026-12-13').expect(404);
    expect(body).toEqual({
      statusCode: 404,
      code: 'NO_DATA_FOR_DATE',
      message: 'No price data for 2026-12-13. The latest date is 2026-12-17.',
    });
  });

  it('lists the available dates, newest first', async () => {
    const { body } = await http().get('/brief/dates').expect(200);
    expect(body).toHaveLength(61);
    expect(body[0]).toBe('2026-12-17');
  });
});
