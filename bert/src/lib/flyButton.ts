/**
 * The Portfolio ⇄ Home button flight.
 *
 * /home → /portfolio: the screen goes black behind the Portfolio button, the
 * button travels up to the top of the screen, then left into the corner, and
 * turns into the Home button. /portfolio then fades in behind it.
 * /portfolio → /home runs the same thing backwards.
 *
 * The button videos (homepage/final_portfolio_reverse, portfolio/images/home
 * and home_reverse) are all drawn on the cockpit's 1920×1080 canvas with the
 * button in the same box, BOX. Each one is shown through a window cut to that
 * box, at the cockpit's scale, so the button is the same size on both pages.
 */

/** The button's box on the 1920×1080 canvas (measured from the videos). */
export const BOX = { x: 488, y: 239, w: 216, h: 174 };

/** Gap between the Home button's screw frame and the corner of the screen, px. */
export const MARGIN = 16;

/** How thick the screw frame round the Home button shows, in px of the
 *  1920×1080 canvas (the CSS --t on .home-frame in portfolio.astro). */
export const FRAME_T = 24;

/** Where the Home button sits, from the top-left corner of the screen, at
 *  scale `u`: the margin, then the frame and the strip of screen inside its
 *  lip (221 of the frame render's 186 px thickness; see .home-screen). */
export function cornerOffset(u: number): number {
  return MARGIN + (221 / 186) * FRAME_T * u;
}

/** Timings in ms: black fade, each leg of the trip, the button swap, and the
 *  fade-in of the page on arrival. */
export const T = { fade: 200, leg: 400, swap: 200, reveal: 300 };

/** sessionStorage key telling the next page to fade in behind the button.
 *  The pages' inline head scripts read it too, under the same name. */
export const KEY = 'bert:fly';

export function reducedMotion(): boolean {
  return matchMedia('(prefers-reduced-motion: reduce)').matches;
}

/** A plain left click (not a new-tab click). */
export function plainClick(e: MouseEvent): boolean {
  return !e.defaultPrevented && e.button === 0 && !e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey;
}

export function setArrival(to: 'home' | 'portfolio'): void {
  try {
    sessionStorage.setItem(KEY, JSON.stringify({ to, at: Date.now() }));
  } catch {
    /* storage blocked: the next page just appears without the fade */
  }
}

export function prefetch(href: string): void {
  if (document.querySelector(`link[rel="prefetch"][href="${href}"]`)) return;
  const link = document.createElement('link');
  link.rel = 'prefetch';
  link.href = href;
  document.head.append(link);
}

/** Pick a source the browser can play. `alpha`: the clip is transparent, so
 *  Safari needs the HEVC mp4 (it claims WebM but drops the alpha). */
export function pickSrc(webm: string, mp4: string, alpha = false): string {
  if (alpha) return /^((?!chrome|android).)*safari/i.test(navigator.userAgent) ? mp4 : webm;
  return document.createElement('video').canPlayType('video/webm; codecs="vp9"') ? webm : mp4;
}

/** Resolve once the video has a frame to show, or after `ms` anyway. */
export function whenReady(video: HTMLVideoElement, ms: number): Promise<void> {
  if (video.readyState >= 2) return Promise.resolve();
  return new Promise((resolve) => {
    const done = () => {
      clearTimeout(timer);
      video.removeEventListener('loadeddata', done);
      resolve();
    };
    const timer = setTimeout(done, ms);
    video.addEventListener('loadeddata', done);
  });
}

/**
 * Where the cockpit's 16:9 frame sits in the viewport. Mirrors the
 * `.stage__frame` CSS in HomePage.astro, so /portfolio can work out where
 * the Portfolio screen will be without loading /home. On /home, measure the
 * frame instead.
 */
export function cockpitFrame(): { left: number; top: number; width: number } {
  const probe = document.createElement('div');
  probe.style.cssText =
    'position:fixed;top:0;left:0;width:100vw;height:100vh;height:100svh;visibility:hidden;pointer-events:none';
  document.body.append(probe);
  const { width: vw, height: svh } = probe.getBoundingClientRect();
  probe.remove();

  if (!matchMedia('(hover: none) and (pointer: coarse)').matches) {
    const width = Math.min(vw, (svh * 16) / 9);
    return { left: (vw - width) / 2, top: (svh - (width * 9) / 16) / 2, width };
  }
  const width = Math.min(Math.max(vw, (svh * 16) / 9), vw / 0.54, (svh / 0.42) * 16 / 9);
  return { left: (vw - width) / 2, top: Math.max(0, (svh - (width * 9) / 16) / 2), width };
}

/** Size and place a canvas video so BOX lands at the top left of its window. */
export function fitVideo(video: HTMLVideoElement, u: number): void {
  Object.assign(video.style, {
    position: 'absolute',
    left: `${-BOX.x * u}px`,
    top: `${-BOX.y * u}px`,
    width: `${1920 * u}px`,
    height: `${1080 * u}px`,
    maxWidth: 'none',
    objectFit: 'fill',
    opacity: '1',
    transition: 'none',
  });
}

/** A full-screen black layer, faded in. Sits under the flying button. */
export function blackOut(): HTMLDivElement {
  const cover = document.createElement('div');
  cover.style.cssText = 'position:fixed;inset:0;z-index:999;background:#000';
  cover.animate([{ opacity: 0 }, { opacity: 1 }], { duration: T.fade, easing: 'ease-out' });
  return cover;
}

/** The trip: two legs, `first` axis then the other, ending `dx`/`dy` px away. */
export function travel(el: HTMLElement, dx: number, dy: number, first: 'x' | 'y'): Promise<unknown> {
  const mid = first === 'y' ? `translate(0px, ${dy}px)` : `translate(${dx}px, 0px)`;
  return el.animate(
    [
      { transform: 'translate(0px, 0px)', easing: 'ease-in-out' },
      { transform: mid, easing: 'ease-in-out', offset: 0.5 },
      { transform: `translate(${dx}px, ${dy}px)` },
    ],
    { duration: T.leg * 2, fill: 'forwards' },
  ).finished;
}

/** Cross-fade from one video to another inside the flying button. */
export function swap(from: HTMLElement[], to: HTMLElement): Promise<unknown> {
  from.forEach((el) =>
    el.animate([{ opacity: getComputedStyle(el).opacity }, { opacity: 0 }], { duration: T.swap, fill: 'forwards' }),
  );
  return to.animate([{ opacity: 0 }, { opacity: 1 }], { duration: T.swap, fill: 'forwards' }).finished;
}

export const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));
