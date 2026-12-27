'use client';

import { useRouter } from 'next/navigation';
import { useTransition } from 'react';
import { formatDate } from '@/lib/format';

/** A list of trading days, so a day without data cannot be picked. */
export function DatePicker({ dates, selected }: { dates: string[]; selected: string }) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  return (
    <label className="date-picker">
      Brief date
      <select
        value={selected}
        disabled={isPending}
        onChange={(event) => {
          const date = event.target.value;
          startTransition(() => router.push(`/?date=${date}`));
        }}
      >
        {dates.map((date) => (
          <option key={date} value={date}>{formatDate(date)}</option>
        ))}
      </select>
    </label>
  );
}
