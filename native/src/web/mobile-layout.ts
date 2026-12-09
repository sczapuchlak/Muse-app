/** Native phone layout and contrast fixes, using Muse Web’s own theme roles, typefaces and actions. */
const page = ':root .muse-app-shell .muse-page.muse-page';
export const mobileLayoutStyles = `
:root .muse-app-shell .muse-page .muse-native-journal-settings,
:root .muse-app-shell .muse-page .muse-native-cosmic-profile { display: none; }
@media (max-width: 760px) {
  ${page} { padding-top: 8px; padding-bottom: 0; --header-top-air: 0px; --module-nav-gap: 8px; --header-content-gap: 10px; --module-section-gap: 12px; --whimsy-section-gap: 10px; }
  ${page} > .muse-header-layout { padding-top: 0; margin-bottom: 10px; gap: 8px; min-height: 0; }
  ${page} .muse-header-title-row { justify-content: flex-start; gap: 6px; }
  ${page} .muse-header-title-row > .muse-header-signature { margin-left: 0; padding-top: 0; }
  ${page} > .muse-header-layout[data-native-header-action] { grid-template-columns: minmax(0,1fr) auto; align-items: start; }
  ${page} > .muse-header-layout[data-native-header-action] > .muse-header-context { width: auto; grid-column: 2; grid-row: 1; align-items: flex-end; }
  ${page} > .muse-header-layout[data-native-header-action] > .muse-header-context :is(button,.muse-icon-button) { width: 44px; min-height: 44px; padding: 0; }
  ${page} :is(.muse-section-nav,.muse-page-tabs,.muse-whimsy-navigation,.muse-books-tabs,.muse-cosmic-navigation,.muse-tarot-tabs,.muse-dream-tabs,.muse-fortune-tabs,.muse-fun-cabinet):has(.muse-nav-mark) { padding: 3px; gap: 3px; margin-bottom: 8px; }
  ${page} :is(.muse-section-nav,.muse-page-tabs,.muse-whimsy-navigation,.muse-books-tabs,.muse-cosmic-navigation,.muse-tarot-tabs,.muse-dream-tabs,.muse-fortune-tabs,.muse-fun-cabinet):has(.muse-nav-mark) > :is(a,button) { min-height: 44px; padding: 4px 8px 4px 4px; gap: 6px; }
  ${page} .muse-nav-mark.muse-mark { width: 26px; height: 26px; }
  ${page} :is(.muse-card,.muse-sheet,.muse-books-panel) { --dl-pad-panel: var(--card-padding, 12px); }
  ${page} :is(.muse-rt-panel,.muse-money-panel:not(.muse-money-receipt)) { padding: var(--card-padding, 12px); gap: var(--module-card-gap, 10px); }
  ${page} .muse-footer { padding-top: 6px; }
  .muse-app-shell .muse-app-main { padding-bottom: calc(var(--muse-native-nav-height) + 6px); }

  /* The day grows to the nav, and keeps growing naturally when it contains more tasks. */
  /* Once navigation lives on the week strip, remove the redundant date row and its grid track. */
  ${page} .muse-planner-bar:has(.muse-agenda-nav[data-native-week-controls]) .muse-toolbar-period { display: none; }
  ${page} .muse-planner-bar:has(.muse-agenda-nav[data-native-week-controls]) .muse-agenda-tools > :is(.muse-choice-menu,.muse-agenda-icon),
  ${page} .muse-planner-bar:has(.muse-agenda-nav[data-native-week-controls]) .muse-toolbar-secondary > * { grid-row: 1; }
  ${page} .muse-planner-layout .muse-day-drop { height: auto !important; min-height: var(--muse-native-panel-height, 360px) !important; }
  ${page} .muse-planner-layout .muse-day-content { flex: 1 0 auto; overflow: visible; }
  ${page} .muse-planner-day-heading { padding-bottom: 8px; margin-bottom: 8px; }
  ${page} .muse-planner-mobile-week { margin-bottom: 8px; }
  /* Keep the 50px crescent and its top offset clear of the sentence. */
  ${page} .muse-planner-day .muse-planner-empty { padding-top: 76px !important; }

  /* Journal: a viewport-sized starting page, then normal document flow as words accumulate. */
  ${page}.mj-page[data-native-journal-toolbar] > .muse-header-layout > .muse-header-context { display: none; }
  ${page}.mj-page .mj-navrow { gap: 6px; margin-bottom: 8px; }
  ${page}.mj-page .mj-header-slot, ${page}.mj-page .mj-header-toolbar, ${page}.mj-page .mj-toolbar { width: 100%; min-width: 0; }
  ${page}.mj-page .mj-toolbar { flex-wrap: nowrap; gap: 6px; }
  ${page}.mj-page .mj-toolbar .mj-tb-button { padding-right: 10px; }
  ${page}.mj-page .mj-toolbar .mj-tb-button > svg { margin-left: auto; }
  ${page}.mj-page .mj-toolbar .mj-tb-button[aria-label^="Companion"] { flex: 1 1 0; max-width: none; min-width: 0; }
  ${page}.mj-page .mj-toolbar .mj-tb-button[aria-label^="Journal"] { flex: 1 1 0; min-width: 116px; max-width: none; justify-content: flex-start; }
  ${page}.mj-page .mj-toolbar .mj-tb-button[aria-label^="Journal"]::after { content: "Journals"; order: 1; font-size: .86rem; white-space: nowrap; }
  ${page}.mj-page .mj-toolbar .mj-tb-button[aria-label^="Journal"] > .muse-mark { order: 0; }
  ${page}.mj-page .mj-toolbar .mj-tb-button[aria-label^="Journal"] > svg { order: 2; margin-left: auto; }
  ${page}.mj-page .mj-toolbar .mj-tb-text { min-width: 0; }
  ${page}.mj-page .mj-toolbar .mj-tb-value { display: block; overflow: hidden; white-space: nowrap; text-overflow: ellipsis; }
  ${page}.mj-page .mj-toolbar > button { min-height: 44px; }
  ${page}.mj-page .muse-native-journal-settings { display: grid; place-items: center; flex: 0 0 44px; width: 44px; height: 44px; min-height: 44px; padding: 0; border-radius: 50%; border: 1px solid var(--glass-border); background: var(--mj-tile); color: var(--foreground); }
  ${page}.mj-page .muse-native-journal-settings .mj-tb-label { display: none; }
  ${page}.mj-page .mj-workspace { height: auto !important; min-height: var(--muse-native-panel-height, 320px) !important; padding: 12px; gap: 8px; box-sizing: border-box; }
  ${page}.mj-page .mj-ws-page { display: flex; flex-direction: column; gap: 10px; overflow: visible; min-height: 0; mask-image: none; -webkit-mask-image: none; }
  ${page}.mj-page .mj-blank { margin-top: 0; padding-bottom: 8px; gap: 6px; }
  ${page}.mj-page .mj-blank-week .mj-constellation { width: 100%; max-width: none; height: auto; max-height: none; aspect-ratio: 220 / 64; justify-self: stretch; }
  ${page}.mj-page .mj-live-compose { position: static !important; bottom: auto !important; margin: 0; padding: 8px 0 0; flex: 0 0 auto; }
  ${page}.mj-page .mj-live-compose::after { display: none; }
  ${page}.mj-page .mj-composer-dock { gap: 6px; }
  ${page}.mj-page .mj-composer-dock .mj-mic, ${page}.mj-page .mj-send { min-height: 44px; height: 44px; }
  ${page}.mj-page .mj-composer-dock .mj-mic { width: 44px; }

  /* Existing two-book pagination becomes two cards across; no taller card as more books are added. */
  ${page} .muse-dash-reading .muse-desk-reading { height: auto !important; grid-template-rows: auto auto !important; padding: 12px !important; }
  ${page} .muse-dash-reading .muse-desk-split { padding: 0 !important; gap: 10px; }
  ${page} .muse-dash-reading .muse-desk-spot { grid-template-columns: 72px minmax(0,1fr) !important; gap: 8px 12px !important; padding: 0 0 10px !important; }
  ${page} .muse-dash-reading .muse-desk-spot-cover { width: 72px; height: auto; align-self: start; }
  ${page} .muse-dash-reading .muse-desk-spot-actions { grid-column: 1 / -1 !important; grid-row: auto; gap: 6px; }
  ${page} .muse-dash-reading .muse-desk-spot-actions > button { min-height: 44px; }
  ${page} .muse-dash-reading .muse-desk-others { padding: 10px 0 0 !important; grid-template-rows: auto auto !important; gap: 8px; }
  ${page} .muse-dash-reading .muse-desk-split .muse-desk-picks { grid-template-columns: repeat(2,minmax(0,1fr)) !important; grid-template-rows: auto !important; height: auto !important; gap: 8px; }
  ${page} .muse-dash-reading .muse-desk-also { grid-template-columns: 36px minmax(0,1fr) !important; height: auto; min-height: 104px; gap: 7px !important; padding: 8px !important; align-items: start; }
  ${page} .muse-dash-reading .muse-desk-also .muse-desk-pick-cover { width: 36px !important; height: auto; max-height: 60px; }
  ${page} .muse-desk-also-copy strong { white-space: normal; display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; line-height: 1.15; }
  ${page} .muse-desk-also-copy small { overflow-wrap: anywhere; }

  /* A later desktop rule reintroduced two tracks; restore the actual phone composition. */
  ${page} .muse-lifeatlas-hero { grid-template-columns: minmax(0,1fr); min-height: 0; padding: 14px; gap: 12px; }
  ${page} .muse-lifeatlas-hero-sky { grid-template-rows: auto auto; gap: 8px; }
  ${page} .muse-lifeatlas-hero-sky .muse-lifeatlas-constellation[data-web] { width: 100% !important; margin-left: 0 !important; max-height: 130px !important; }
  ${page} .muse-lifeatlas-counts { gap: 6px; }
  ${page} .muse-lifeatlas-counts > div { min-width: 0; padding: 8px; }
  ${page} .muse-lifeatlas-counts dt { white-space: normal; overflow-wrap: anywhere; letter-spacing: .04em; }
  ${page} .muse-lifeatlas-empty { padding: 14px; background: linear-gradient(var(--glass-background),var(--glass-background)),var(--background); color: var(--tone-card-ink,var(--foreground)); }
  ${page} .muse-lifeatlas-empty :is(p,.muse-lifeatlas-empty-title,.text-button) { color: inherit; }
  ${page} .muse-lifeatlas-empty .text-button { text-decoration: underline; text-underline-offset: 3px; }

  /* Keep the cosmic profile beside the title, with its original zodiac mark and theme treatment. */
  ${page}.muse-observatory > .muse-header-layout { position: relative; margin-bottom: 0; }
  ${page}.muse-observatory .muse-header-identity { display: flex; flex-wrap: wrap; align-items: center; gap: 6px 8px; }
  ${page}.muse-observatory .muse-header-title-row { display: contents; }
  ${page}.muse-observatory .muse-header-title-row h1 { order: 0; flex: 0 0 100%; padding-right: 62px; }
  ${page}.muse-observatory .muse-header-title-row > .muse-header-signature { order: 2; flex: 0 0 auto; margin: 0; padding: 0; }
  ${page}.muse-observatory .muse-header-identity > .muse-mantra { order: 1; flex: 0 1 auto; margin: 0; max-width: calc(100% - 72px); }
  ${page}.muse-observatory .muse-native-cosmic-profile { display: flex; flex-direction: column; align-items: center; justify-content: center; position: absolute; top: 0; right: 0; box-sizing: border-box; width: 54px; min-height: 60px; padding: 5px 3px; gap: 3px; border-radius: 14px; }
  ${page}.muse-observatory .muse-native-cosmic-profile .muse-zodiac-tile { width: 28px; height: 28px; flex: 0 0 28px; }
  ${page}.muse-observatory .muse-native-cosmic-profile .muse-native-profile-label { font-size: 11px; line-height: 14px; white-space: nowrap; letter-spacing: 0; }
  ${page}.muse-observatory .muse-whimsy-experience-header { margin: 0; padding: 0; }
  ${page}.muse-observatory .muse-whimsy-experience-side { gap: 0; justify-items: start; }
  ${page}.muse-observatory .muse-whimsy-experience-context { display: none; }
  ${page}.muse-observatory .muse-whimsy-experience-header:has(.muse-whimsy-experience-actions > [data-native-relocated-source]) { display: none; }
  ${page}.muse-observatory .muse-whimsy-experience-actions:has(> [data-native-relocated-source]) { display: none; }
  ${page} [data-native-relocated-source] { display: none !important; }
}
`;

