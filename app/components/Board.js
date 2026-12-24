'use client';

import { useEffect, useRef } from 'react';

const NOTES = [
  { title: 'Chapa', text: 'Payments backend in Go. Webhooks that have to be right every time.', href: 'https://chapa.co', link: 'chapa.co', tone: 'yellow', x: 0, y: 4, tilt: -2 },
  { title: 'Synheart', text: 'AI research. Reading human state from a heartbeat, and arguing with sensors.', href: 'https://synheart.ai', link: 'synheart.ai', tone: 'blue', x: 76, y: 0, tilt: 1.5 },
  { title: 'Ageligil', text: 'Online ordering and daily management for food businesses.', href: 'https://ageligil.com', link: 'ageligil.com', tone: 'white', x: 2, y: 40, tilt: 1 },
  { title: 'Anipreneur', text: 'Self-improvement taught through anime characters. No face, no camera.', href: 'https://anipreneur.com', link: 'anipreneur.com', tone: 'white', x: 75, y: 37, tilt: -1.5 },
  { title: 'InlinkAI', text: 'My AI agency. Support and follow-up that answers before I wake up.', href: 'https://inlinkai.com', link: 'inlinkai.com', tone: 'blue', x: 8, y: 73, tilt: -1 },
  { title: '@aiwar_dev', text: 'Short posts about whatever broke this morning.', href: 'https://t.me/aiwar_dev', link: 'Read on Telegram', tone: 'yellow', x: 70, y: 74, tilt: 2 },
];

// Notes are only movable where they float; below this they stack.
const floating = () => window.matchMedia('(min-width: 901px)').matches;

export default function Board({ children }) {
  const board = useRef(null);
  const moves = useRef(NOTES.map(() => ({ x: 0, y: 0 })));
  const grab = useRef(null);

  // Positions change on every pointer move, so they are written straight to the DOM.
  const draw = () => {
    const root = board.current;
    if (!root) return;
    const box = root.getBoundingClientRect();
    const dot = root.querySelector('.dot').getBoundingClientRect();
    const hx = dot.left + dot.width / 2 - box.left;
    const hy = dot.top + dot.height / 2 - box.top;
    const paths = root.querySelectorAll('.board-thread path');
    root.querySelectorAll('.pinned').forEach((el, i) => {
      const { x, y } = moves.current[i];
      el.style.translate = floating() ? `${x}px ${y}px` : '';
      const r = el.getBoundingClientRect();
      const ex = r.left + r.width / 2 - box.left;
      const ey = r.top - box.top;
      const sag = Math.max(0, 90 - Math.hypot(ex - hx, ey - hy) / 8);
      paths[i].setAttribute('d', `M${hx} ${hy} Q${(hx + ex) / 2} ${(hy + ey) / 2 + sag} ${ex} ${ey}`);
    });
  };

  useEffect(() => {
    draw();
    const watcher = new ResizeObserver(draw);
    watcher.observe(board.current);
    document.fonts.ready.then(draw);
    return () => watcher.disconnect();
  }, []);

  const down = (i) => (e) => {
    if (e.target.closest('a') || !floating()) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    grab.current = { i, x: e.clientX - moves.current[i].x, y: e.clientY - moves.current[i].y };
  };
  const move = (e) => {
    const g = grab.current;
    if (!g) return;
    moves.current[g.i] = { x: e.clientX - g.x, y: e.clientY - g.y };
    draw();
  };
  const up = () => {
    grab.current = null;
  };
  const key = (i) => (e) => {
    const step = { ArrowLeft: [-20, 0], ArrowRight: [20, 0], ArrowUp: [0, -20], ArrowDown: [0, 20] }[e.key];
    if (!step || !floating()) return;
    e.preventDefault();
    const m = moves.current[i];
    moves.current[i] = { x: m.x + step[0], y: m.y + step[1] };
    draw();
  };
  const tidy = () => {
    moves.current = NOTES.map(() => ({ x: 0, y: 0 }));
    draw();
  };

  return (
    <div className="pinboard" ref={board}>
      <svg className="board-thread" aria-hidden="true">
        {NOTES.map((n) => (
          <path key={n.title} pathLength="1" />
        ))}
      </svg>

      <div className="pinboard-centre">{children}</div>

      {NOTES.map((n, i) => (
        <article
          key={n.title}
          className={`pinned pinned--${n.tone}`}
          style={{ left: `${n.x}%`, top: `${n.y}%`, rotate: `${n.tilt}deg` }}
          tabIndex={0}
          aria-label={`${n.title}. Use arrow keys to move this note.`}
          onPointerDown={down(i)}
          onPointerMove={move}
          onPointerUp={up}
          onPointerCancel={up}
          onKeyDown={key(i)}
        >
          <span className="pin" aria-hidden="true" />
          <h2>{n.title}</h2>
          <p>{n.text}</p>
          <a href={n.href} target="_blank" rel="noopener noreferrer">
            {n.link}
          </a>
        </article>
      ))}

      <p className="pinboard-hint">
        Drag a note. The thread holds. <button type="button" onClick={tidy}>Tidy the wall</button>
      </p>
    </div>
  );
}
