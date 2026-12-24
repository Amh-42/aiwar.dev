import Link from 'next/link';
import Reveal from '../Reveal';
import Footer from '../components/Footer';
import SiteNav from '../components/SiteNav';
import { BUILDS, STATUS } from '../../lib/builds';
import './work.css';

export const metadata = {
  title: 'Work — aiwar.dev',
  description: 'Live products and system designs: payments, AI agents, real-time and data platforms.',
};

const GROUPS = [
  { id: 'running', title: 'Running today', statuses: ['live', 'team', 'prototype'] },
  { id: 'next', title: 'Designed, ready to build', statuses: ['site', 'designed'] },
];

export default function WorkPage() {
  return (
    <main>
      <Reveal />
      <SiteNav current="/work" />

      <section className="page-head">
        <div className="wrap">
          <p className="eyebrow rise">the whole workbench</p>
          <h1 className="h-hand rise">Work</h1>
          <p className="note-text rise" style={{ maxWidth: '60ch' }}>
            Every card says what it is. Live things you can use now. Designs show the architecture,
            the hard problems and how I would solve them, before a line is written for you.
          </p>
        </div>
      </section>

      {GROUPS.map((g) => (
        <section key={g.id} id={g.id}>
          <div className="wrap">
            <h2 className="h-hand rise">{g.title}</h2>
            <div className="cards">
              {BUILDS.filter((b) => g.statuses.includes(b.status)).map((b) => (
                <Link className="card work-card rise" href={`/work/${b.slug}`} key={b.slug}>
                  <span className={`stamp stamp--${b.status}`}>{STATUS[b.status].label}</span>
                  <h3>{b.name}</h3>
                  <p>{b.tagline}</p>
                </Link>
              ))}
            </div>
          </div>
        </section>
      ))}

      <Footer />
    </main>
  );
}
