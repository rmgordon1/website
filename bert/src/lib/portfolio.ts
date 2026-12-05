/**
 * Portfolio helpers: turn a project's short media names into CDN URLs, and lay
 * its pieces out as a collage.
 *
 * Naming scheme (CDN, under portfolio/<slug>/):
 *   <slug>_render_01.webp         full size, opened in the pop-up
 *   <slug>_render_01_1600.webp    the collage copy
 *   <slug>_video_01.mp4           (+ .webm when transparent)
 *   <slug>_video_01_poster.webp   shown until the video loads
 *   <slug>_model_01.glb
 *   <slug>_model_01_still.webp    render of the model for the collage (A18)
 *   <slug>_reference_01.jpg
 *   <slug>_tv.webm (+ .mp4)      optional frame in front of every video (TV)
 * Sizes come from src/data/portfolio-sizes.json (tools/portfolio-sizes.py).
 */
import sizes from '../data/portfolio-sizes.json';
import { mediaUrl } from '../config/site';

type Kind = 'render' | 'video' | 'model' | 'reference';

export type MediaEntry =
  | string
  | {
      name?: string;
      src?: string;
      kind?: Kind;
      transparent?: boolean;
      alt?: string;
      width?: number;
      height?: number;
      crop?: number;
    };

export interface Piece {
  kind: Kind;
  /** Width / height. */
  ar: number;
  alt: string;
  /** Collage image (or video poster / model still). Missing: show a panel. */
  thumb?: string;
  /** Pop-up: image URL, or the model's .glb. */
  full?: string;
  /** Videos: plain mp4, or webm + mp4 when transparent. */
  mp4?: string;
  webm?: string;
  transparent?: boolean;
  /** Videos shown inside a frame (the TV). */
  tv?: TvFrame;
  /** Videos: show only a centred part, this shape (width / height). */
  crop?: number;
}

export interface TvFrame {
  webm: string;
  mp4: string;
  /** CSS custom properties placing the screen inside the frame. */
  style: string;
}

export interface TvConfig {
  screen: { left: number; top: number; width: number; height: number };
}

/** Grow the video a little past the frame's window so no gap shows at its edges. */
const TV_BLEED = 0.3;

export function tvFrame(slug: string, tv: TvConfig | undefined): TvFrame | undefined {
  if (!tv) return undefined;
  const { left, top, width, height } = tv.screen;
  const base = mediaUrl(`/portfolio/${slug}/${slug}_tv`);
  const pct = (n: number) => `${n.toFixed(2)}%`;
  return {
    webm: `${base}.webm`,
    mp4: `${base}.mp4`,
    style: [
      `--tv-l: ${pct(left - TV_BLEED)}`,
      `--tv-t: ${pct(top - TV_BLEED)}`,
      `--tv-w: ${pct(width + 2 * TV_BLEED)}`,
      `--tv-h: ${pct(height + 2 * TV_BLEED)}`,
    ].join('; '),
  };
}

const SIZES = sizes as Record<string, [number, number]>;
const size = (path: string) => SIZES[path];

export function resolveMedia(slug: string, title: string, entry: MediaEntry, tv?: TvFrame): Piece {
  const e = typeof entry === 'string' ? { name: entry } : entry;
  const name = e.name ?? '';
  const kind = (e.kind ?? name.split('_')[0]) as Kind;
  const n = name.split('_')[1] ?? '';
  const alt = e.alt ?? `${title}, ${kind === 'render' ? 'render' : kind} ${Number(n) || ''}`.trim();

  if (e.src) {
    // A file elsewhere on the CDN (e.g. homepage/underwater).
    const base = mediaUrl(`/${e.src}`);
    return {
      kind, alt, ar: (e.width ?? 16) / (e.height ?? 9),
      transparent: e.transparent, mp4: `${base}.mp4`, webm: e.transparent ? `${base}.webm` : undefined,
      full: kind === 'video' ? undefined : base, tv: kind === 'video' ? tv : undefined,
    };
  }

  const file = `${slug}/${slug}_${name}`;
  const url = (suffix: string) => mediaUrl(`/portfolio/${file}${suffix}`);
  const ratio = (path: string, fallback = 1) => {
    const s = size(path);
    return s ? s[0] / s[1] : fallback;
  };

  switch (kind) {
    case 'render':
      return { kind, alt, ar: ratio(`${file}_1600.webp`), thumb: url('_1600.webp'), full: url('.webp') };
    case 'reference':
      return { kind, alt, ar: ratio(`${file}.jpg`), thumb: url('.jpg'), full: url('.jpg') };
    case 'video':
      return {
        kind, alt, ar: e.crop ?? ratio(`${file}_poster.webp`, 16 / 9), crop: e.crop, thumb: url('_poster.webp'),
        mp4: url('.mp4'), webm: e.transparent ? url('.webm') : undefined, transparent: e.transparent, tv,
      };
    case 'model': {
      const still = `${file}_still.webp`;
      return { kind, alt, ar: ratio(still, 1), thumb: size(still) ? url('_still.webp') : undefined, full: url('.glb') };
    }
    default:
      throw new Error(`portfolio/${slug}: can't tell the kind of "${name}" (use render_, video_, model_ or reference_)`);
  }
}

