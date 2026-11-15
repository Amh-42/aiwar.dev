'use client';

import { useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { ICONS } from '../../lib/idealDayIcons';
import { TOTAL, addisNow, buildBlocks, fmtDur, hhmm, locate } from '../../lib/crownDay';

function Icon({ name, className }) {
  return (
    <svg viewBox="0 0 256 256" fill="currentColor" className={className} aria-hidden="true">
      <path d={ICONS[name]} />
    </svg>
  );
}

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const longDate = (iso) => `${+iso.slice(8, 10)} ${MONTHS[+iso.slice(5, 7) - 1]} ${iso.slice(0, 4)}`;

function Row({ b, active, past, progress, left, clock, open, onToggle }) {
  const cls = ['r', b.tone, active ? 'is-now' : '', past ? 'is-past' : '', b.marker ? 'is-marker' : '', open ? 'is-open' : ''].join(' ');
  return (
    <div
      className={cls}
      aria-current={active ? 'time' : undefined}
      role="button"
      tabIndex={0}
      aria-expanded={open}
      onClick={onToggle}
      onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && (e.preventDefault(), onToggle())}
    >
      {active ? (
        <span className="track" aria-hidden="true">
          <span className="bar" style={{ width: `${progress * 100}%` }} />
          <span className={`cursor ${progress > 0.7 ? 'flip' : ''}`} style={{ left: `${progress * 100}%` }}>
            <i>{clock}</i>
          </span>
        </span>
      ) : null}
      <div className="t">{b.t}</div>
      <div className="i">
        <Icon name={b.icon} />
      </div>
      <div className="b">
        <b>{b.b}</b>
        {b.o ? <span className="o">{b.o}</span> : null}
      </div>
      <div className="d">{active ? `${fmtDur(left)} left` : b.marker ? '' : fmtDur(b.mins)}</div>
    </div>
  );
}

/**
 * One day of the Crown Protocol on the pinned sheet. Server-rendered static
 * (no clock); on today's page the client lays the live "now" on it, ticking
 * every 15s on Addis wall-clock. `follow` (today's page, no ?d) refreshes
 * from the server when Addis passes midnight.
 */