export function nativeMobileLayoutScript(origin: string): string {
  return `(() => {
    if (location.origin !== ${JSON.stringify(origin)} || window.top !== window.self) return;
    const version = 'compact-screens-3';
    if (window.__museMobileLayout?.version === version) { window.__museMobileLayout.refresh(); return; }
    window.__museMobileLayout?.dispose();
    let frame = 0, disposed = false;
    const carousels = new WeakSet();
    const events = new AbortController();
    const observed = new WeakSet();
    const media = matchMedia('(max-width: 760px)');
    const put = (element, name, value) => { if (element.style.getPropertyValue(name) !== value) element.style.setProperty(name, value); };
    function cloneAction(original, target, key, extraClass) {
      let button = target.querySelector('[data-native-relocated="' + key + '"]');
      if (!button) {
        button = original.cloneNode(true); button.dataset.nativeRelocated = key;
        button.classList.add(extraClass); button.removeAttribute('id'); button.removeAttribute('data-native-relocated-source');
        button.addEventListener('click', () => {
          const page = target.closest('.muse-page');
          const source = page?.querySelector('[data-native-relocated-source="' + key + '"]');
          source?.click();
        });
        target.append(button);
      }
      if (original.dataset.nativeRelocatedSource !== key) original.dataset.nativeRelocatedSource = key;
      const mark = key === 'cosmic-profile' ? original.querySelector('.muse-zodiac-tile,.muse-sign-medallion') : null;
      const content = mark ? mark.outerHTML + '<span class="muse-native-profile-label">Profile</span>' : original.innerHTML;
      if (button.innerHTML !== content) button.innerHTML = content;
      if (key === 'cosmic-profile') {
        const heading = original.querySelector('small')?.textContent.trim() || 'My Cosmic Profile';
        const details = original.textContent.replace(heading, '').trim();
        const label = (heading + (details ? ' — ' + details : '')).replace(/\\s+/g, ' ');
        if (button.getAttribute('aria-label') !== label) button.setAttribute('aria-label', label);
        if (button.title !== label) button.title = label;
      }
      button.disabled = original.disabled;
      if (target.classList.contains('mj-toolbar') && target.lastElementChild !== button) target.append(button);
    }
    function update() {
      if (disposed || !document.body) return;
      for (const page of document.querySelectorAll('.muse-page')) {
        const header = page.querySelector(':scope > .muse-header-layout');
        if (resize) for (const element of page.querySelectorAll(':scope > .muse-header-layout, .mj-navrow, .muse-planner-mobile-week, .muse-planner-bar')) {
          if (!observed.has(element)) { observed.add(element); resize.observe(element); }
        }
        const context = header?.querySelector(':scope > .muse-header-context');
        const button = context?.querySelector('button');
        if (header && button && context.querySelectorAll('button').length === 1 && /settings|preferences/i.test(button.getAttribute('aria-label') || '')) {
          if (!header.hasAttribute('data-native-header-action')) header.setAttribute('data-native-header-action', 'true');
        }
        if (page.classList.contains('mj-page')) {
          const toolbar = page.querySelector('.mj-toolbar');
          const settings = header?.querySelector('.mj-tb-settings');
          if (toolbar && settings) {
            cloneAction(settings, toolbar, 'journal-settings', 'muse-native-journal-settings');
            if (!page.hasAttribute('data-native-journal-toolbar')) page.setAttribute('data-native-journal-toolbar', 'true');
          } else page.removeAttribute('data-native-journal-toolbar');
        }
        if (page.classList.contains('muse-observatory') && header) {
          const profile = page.querySelector('.muse-whimsy-experience-actions .muse-cosmic-profile-button');
          if (profile) cloneAction(profile, header, 'cosmic-profile', 'muse-native-cosmic-profile');
        }
        for (const picks of page.querySelectorAll('.muse-desk-picks')) {
          if (carousels.has(picks)) continue;
          carousels.add(picks);
          let start = null;
          picks.addEventListener('touchstart', event => { const touch = event.touches[0]; start = touch && event.touches.length === 1 ? { x: touch.clientX, y: touch.clientY } : null; }, { passive: true, signal: events.signal });
          picks.addEventListener('touchend', event => {
            const touch = event.changedTouches[0]; if (!start || !touch || !media.matches) return;
            const dx = touch.clientX - start.x, dy = touch.clientY - start.y; start = null;
            if (Math.abs(dx) < 50 || Math.abs(dx) < Math.abs(dy) * 1.4) return;
            const label = dx < 0 ? 'Next books' : 'Previous books';
            const action = picks.closest('.muse-desk-others')?.querySelector('button[aria-label="' + label + '"]');
            if (action && !action.disabled) { event.preventDefault(); action.click(); }
          }, { passive: false, signal: events.signal });
        }
      }
      if (!media.matches) return;
      const nav = document.querySelector('.muse-bottom-navigation');
      if (nav && resize && !observed.has(nav)) { observed.add(nav); resize.observe(nav); }
      const navTop = nav?.getBoundingClientRect().top ?? innerHeight;
      for (const panel of document.querySelectorAll('.mj-workspace, .muse-planner-day .muse-day-drop')) {
        if (!panel.getBoundingClientRect().width) continue;
        const top = panel.getBoundingClientRect().top + scrollY;
        const page = panel.closest('.muse-page');
        const footer = page?.querySelector(':scope > .muse-footer');
        const remaining = Math.max(0, Math.floor(navTop - top - (footer?.getBoundingClientRect().height || 0) - 8));
        put(panel, '--muse-native-panel-height', remaining + 'px');
      }
    }
    const schedule = () => { if (!frame && !disposed) frame = requestAnimationFrame(() => { frame = 0; update(); }); };
    let mutation, resize;
    function start() {
      if (disposed) return;
      update();
      mutation = new MutationObserver(schedule); mutation.observe(document.body, { childList: true, subtree: true, characterData: true });
      resize = new ResizeObserver(schedule); resize.observe(document.body);
      window.addEventListener('resize', schedule); window.visualViewport?.addEventListener('resize', schedule);
      document.addEventListener('input', schedule);
    }
    window.__museMobileLayout = { version, refresh: schedule, dispose: () => {
      disposed = true; cancelAnimationFrame(frame); mutation?.disconnect(); resize?.disconnect(); events.abort();
      window.removeEventListener('resize', schedule); window.visualViewport?.removeEventListener('resize', schedule); document.removeEventListener('input', schedule);
      for (const node of document.querySelectorAll('[data-native-relocated]')) node.remove();
    } };
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start, { once: true }); else start();
  })(); true;`;
}
