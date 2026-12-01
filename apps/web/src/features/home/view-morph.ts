/**
 * Runs a navigation inside a view transition so the shared elements (brand, map, form card) morph
 * into their places on the next page. Router updates are transitions, so flushSync cannot force
 * them: the transition waits until the new route has rendered, which HomePage reports via settleMorph.
 */
let settle: (() => void) | null = null;

export function morph(go: () => void) {
  const start = (document as Document & { startViewTransition?: (update: () => Promise<void>) => unknown }).startViewTransition?.bind(document);
  if (!start || window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) { go(); return; }
  start(() => new Promise<void>((resolve) => {
    settle = resolve;
    window.setTimeout(resolve, 1200);
    go();
  }));
}

/** Called once the new route has painted; lets a pending morph capture its end state. */
export function settleMorph() {
  if (!settle) return;
  const done = settle;
  settle = null;
  // A timer, not requestAnimationFrame: rendering is paused while the transition waits, so a frame callback
  // never fires and every transition would sit frozen until the 1.2 s fallback.
  window.setTimeout(done, 60);
}
