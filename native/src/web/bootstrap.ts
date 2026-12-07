/** Runs only in the allowed Muse document. No tokens, native sessions or API credentials are injected. */
export function webBootstrap(origin: string): string {
  return `(() => {
    if (window.location.origin !== ${JSON.stringify(origin)} || window.top !== window.self) return;
    if (window.__museNativeReady) return;
    window.__museNativeReady = true;
    // Use Muse's existing density setting, and honour any later choice in Appearance.
    try {
      if (localStorage.getItem('muse.mobileDensity') === null) localStorage.setItem('muse.mobileDensity', 'compact');
    } catch (_) {}
    function ready() {
      const root = document.documentElement;
      function appearance() {
        const background = getComputedStyle(root).getPropertyValue('--background').trim();
        if (!/^#[0-9a-f]{6}$/i.test(background)) return;
        const rgb = [1, 3, 5].map(i => parseInt(background.slice(i, i + 2), 16));
        const dark = (rgb[0] * .2126 + rgb[1] * .7152 + rgb[2] * .0722) < 140;
        window.ReactNativeWebView?.postMessage(JSON.stringify({ type: 'muse:appearance', background, dark }));
      }
      appearance();
      new MutationObserver(appearance).observe(root, { attributes: true, attributeFilter: ['data-theme', 'style'] });
      window.addEventListener('pageshow', appearance);
      window.addEventListener('load', appearance);
    }
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', ready, { once: true });
    else ready();
  })(); true;`;
}
