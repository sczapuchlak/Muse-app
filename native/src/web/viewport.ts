import { mobileLayoutStyles } from './mobile-layout.ts';

export type NativeInsets = { top: number; bottom: number; left: number; right: number };

/** Native-only geometry. The web's actual atmosphere paints behind the status bar and home indicator. */
export function nativeViewportScript(insets: NativeInsets, origin: string): string {
  const px = (value: number) => `${Number.isFinite(value) ? Math.max(0, Math.round(value)) : 0}px`;
  const css = `
    :root {
      --muse-native-top: max(env(safe-area-inset-top, 0px), ${px(insets.top)});
      --muse-native-bottom: max(env(safe-area-inset-bottom, 0px), ${px(insets.bottom)});
      --muse-native-left: max(env(safe-area-inset-left, 0px), ${px(insets.left)});
      --muse-native-right: max(env(safe-area-inset-right, 0px), ${px(insets.right)});
      --muse-native-nav-height: calc(70px + var(--muse-native-bottom));
      --muse-native-dock-bottom: calc(var(--muse-native-nav-height) + 8px);
    }
    .muse-native-week-step { display: none; }
    @media (max-width: 1023px) {
      .muse-app-shell .muse-global-bar { display: none !important; }
      .muse-app-shell .muse-app-main {
        padding-top: var(--muse-native-top);
        padding-bottom: calc(var(--muse-native-nav-height) + var(--space-4));
        padding-inline: var(--muse-native-left) var(--muse-native-right);
      }
      .muse-app-shell::before { content: none !important; }
      .muse-app-shell .muse-bottom-navigation {
        position: fixed;
        left: 0;
        right: 0;
        bottom: 0;
        transform: none;
        width: 100%;
        max-width: none;
        box-sizing: border-box;
        border-radius: 0;
        border-inline: 0;
        border-bottom: 0;
        padding: 6px max(var(--space-3), var(--muse-native-right)) calc(6px + var(--muse-native-bottom)) max(var(--space-3), var(--muse-native-left));
      }
      #muse-more-navigation.muse-popover-panel {
        bottom: var(--muse-native-dock-bottom) !important;
        max-height: calc(100dvh - 120px - var(--muse-native-top) - var(--muse-native-bottom)) !important;
      }
      :root .muse-drawer-header { padding-top: calc(var(--space-3) + var(--muse-native-top)) !important; }
      :root .muse-drawer-content { padding-bottom: calc(var(--space-8) + var(--muse-native-bottom)) !important; }
      :root .muse-modal { max-height: calc(100dvh - 24px - var(--muse-native-top) - var(--muse-native-bottom)) !important; }
      :root .mj-live-compose, :root .muse-collections-select-bar, :root .muse-rt-dock {
        bottom: var(--muse-native-dock-bottom) !important;
      }
      :root .mj-live-compose::after { height: var(--muse-native-dock-bottom); }
      :root .mj-sheet-inner {
        padding-top: max(10px, var(--muse-native-top));
        padding-bottom: max(12px, var(--muse-native-bottom));
      }
      :root .mj-lightbox {
        padding-top: max(16px, var(--muse-native-top));
        padding-bottom: max(16px, var(--muse-native-bottom));
      }
      :root .muse-rt-runner {
        padding: calc(10px + var(--muse-native-top)) calc(16px + var(--muse-native-right)) calc(12px + var(--muse-native-bottom)) calc(16px + var(--muse-native-left));
      }
      :root .date-navigation[data-native-week-controls] > .date-step,
      :root .muse-agenda-nav[data-native-week-controls] > button[aria-label^="Previous"],
      :root .muse-agenda-nav[data-native-week-controls] > button[aria-label^="Next"] { display: none; }
      :root .muse-week-strip:has(.muse-native-week-step) {
        grid-template-columns: 32px repeat(7, minmax(0, 1fr)) 32px;
        gap: 0;
        padding-inline: 0;
        overflow: visible;
      }
      :root .muse-week-strip:has(.muse-native-week-step) > .muse-week-day { grid-row: 1; min-width: 0; padding-inline: 0; }
      :root .muse-week-strip:has(.muse-native-week-step) .muse-week-number { width: 100%; }
      :root .muse-native-week-step { display: grid; place-items: center; grid-row: 1; width: 32px; min-height: 62px; padding: 0; border: 0; border-radius: var(--control-radius); background: transparent; color: var(--foreground); }
      :root .muse-native-week-step[data-native-week-step="previous"] { grid-column: 1; }
      :root .muse-native-week-step[data-native-week-step="next"] { grid-column: 9; }
    }
    @media (max-width: 640px) {
      :root .muse-app-shell[data-module="daily"] .muse-greeting {
        max-width: none;
      }
      :root[data-mobile-density=compact] .muse-app-shell .muse-page {
        --page-padding: 12px;
        --card-padding: 12px;
        --dl-pad-panel: 14px;
        --grid-gap: 10px;
        --module-section-gap: 14px;
        --module-card-gap: 10px;
        --module-nav-gap: 8px;
        --module-toolbar-gap: 8px;
        --module-week-gap: 8px;
        --header-content-gap: 12px;
        --header-copy-gap: 6px;
      }
    }
    ${mobileLayoutStyles}
  `;
  return `(() => {
    if (location.origin !== ${JSON.stringify(origin)} || window.top !== window.self) return;
    function apply() {
      if (!document.head) return;
      let viewport = document.querySelector('meta[name="viewport"]');
      if (!viewport) { viewport = document.createElement('meta'); viewport.name = 'viewport'; viewport.content = 'width=device-width, initial-scale=1'; document.head.appendChild(viewport); }
      viewport.content = viewport.content.replace(/,?\\s*viewport-fit=[^,]*/g, '') + ', viewport-fit=cover';
      let style = document.getElementById('muse-native-viewport');
      if (!style) { style = document.createElement('style'); style.id = 'muse-native-viewport'; document.head.appendChild(style); }
      style.textContent = ${JSON.stringify(css)};
    }
    apply();
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', apply, { once: true });
  })(); true;`;
}
