import Link from 'next/link';
import Reveal from './Reveal';
import Footer from './components/Footer';
import PostCard from './components/PostCard';
import SubscribeForm from './components/SubscribeForm';
import Board from './components/Board';
import SiteNav from './components/SiteNav';
import { BUILDS } from '../lib/builds';
import { allTopicsQuery, postsPageQuery, sentIssuesQuery } from '../lib/queries';
import { sanityFetch } from '../lib/sanity/fetch';
import { formatDate } from '../lib/browse';
import './work/work.css';

export const revalidate = 60;

const SIDE = [
  { title: 'aiwar.dev', body: 'A bot that reads AI news so I do not have to, summarises it, and posts it. Named before I had a website.' },
  { title: 'fact.et / forbes.et', body: 'Two Ethiopian business publications. Editorial systems, not just a blog with a nice header.' },
  { title: 'a second brain', body: 'A wiki that documents itself. Every session writes what changed. Slightly cursed, extremely useful.' },
];

/* Why the tool verdicts are worth anything: the four places they get tested.
   Domains, not a diary — what a reader needs to weigh the recommendation. */
const PROVING_GROUND = [
  {
    title: 'Production systems that cannot fail quietly',
    body: 'Payments backends, where a tool either survives real traffic and real money or it does not get used twice.',
  },
  {
    title: 'Applied AI research',
    body: 'Signal processing and model work against messy sensor data — the setting where most "AI-powered" tools quietly fall apart.',
  },
  {
    title: 'A content pipeline that runs unattended',
    body: 'Scripting, generation and rendering that has to work without a human watching. Great filter for anything that needs babysitting.',
  },
  {
    title: 'Client work with a deadline',
    body: 'Agency builds, where the question is never "is this interesting" but "does this ship on time".',
  },
];

export default async function Page() {
  const [postsRes, issues, topics] = await Promise.all([
    sanityFetch({
      query: postsPageQuery,
      params: { q: null, topic: null, start: 0, end: 3 },
      tags: ['content'],
    }),
    sanityFetch({ query: sentIssuesQuery, tags: ['content'] }),
    sanityFetch({ query: allTopicsQuery, tags: ['content'] }),
  ]);

  const posts = postsRes?.posts ?? [];
  const latestIssue = issues?.[0] ?? null;

  return (
    <main>
      <Reveal />

      <SiteNav current="/" />

      {/* ---------------- HERO ---------------- */}
      <section className="home-hero">
        <div className="wrap">
          <Board>
            <h1 className="lockup">
              <span className="lockup-l1">AI</span>
              <span className="lockup-l2">WAR</span>
              <span className="dot" aria-hidden="true" />
            </h1>
            <p className="hero-name">
              Anwar Misbah <span lang="am">አንዋር ሚስባህ, Addis Ababa</span>
            </p>
            <p className="hero-line">
              I build payment systems and AI, and I try to break both before anyone else does.
            </p>
            <p className="hero-news">
              <b>AI, Actually Useful.</b> Five tools I actually used this week, each with a verdict.
            </p>
            <SubscribeForm source="hero" cta="Send it to me" />
            <p className="hero-news">
              <Link href="/newsletter">See what&apos;s in it</Link>
            </p>
          </Board>
        </div>
      </section>

      <div className="tear" aria-hidden="true" />

      {/* ---------------- PROVING GROUND ---------------- */}
      <section id="now">
        <div className="wrap">
          <h2 className="h-hand rise">Everything gets tested on real work</h2>
          <p className="note-text rise" style={{ maxWidth: '58ch', fontSize: '1.1rem' }}>
            A tool recommendation is only worth what it was tested against. These are the four
            places anything I write about has to survive first.
          </p>
          <ul className="now-list rise">
            {PROVING_GROUND.map((n) => (
              <li key={n.title}>
                <b>{n.title}</b>
                {n.body}
              </li>
            ))}
          </ul>
          {latestIssue ? (
            <p className="now-latest rise">
              Latest issue —{' '}
              <Link href={`/newsletter/${latestIssue.slug}`}>
                #{latestIssue.number}: {latestIssue.subject}
              </Link>{' '}
              <span>{formatDate(latestIssue.issueDate)}</span>
            </p>
          ) : null}
        </div>
      </section>

      <div className="tear" aria-hidden="true" />

      {/* ---------------- RUNNING ---------------- */}
      <section id="ventures">
        <div className="wrap">
          <h2 className="h-hand rise">Running today</h2>
          <p className="note-text rise" style={{ maxWidth: '58ch', fontSize: '1.1rem' }}>
            Things you can open and use. <Link href="/work">See all {BUILDS.length} projects</Link>
          </p>
          <div className="cards">
            {BUILDS.filter((b) => b.status === 'live').map((b) => (
              <Link className="card work-card rise" href={`/work/${b.slug}`} key={b.slug}>
                <h3>{b.name}</h3>
                <p>{b.tagline}</p>
              </Link>
            ))}
          </div>
        </div>
      </section>

      <div className="tear" aria-hidden="true" />

      {/* ---------------- WRITING ---------------- */}
      <section id="writing">
        <div className="wrap">
          <h2 className="h-hand rise">Writing</h2>
          <p className="note-text rise" style={{ maxWidth: '56ch', fontSize: '1.1rem' }}>
            Written after the work, not instead of it.{' '}
            <Link href="/blog">All posts →</Link>
          </p>

          {posts.length === 0 ? (
            <div className="ph rise">
              The first post is being written.
              <em>Posts are authored in the Studio and appear here on publish.</em>
            </div>
          ) : (
            <div className="cards">
              {posts.map((p) => (
                <PostCard key={p.slug} post={p} />
              ))}
            </div>
          )}
        </div>
      </section>

      <div className="tear" aria-hidden="true" />

      {/* ---------------- SIDE PROJECTS ---------------- */}
      <section id="side">
        <div className="wrap">
          <h2 className="h-hand rise">And the rest of it</h2>
          <p className="note-text rise" style={{ maxWidth: '56ch', fontSize: '1.1rem' }}>
            Smaller things. Some earn money, some earned a lesson, all of them shipped.
          </p>

          <div className="cards">
            {SIDE.map((s) => (
              <article className="card rise" key={s.title}>
                <span className="tape" aria-hidden="true" />
                <h3>{s.title}</h3>
                <p>{s.body}</p>
              </article>
            ))}
          </div>
        </div>
      </section>

      <div className="tear" aria-hidden="true" />

      {/* ---------------- CHANNEL ---------------- */}
      <section id="channel">
        <div className="wrap">
          <div className="channel rise">
            <span className="pin pin--l" aria-hidden="true" />
            <span className="pin pin--r pin--blue" aria-hidden="true" />
            <h2>Saved Messages, out loud</h2>
            <p>
              I spent years sending every half-thought to Saved Messages. Thousands of messages,
              zero replies, very healthy. Now they go on a Telegram channel instead, four or five
              times a day, mostly about whatever broke that morning. The newsletter is the weekly
              edit of it — the part that survived the week.
            </p>
            <a className="btn" href="https://t.me/aiwar_dev" target="_blank" rel="noopener noreferrer">
              Read @aiwar_dev
            </a>
          </div>
        </div>
      </section>

      <Footer topics={topics} />
    </main>
  );
}
