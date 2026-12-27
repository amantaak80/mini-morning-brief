import type { Metadata } from 'next';
import { WatchlistButton } from '@/components/watchlist-button';
import { ApiError, getInstruments, getWatchlist } from '@/lib/api';

export const metadata: Metadata = { title: 'Watchlist · Mini Morning Brief' };
export const dynamic = 'force-dynamic';

export default async function WatchlistPage() {
  const result = await loadStocks();
  if ('error' in result) {
    return (
      <>
        <h1>Watchlist</h1>
        <p className="notice" role="alert">{result.error}</p>
      </>
    );
  }

  const { instruments, watched } = result;
  return (
    <>
      <h1>Watchlist</h1>
      <p className="muted">Following {watched.size} of {instruments.length} stocks.</p>
      <ul className="stock-list">
        {instruments.map(({ symbol, name, sector }) => (
          <li key={symbol}>
            <div>
              <strong>{symbol}</strong>
              <p className="muted">{name} · {sector}</p>
            </div>
            <WatchlistButton symbol={symbol} isWatched={watched.has(symbol)} />
          </li>
        ))}
      </ul>
    </>
  );
}

async function loadStocks() {
  try {
    const [instruments, watchlist] = await Promise.all([getInstruments(), getWatchlist()]);
    return { instruments, watched: new Set(watchlist.map((stock) => stock.symbol)) };
  } catch (error) {
    if (error instanceof ApiError) return { error: error.message };
    throw error;
  }
}
