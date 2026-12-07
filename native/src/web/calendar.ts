/** Reuse the web's actual date actions; never move React-owned elements between parents. */
export function nativeCalendarScript(origin: string): string {
  return `(() => {
    if (location.origin !== ${JSON.stringify(origin)} || window.top !== window.self || window.__museNativeCalendar) return;
    window.__museNativeCalendar = true;
    function update() {
      const activeSources = new Set();
      for (const strip of document.querySelectorAll('.muse-week-strip')) {
        const daily = strip.closest('.muse-daily-header-right');
        const page = strip.closest('.muse-planner-page');
        const source = daily?.querySelector('.date-navigation') || page?.querySelector('.muse-planner-bar .muse-agenda-nav');
        if (!source) continue;
        const previous = source.querySelector('button[aria-label^="Previous"]');
        const next = source.querySelector('button[aria-label^="Next"]');
        if (!previous || !next) continue;
        activeSources.add(source);
        source.dataset.nativeWeekControls = 'true';
        for (const [direction, original] of [['previous', previous], ['next', next]]) {
          let button = strip.querySelector('[data-native-week-step="' + direction + '"]');
          if (!button) {
            button = original.cloneNode(true);
            button.className = 'muse-native-week-step muse-edge';
            button.dataset.nativeWeekStep = direction;
            // Find the live source on every tap: React can replace toolbar buttons after a date/view change.
            button.addEventListener('click', () => {
              const live = daily?.querySelector('.date-navigation') || page?.querySelector('.muse-planner-bar .muse-agenda-nav');
              live?.querySelector('button[aria-label^="' + (direction === 'previous' ? 'Previous' : 'Next') + '"]')?.click();
            });
          }
          button.disabled = original.disabled;
          const label = original.getAttribute('aria-label');
          if (button.getAttribute('aria-label') !== label) button.setAttribute('aria-label', label);
          if (direction === 'previous' && strip.firstElementChild !== button) strip.prepend(button);
          if (direction === 'next' && strip.lastElementChild !== button) strip.append(button);
        }
      }
      // Planner's Running List has its own week toolbar and no strip; restore that toolbar on view switches.
      for (const source of document.querySelectorAll('[data-native-week-controls]')) {
        if (!activeSources.has(source)) delete source.dataset.nativeWeekControls;
      }
    }
    function start() {
      update();
      new MutationObserver(update).observe(document.body, { childList: true, subtree: true });
    }
    if (document.readyState === 'complete') start();
    else window.addEventListener('load', start, { once: true });
  })(); true;`;
}