/* ------------------------------------------------------------------ *
 * Collage layout
 *
 * Pieces go into rows. Every cell in a row has the same height and the row
 * fills the width (each cell is `flex: <aspect>` with that aspect ratio), so
 * the layout is computed once, in aspect units, and scales to any width.
 * Leftover width in a row goes to filler: the sub's control panels
 * (portfolio/images/detail_*). A filler cell is split into FILLER_LINES strips,
 * each holding a few whole panels (rotated to suit) at the strip's height.
 * Panels are never cropped: what a strip's panels don't cover becomes even
 * spacing between them.
 * ------------------------------------------------------------------ */

export interface FillerTile {
  src: string;
  /** Quarter turns: 0, 1 (90°), 2 (180°), 3 (270°). */
  turn: number;
  /** Aspect (width / height) of the tile as shown, after turning. */
  ar: number;
  /** Glow layers over the panel's lights (tools/portfolio-glow.py), each
   * pulsing on its own timing: duration and start offset in seconds. */
  glows: { src: string; dur: number; delay: number }[];
}

export type Cell =
  | { type: 'piece'; ar: number; piece: Piece }
  | { type: 'filler'; ar: number; lines: FillerTile[][] }
  | { type: 'soon'; ar: number };

// glow: how many glow layers the panel has (detail_<name>_glow_<n>.webp).
const FILLERS = [
  { name: 'detail_buttons', ar: 1162 / 1769, glow: 2 },
  { name: 'detail_dial', ar: 1162 / 1699, glow: 0 },
  { name: 'detail_gauges', ar: 2125 / 905, glow: 0 },
  { name: 'detail_keys', ar: 2163 / 1113, glow: 2 },
  { name: 'detail_switches', ar: 3269 / 1060, glow: 2 },
];
const GLOWS = Object.fromEntries(FILLERS.map((f) => [f.name, f.glow]));

/** Strips per filler cell: panels are 1/FILLER_LINES of the row's height. */
const FILLER_LINES = 2;
/** Share of a strip's width the panels may take; the rest is room for the gaps between them. */
const FILLER_FILL = 0.9;
const MAX_PER_LINE = 4;

/** Small seeded PRNG, so a project's collage is the same on every build. */
function rng(seed: string) {
  let h = 2166136261;
  for (const c of seed) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  return () => {
    h = Math.imul(h ^ (h >>> 15), 2246822507);
    h = Math.imul(h ^ (h >>> 13), 3266489909);
    return ((h ^= h >>> 16) >>> 0) / 4294967296;
  };
}

/** Every panel in both orientations, upright (turn 0/2) and sideways (turn 1/3). */
const ORIENTED = FILLERS.flatMap((f) => [
  { name: f.name, sideways: false, ar: f.ar },
  { name: f.name, sideways: true, ar: 1 / f.ar },
]);

/**
 * Fill one strip of aspect `ar` (width / height) with whole panels: the
 * combination of up to MAX_PER_LINE that covers the most width without going
 * over, preferring panels not used nearby.
 */