export default function CrownDay({ day, prevLast, nextWake, isToday, follow }) {
  const router = useRouter();
  const [now, setNow] = useState(null);
  const [open, setOpen] = useState(() => new Set());
  const refreshed = useRef(null);

  useEffect(() => {
    if (!isToday) return undefined;
    const tick = () => {
      const a = addisNow();
      setNow(a);
      if (follow && a.iso !== day.date && refreshed.current !== a.iso) {
        refreshed.current = a.iso;
        router.refresh();
      }
    };
    tick();
    const id = window.setInterval(tick, 15000);
    const onVis = () => document.visibilityState === 'visible' && tick();
    document.addEventListener('visibilitychange', onVis);
    return () => {
      window.clearInterval(id);
      document.removeEventListener('visibilitychange', onVis);
    };
  }, [isToday, follow, day.date, router]);

  const { markers, blocks } = buildBlocks(day.rows, nextWake);
  const live = Boolean(isToday && now && now.iso === day.date);
  const clock = live ? now.clock : '––:––';
  const loc = live ? locate(blocks, prevLast, now.min) : { active: null, next: null, progress: 0, left: 0 };
  const a = loc.active;
  const toggle = (key) => () =>
    setOpen((s) => {
      const n = new Set(s);
      n.has(key) ? n.delete(key) : n.add(key);
      return n;
    });

  return (
    <div className="day-stage">
      <article className="a5" aria-label={`Crown Protocol, day ${day.n}`}>
        {/* 1. Header */}
        <p className="kicker">
          <span className="kdot" />
          The Crown Protocol · Year {day.y}
          <span className="rank" title="Rank">{day.rank}</span>
        </p>
        <h2 className="ttl">
          Day {day.n} <span className="of">of {TOTAL.toLocaleString('en-US')}</span>
        </h2>
        <p className="sub">
          {day.wd} · {longDate(day.date)}
        </p>
        <p className="anchors">
          <span>
            <b>Hijri</b> {day.hijri}
          </span>
          <span>
            <b>EC</b> {day.ec}
          </span>
          <span>
            <b>Month {day.m}</b> {day.mt}
          </span>
        </p>
        {day.tags.length ? (
          <p className="tags">
            {day.tags.map((t) => (
              <span key={t}>{t}</span>
            ))}
          </p>
        ) : null}
        {day.cmd ? <p className="cmd">{day.cmd}</p> : null}

        {/* 2. NOW — only on today's page */}
        {isToday ? (
          <div className={`now ${a ? a.tone : 'gap'} ${live ? '' : 'is-wait'}`} role="status" aria-live="polite">
            <div className="now-top">
              <span className="now-k">
                <span className="kdot live" />
                Now · {clock}
                <span className="now-fri">Addis Ababa</span>
                {day.fast ? <span className="now-fri">Fasting</span> : null}
              </span>
              {live && a ? (
                <span className="now-day">
                  {a.t}–{hhmm(a.e)}
                  {a.overnight ? ' · from last night' : ''}
                </span>
              ) : null}
            </div>
            <div className="now-body">
              <div className="now-l">
                {live ? (
                  a ? (
                    <span className="now-t">
                      <Icon name={a.icon} className="now-i" />
                      {a.b}
                    </span>
                  ) : (
                    <span className="now-t">Before the first block</span>
                  )
                ) : (
                  <span className="now-t">reading the clock…</span>
                )}
              </div>
              <div className="now-r">
                {live ? (
                  <>
                    <b>{fmtDur(loc.left)}</b>
                    <span>{a ? 'left' : loc.next ? `until ${loc.next.b}` : ''}</span>
                  </>
                ) : null}
              </div>
            </div>
            {live && a?.o ? <p className="now-o">{a.o}</p> : null}
            {live && !a && markers.length ? (
              <p className="now-o">{markers.map((m) => `${m.t} · ${m.b}: ${m.o}`).join('\n')}</p>
            ) : null}
            {live ? (
              <p className="now-next">
                {loc.next ? (
                  <>
                    next · <b>{loc.next.t}</b> {loc.next.b}
                  </>
                ) : nextWake ? (
                  <>
                    next · <b>{nextWake}</b> tomorrow begins
                  </>
                ) : (
                  'the last night of the protocol'
                )}
              </p>
            ) : null}
            {live && a ? <span className="now-bar" style={{ width: `${loc.progress * 100}%` }} aria-hidden="true" /> : null}
          </div>
        ) : null}

        {/* 3. Timeline */}
        <div className="sheet">
          {markers.length ? (
            <>
              <div className="hd">
                <span>THE ORDERS</span>
                <i>not on the clock</i>
              </div>
              {markers.map((b, i) => (
                <Row key={`m${i}`} b={{ ...b, marker: true }} open={open.has(`m${i}`)} onToggle={toggle(`m${i}`)} />
              ))}
            </>
          ) : null}
          <div className="hd">
            <span>THE DAY</span>
            <i>wake to sleep · tap a block for the full orders</i>
          </div>
          {blocks.map((b) => {
            const isNow = live && a && !a.overnight && a.i === b.i;
            return (
              <Row
                key={`b${b.i}`}
                b={b}
                active={isNow}
                past={live && b.e <= now.min}
                progress={loc.progress}
                left={loc.left}
                clock={clock}
                open={open.has(`b${b.i}`)}
                onToggle={toggle(`b${b.i}`)}
              />
            );
          })}
        </div>

        {/* 4. The Work */}
        {day.work.length ? (
          <div className="works">
            <div className="hd">
              <span>THE WORK</span>
              <i>open a section</i>
            </div>
            {day.work.map((w) => (
              <details key={w.l}>
                <summary>{w.l}</summary>
                <p>{w.x}</p>
              </details>
            ))}
          </div>
        ) : null}

        {/* 5. Commandment */}
        {day.c ? (
          <div className="rules">
            <div className="rule">
              <b>Commandment {day.cn}.</b> {day.c}
            </div>
          </div>
        ) : null}
      </article>
    </div>
  );
}
