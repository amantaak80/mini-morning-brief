import type { Brief, Instrument } from './types';

// Only server code imports this file. The browser never calls the API directly,
// so the API address stays private and no CORS setup is needed.

/** An error whose message is safe to show to the user. */
export class ApiError extends Error {}

export const getInstruments = () => request<Instrument[]>('/instruments');
export const getWatchlist = () => request<Instrument[]>('/watchlist');
export const getBriefDates = () => request<string[]>('/brief/dates');

export const getBrief = (date?: string) =>
  request<Brief>(date === undefined ? '/brief' : `/brief?date=${encodeURIComponent(date)}`);

export const addToWatchlist = (symbol: string) =>
  request<Instrument>('/watchlist', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ symbol }),
  });

export const removeFromWatchlist = (symbol: string) =>
  request<void>(`/watchlist/${encodeURIComponent(symbol)}`, { method: 'DELETE' });

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await send(path, init);
  if (!response.ok) throw new ApiError(await readErrorMessage(response));
  return response.status === 204 ? (undefined as T) : response.json();
}

async function send(path: string, init?: RequestInit): Promise<Response> {
  const baseUrl = process.env.API_URL ?? 'http://localhost:4000';
  try {
    return await fetch(baseUrl + path, { ...init, cache: 'no-store' });
  } catch (error) {
    console.error(`API request to ${path} failed`, error);
    throw new ApiError('The data service is not reachable. Please try again in a moment.');
  }
}

async function readErrorMessage(response: Response): Promise<string> {
  const body = await response.json().catch(() => null);
  return response.status < 500 && typeof body?.message === 'string'
    ? body.message
    : 'The data service had a problem. Please try again in a moment.';
}