function fillLine(ar: number, rand: () => number, avoid: Set<string>): FillerTile[] {
  const budget = ar * FILLER_FILL;
  let best: { picks: number[]; score: number } | undefined;
  const walk = (picks: number[], from: number, sum: number) => {
    if (picks.length) {
      const names = picks.map((i) => ORIENTED[i].name);
      const repeats = names.length - new Set(names).size;
      const stale = names.filter((n) => avoid.has(n)).length;
      const score = (budget - sum) / budget + repeats * 0.15 + stale * 0.08 + rand() * 0.06;
      if (!best || score < best.score) best = { picks: [...picks], score };
    }
    if (picks.length === MAX_PER_LINE) return;
    for (let i = from; i < ORIENTED.length; i++) {
      if (sum + ORIENTED[i].ar > budget) continue;
      picks.push(i);
      walk(picks, i, sum + ORIENTED[i].ar);
      picks.pop();
    }
  };
  walk([], 0, 0);
  // Nothing fits (a very narrow strip): the slimmest panel, shrunk to fit.
  const picks = best?.picks ?? [ORIENTED.reduce((m, o, i) => (o.ar < ORIENTED[m].ar ? i : m), 0)];
  // Shuffle the order and pick which way each panel faces.
  for (let i = picks.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [picks[i], picks[j]] = [picks[j], picks[i]];
  }
  return picks.map((i) => {
    const o = ORIENTED[i];
    avoid.add(o.name);
    return {
      src: mediaUrl(`/portfolio/images/${o.name}.webp`),
      turn: (o.sideways ? 1 : 0) + (rand() < 0.5 ? 2 : 0),
      ar: o.ar,
      // Slow pulses, 4–9 s, started at random points so nothing is in step.
      glows: Array.from({ length: GLOWS[o.name] }, (_, k) => {
        const dur = 4 + rand() * 5;
        return {
          src: mediaUrl(`/portfolio/images/${o.name}_glow_${k + 1}.webp`),
          dur: Math.round(dur * 10) / 10,
          delay: -Math.round(rand() * dur * 10) / 10,
        };
      }),
    };
  });
}

/** Fill a filler cell of aspect `ar`: FILLER_LINES strips, each FILLER_LINES times as wide (in strip heights). */
function fillerFor(ar: number, rand: () => number, avoid: Set<string>): FillerTile[][] {
  return Array.from({ length: FILLER_LINES }, () => fillLine(ar * FILLER_LINES, rand, avoid));
}

/**
 * Lay out a project's pieces.
 * Each row aims for a total aspect of 3.6–4.2: about two 16:9 renders side by
 * side. Pieces fill it in order and filler takes what's left, at the start,
 * end or between pieces. A piece alone on its row gets at most MAX_ALONE of
 * filler, split between both sides, so the art stays the main thing.
 */
const MAX_ALONE = 1.4;

export function layoutCollage(slug: string, pieces: Piece[], placeholder = false): Cell[][] {
  const rand = rng(slug);
  const items: Cell[] = pieces.map((piece) => ({ type: 'piece', ar: piece.ar, piece }));
  if (placeholder || items.length === 0) items.push({ type: 'soon', ar: 16 / 9 });

  const rows: Cell[][] = [];
  const used = new Set<string>();
  let i = 0;
  while (i < items.length) {
    const target = 3.6 + rand() * 0.6;
    const row: Cell[] = [items[i++]];
    let sum = row[0].ar;
    while (i < items.length && sum + items[i].ar <= target + 0.25) {
      sum += items[i].ar;
      row.push(items[i++]);
    }

    let gap = target - sum;
    if (row.length === 1) gap = Math.min(gap, MAX_ALONE);
    if (gap >= 0.3) {
      // Very wide gaps get two filler cells, one each side.
      const parts = gap > 1.2 ? [gap * (0.4 + rand() * 0.2), 0] : [gap];
      if (parts.length === 2) parts[1] = gap - parts[0];
      const fillers: Cell[] = parts.map((ar) => {
        if (used.size > 3) used.clear();
        return { type: 'filler', ar, lines: fillerFor(ar, rand, used) };
      });
      if (fillers.length === 2) {
        row.unshift(fillers[0]);
        row.push(fillers[1]);
      } else {
        const at = Math.floor(rand() * (row.length + 1));
        row.splice(at, 0, fillers[0]);
      }
    }
    rows.push(row);
  }
  return rows;
}

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const fmt = (ym: string) => {
  const [y, m] = ym.split('-').map(Number);
  return { y, m: MONTHS[m - 1] };
};

/** "Sep 2026", or "Oct – Nov 2025" / "Dec 2025 – Jan 2026" for a range. */
export function formatDates(date: string, dateStart?: string): string {
  const end = fmt(date);
  if (!dateStart || dateStart === date) return `${end.m} ${end.y}`;
  const start = fmt(dateStart);
  return start.y === end.y ? `${start.m} – ${end.m} ${end.y}` : `${start.m} ${start.y} – ${end.m} ${end.y}`;
}
