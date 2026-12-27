import { formatPercent, formatRatio, formatRupees } from '@/lib/format';
import type { BriefCard, Facts } from '@/lib/types';

const STATUS_LABEL = {
  NOT_ENOUGH_HISTORY: 'Not enough history',
  NO_TRADE: 'No data for this date',
};

export function BriefCardView({ card }: { card: BriefCard }) {
  // The API lists flags from the highest level down, so the first sets the accent.
  const level = card.flags[0]?.level ?? 'none';
  return (
    <article className={`card level-${level}`}>
      <header>
        <h2>{card.symbol}</h2>
        <p className="muted">{card.name} · {card.sector}</p>
      </header>
      {card.flags.length > 0 && (
        <ul className="flags" aria-label="Flags">
          {card.flags.map((flag) => (
            <li key={flag.code} className={`flag level-${flag.level}`}>{flag.label}</li>
          ))}
        </ul>
      )}
      {card.status !== 'OK' && <p className="status">{STATUS_LABEL[card.status]}</p>}
      <p>{card.sentence}</p>
      {card.facts && <FactList facts={card.facts} />}
    </article>
  );
}

function FactList({ facts }: { facts: Facts }) {
  const items = [
    ['Close', formatRupees(facts.close)],
    ['Day change', formatPercent(facts.dayChangePct)],
    ['Volume ratio', formatRatio(facts.volumeRatio)],
    ['20-day high', formatRupees(facts.high20)],
    ['20-day low', formatRupees(facts.low20)],
  ];
  return (
    <dl className="facts">
      {items.map(([label, value]) => (
        <div key={label}>
          <dt>{label}</dt>
          <dd>{value}</dd>
        </div>
      ))}
    </dl>
  );
}
