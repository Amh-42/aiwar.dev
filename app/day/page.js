import { Inter } from 'next/font/google';
import SiteNav from '../components/SiteNav';
import Reveal from '../Reveal';
import Link from 'next/link';
import CrownDay from './CrownDay';
import { lock, unlock } from './actions';
import { isUnlocked } from '../../lib/dayAuth';
import { crownConfigured, getDayWithEdges } from '../../lib/crown';
import { END, START, addDays, addisNow, clampDate, isIsoDate } from '../../lib/crownDay';
import './day.css';

// The sheet's own face — the printed A5 is set in Inter, so is this.
const inter = Inter({ subsets: ['latin'], weight: ['500', '600', '700', '800'], variable: '--f-sheet', display: 'swap' });

export const dynamic = 'force-dynamic';

export const metadata = {
  title: 'The Crown Protocol — aiwar.dev',
  description: 'Five years, one day at a time. Private.',
  robots: { index: false, follow: false, nocache: true },
};

function Gate({ bad, configured }) {
  return (
    <section className="page-head">
      <div className="wrap wrap--read">
        <p className="eyebrow rise">pinned above the desk</p>
        <h1 className="h-hand rise">The Ideal Day</h1>
        <p className="lede rise">
          One sheet, one day, repeated. This one is mine, so it is behind a key.
        </p>

        <form action={unlock} className="day-gate rise">
          <span className="pin" aria-hidden="true" />
          <label className="sub-label" htmlFor="day-key">
            Key
          </label>
          <div className="sub-row">
            <input
              id="day-key"
              className="sub-input"
              type="password"
              name="key"
              placeholder="the key"
              autoComplete="current-password"
              autoFocus
              required
            />
            <button className="sub-btn" type="submit" disabled={!configured}>
              Open
            </button>
          </div>
          {!configured ? (
            <p className="sub-help sub-err">IDEAL_DAY_KEY is not set on this deployment.</p>
          ) : bad ? (
            <p className="sub-help sub-err">Not it. Try again.</p>
          ) : (
            <p className="sub-help">Sets one cookie, for a year, on this browser only.</p>
          )}
        </form>
      </div>
    </section>
  );
}

// Only ever called for unlocked visitors: this is where the schedule is
// decrypted and handed to the page.
async function Crown({ d }) {
  const today = addisNow().iso;
  const asked = isIsoDate(d) ? d : null;

  if (!asked && today > END) {
    return (
      <div className="day-stage">
        <article className="a5 a5--done">
          <p className="kicker">
            <span className="kdot" />
            The Crown Protocol
          </p>
          <h2 className="ttl">Protocol complete.</h2>
          <p className="sub">Year 6, Day 1.</p>
          <p className="day-nav">
            <Link href={`/day?d=${END}`}>← the last day</Link>
          </p>
        </article>
      </div>
    );
  }

  if (!crownConfigured()) {
    return <p className="note-text day-note">CROWN_DATA_KEY is not set on this deployment.</p>;
  }

  const date = clampDate(asked || today);
  const data = await getDayWithEdges(date);
  if (!data) return <p className="note-text day-note">No page in the book for {date}.</p>;

  const isToday = date === today;
  return (
    <>
      <nav className="day-nav" aria-label="Days">
        {date > START ? <Link href={`/day?d=${addDays(date, -1)}`}>← Day {data.day.n - 1}</Link> : <span />}
        {isToday ? <span className="is-here">today</span> : <Link href="/day">Today</Link>}
        {date < END ? <Link href={`/day?d=${addDays(date, 1)}`}>Day {data.day.n + 1} →</Link> : <span />}
      </nav>
      <CrownDay
        key={date}
        day={data.day}
        prevLast={data.prevLast}
        nextWake={data.nextWake}
        isToday={isToday}
        follow={isToday && !asked}
      />
    </>
  );
}

export default async function DayPage({ searchParams }) {
  const sp = await searchParams;
  const configured = Boolean(process.env.IDEAL_DAY_KEY);
  const open = configured && (await isUnlocked());

  return (
    <main>
      <Reveal />
      <SiteNav current="/day" />
      {open ? (
        <>
          <section className="page-head day-head">
            <div className="wrap">
              <p className="eyebrow">pinned above the desk · live</p>
              <h1 className="h-hand">The Crown Protocol</h1>
              <p className="note-text day-note">
                Five years, one day at a time. The blue line is now.
              </p>
            </div>
          </section>
          <div className={`wrap ${inter.variable}`}>
            <Crown d={sp?.d} />
            <form action={lock} className="day-lock">
              <button type="submit">take it down</button>
            </form>
          </div>
        </>
      ) : (
        <Gate bad={Boolean(sp?.bad)} configured={configured} />
      )}
    </main>
  );
}
