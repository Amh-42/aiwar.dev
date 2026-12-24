'use client';

import Link from 'next/link';
import { useState } from 'react';

const FILTERS = [
  { label: 'Everything', statuses: null },
  { label: 'Running today', statuses: ['live', 'team', 'prototype'] },
  { label: 'Designed', statuses: ['site', 'designed'] },
];

export default function WorkList({ builds }) {
  const [filter, setFilter] = useState(FILTERS[0]);
  const [query, setQuery] = useState('');
  // Drop a plural s so "payments" also finds "payment".
  const words = query.toLowerCase().split(/\s+/).filter(Boolean).map((w) => (w.length > 3 ? w.replace(/s$/, '') : w));
  const shown = builds.filter(
    (b) => (!filter.statuses || filter.statuses.includes(b.status)) && words.every((w) => b.text.includes(w))
  );

  return (
    <>
      <div className="work-tools">
        <input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search: payments, agent, Telegram, maps"
          aria-label="Search projects"
        />
        {FILTERS.map((f) => (
          <button type="button" key={f.label} aria-pressed={f === filter} onClick={() => setFilter(f)}>
            {f.label}
          </button>
        ))}
      </div>
      <p aria-live="polite">{shown.length ? `${shown.length} of ${builds.length} projects` : 'Nothing matches. Try a shorter word.'}</p>
      <div className="cards">
        {shown.map((b) => (
          <Link className="card work-card" href={`/work/${b.slug}`} key={b.slug}>
            <span className={`stamp stamp--${b.status}`}>{b.label}</span>
            <h3>{b.name}</h3>
            <p>{b.tagline}</p>
          </Link>
        ))}
      </div>
    </>
  );
}
