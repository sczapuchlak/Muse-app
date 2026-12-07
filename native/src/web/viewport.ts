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
    }
    @media (max-width: 1023px) {
      .muse-app-shell .muse-global-bar { display: none !important; }
      .muse-app-shell .muse-app-main {
        padding-top: var(--muse-native-top);
        padding-bottom: calc(100px + var(--muse-native-bottom));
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
        bottom: calc(80px + var(--muse-native-bottom)) !important;
        max-height: calc(100dvh - 120px - var(--muse-native-top) - var(--muse-native-bottom)) !important;
      }
      :root .muse-drawer-header { padding-top: calc(var(--space-3) + var(--muse-native-top)) !important; }
      :root .muse-drawer-content { padding-bottom: calc(var(--space-8) + var(--muse-native-bottom)) !important; }
      :root .muse-modal { max-height: calc(100dvh - 24px - var(--muse-native-top) - var(--muse-native-bottom)) !important; }
    }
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
