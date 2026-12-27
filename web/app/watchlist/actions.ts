'use server';

import { revalidatePath } from 'next/cache';
import { addToWatchlist, ApiError, removeFromWatchlist } from '@/lib/api';

/** Returns an error message, or null when the change was saved. */
export async function changeWatchlist(symbol: string, change: 'add' | 'remove'): Promise<string | null> {
  let message: string | null = null;
  try {
    await (change === 'add' ? addToWatchlist(symbol) : removeFromWatchlist(symbol));
  } catch (error) {
    if (!(error instanceof ApiError)) throw error;
    message = error.message;
  }
  // Also after an error: the list may have changed in another tab.
  revalidatePath('/', 'layout');
  return message;
}
