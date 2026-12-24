import builds from '../data/builds.json';

// What each status promises a reader. A build is only "live" when it can be used today.
export const STATUS = {
  live: { label: 'Live', note: 'In use today' },
  team: { label: 'Team project', note: 'Built with others' },
  prototype: { label: 'Prototype', note: 'Runs, not finished' },
  site: { label: 'Site live', note: 'Platform designed, not built' },
  designed: { label: 'Designed', note: 'Specified, not built yet' },
};

export const BUILDS = builds;
export const getBuild = (slug) => builds.find((b) => b.slug === slug);
