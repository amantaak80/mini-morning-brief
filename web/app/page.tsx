import Link from 'next/link';
import { BriefCardView } from '@/components/brief-card';
import { DatePicker } from '@/components/date-picker';
import { ApiError, getBrief, getBriefDates } from '@/lib/api';
import { formatDate } from '@/lib/format';
import type { BriefCard } from '@/lib/types';

interface PageProps {
  searchParams: Promise<{ date?: string | string[] }>;
}

export default async function BriefPage({ searchParams }: PageProps) {
  const { date } = await searchParams;
  const result = await loadBrief(Array.isArray(date) ? date[0] : date);

  if ('error' in result) {
    return (
      <>
        <h1>Brief</h1>
        <p className="notice" role="alert">{result.error}</p>
        <Link href="/">Show the latest brief</Link>
      </>
    );
  }

  const { brief, dates } = result;
  return (
    <>
      <div className="page-heading">
        <h1>Data as of {formatDate(brief.date)}</h1>
        <DatePicker dates={dates} selected={brief.date} />
      </div>
      {brief.cards.length === 0 ? <EmptyBrief /> : <CardGrid cards={brief.cards} />}
    </>
  );
}

async function loadBrief(date?: string) {
  try {
    const [brief, dates] = await Promise.all([getBrief(date), getBriefDates()]);
    return { brief, dates };
  } catch (error) {
    if (error instanceof ApiError) return { error: error.message };
    throw error;
  }
}

function CardGrid({ cards }: { cards: BriefCard[] }) {
  return (
    <div className="card-grid">
      {cards.map((card) => (
        <BriefCardView key={card.symbol} card={card} />
      ))}
    </div>
  );
}

function EmptyBrief() {
  return (
    <div className="notice">
      <p>Your watchlist is empty, so there is nothing to report yet.</p>
      <Link className="button" href="/watchlist">Add stocks</Link>
    </div>
  );
}
