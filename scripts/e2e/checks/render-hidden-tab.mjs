// Renders and material thumbnails go on in a hidden tab (user 2026-12-06): their wait between samples (`nextFrame`)
// takes no frames there and no timers (slowed to once a second, later a minute). The tab cannot be hidden here: as
// there, `document.hidden` and no frames.
export default async function (t) {
  const out = await t.page.evaluate(async () => {
    const { nextFrame } = await import('/src/viewer/render.ts');
    const raf = window.requestAnimationFrame;
    let hidden = false;
    Object.defineProperty(document, 'hidden', { configurable: true, get: () => hidden });
    try {
      // waiting for a frame when the tab hides: let go then
      window.requestAnimationFrame = () => 0;
      const waiting = nextFrame();
      hidden = true;
      document.dispatchEvent(new Event('visibilitychange'));
      const freed = await Promise.race([waiting.then(() => true), new Promise((r) => setTimeout(() => r(false), 500))]);
      const start = performance.now();
      for (let k = 0; k < 200; k++) await nextFrame();
      return { freed, ms: performance.now() - start };
    } finally {
      window.requestAnimationFrame = raf;
      delete document.hidden;
    }
  });
  t.ok(out.freed && out.ms < 1000, `a hidden tab: ${JSON.stringify(out)}`);
}
