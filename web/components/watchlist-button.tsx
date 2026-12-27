'use client';

import { useState, useTransition } from 'react';
import { changeWatchlist } from '@/app/watchlist/actions';

export function WatchlistButton({ symbol, isWatched }: { symbol: string; isWatched: boolean }) {
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();
  const label = isWatched ? 'Remove' : 'Add';

  function handleClick() {
    startTransition(async () => {
      setError(await changeWatchlist(symbol, isWatched ? 'remove' : 'add'));
    });
  }

  return (
    <div className="watchlist-action">
      <button
        type="button"
        className={isWatched ? 'button secondary' : 'button'}
        aria-label={`${label} ${symbol}`}
        disabled={isPending}
        onClick={handleClick}
      >
        {label}
      </button>
      {error && <p className="error" role="alert">{error}</p>}
    </div>
  );
}
