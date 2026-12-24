import Reveal from '../Reveal';
import Footer from '../components/Footer';
import SiteNav from '../components/SiteNav';
import WorkList from './WorkList';
import { BUILDS, STATUS } from '../../lib/builds';
import './work.css';

export const metadata = {
  title: 'Work — aiwar.dev',
  description: 'Live products and system designs: payments, AI agents, real-time and data platforms.',
};

export default function WorkPage() {
  const builds = BUILDS.map((b) => ({
    slug: b.slug,
    name: b.name,
    tagline: b.tagline,
    status: b.status,
    label: STATUS[b.status].label,
    text: [b.name, b.tagline, b.summary, b.design?.name, ...b.jobs, ...b.arch.map((a) => a[1])].join(' ').toLowerCase(),
  }));

  return (
    <main>
      <Reveal />
      <SiteNav current="/work" />
      <section className="page-head">
        <div className="wrap">
          <h1 className="h-hand">Work</h1>
          <p className="note-text" style={{ maxWidth: '60ch' }}>
            Every card says what it is. Live things you can use now. Designs show the architecture,
            the hard problems and how I would solve them.
          </p>
          <WorkList builds={builds} />
        </div>
      </section>
      <Footer />
    </main>
  );
}
