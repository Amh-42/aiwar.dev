import Link from 'next/link';
import { notFound } from 'next/navigation';
import Reveal from '../../Reveal';
import Footer from '../../components/Footer';
import SiteNav from '../../components/SiteNav';
import { BUILDS, STATUS, getBuild } from '../../../lib/builds';
import '../work.css';

export const dynamicParams = false;

export function generateStaticParams() {
  return BUILDS.map((b) => ({ slug: b.slug }));
}

export async function generateMetadata({ params }) {
  const b = getBuild((await params).slug);
  return b ? { title: `${b.name} — aiwar.dev`, description: b.summary } : {};
}

function Pairs({ rows, cols }) {
  return (
    <div className="work-table rise">
      <table>
        <thead>
          <tr>
            {cols.map((c) => (
              <th key={c}>{c}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r[0]}>
              {r.map((c, i) => (
                <td key={i}>{c}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function List({ items }) {
  return (
    <ul className="now-list rise">
      {items.map((i) => (
        <li key={i}>{i}</li>
      ))}
    </ul>
  );
}

export default async function BuildPage({ params }) {
  const b = getBuild((await params).slug);
  if (!b) notFound();

  return (
    <main>
      <Reveal />
      <SiteNav current="/work" />

      <section className="page-head">
        <div className="wrap">
          <p className="eyebrow rise">
            <Link href="/work">← all work</Link>
          </p>
          <span className={`stamp stamp--${b.status} rise`}>
            {STATUS[b.status].label} · {STATUS[b.status].note}
          </span>
          <h1 className="h-hand rise">{b.name}</h1>
          <p className="note-text rise" style={{ maxWidth: '60ch', fontSize: '1.15rem' }}>
            {b.summary}
          </p>
          {b.url ? (
            <a className="btn rise" href={b.url} target="_blank" rel="noopener noreferrer">
              Visit the site
            </a>
          ) : null}
        </div>
      </section>

      <div className="tear" aria-hidden="true" />

      <section>
        <div className="wrap">
          {b.design ? (
            <>
              <h2 className="h-hand rise">Designed next: {b.design.name}</h2>
              <p className="eyebrow rise">everything below is planned, not shipped</p>
              <p className="rise">{b.design.summary}</p>
            </>
          ) : (
            <>
              {b.today ? <p className="rise">{b.today}</p> : null}
              <h2 className="h-hand rise">The design</h2>
            </>
          )}

          <h3 className="work-h">What it guarantees when finished</h3>
          <List items={b.features} />

          <h3 className="work-h">Architecture</h3>
          <Pairs rows={b.arch} cols={['Part', 'Choice', 'Why']} />

          <h3 className="work-h">The hard problems</h3>
          <Pairs rows={b.hard} cols={['Problem', 'Approach']} />

          <h3 className="work-h">Example scenario</h3>
          <pre className="work-pre rise">{b.example}</pre>

          <h3 className="work-h">Useful for</h3>
          <List items={b.jobs} />
        </div>
      </section>

      <Footer />
    </main>
  );
}
