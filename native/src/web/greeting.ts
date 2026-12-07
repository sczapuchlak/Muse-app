/** Native-only copy adaptation; keep the real profile name and the existing inline artwork. */
export function nativeGreetingScript(origin: string): string {
  return `(() => {
    if (location.origin !== ${JSON.stringify(origin)} || window.top !== window.self || window.__museNativeGreeting) return;
    window.__museNativeGreeting = true;
    function update() {
      const greeting = document.querySelector('.muse-app-shell[data-module="daily"] .muse-greeting');
      if (!greeting) return;
      for (const node of greeting.childNodes) {
        if (node.nodeType !== 3) continue;
        const match = node.nodeValue.match(/^Make room for a little magic(?:, (.+))?\\.$/);
        if (!match) continue;
        const name = match[1]?.trim();
        node.nodeValue = name ? 'You are magic, ' + name[0].toLocaleUpperCase() + name.slice(1) + '.' : 'You are magic.';
      }
    }
    function start() {
      update();
      new MutationObserver(update).observe(document.body, { childList: true, subtree: true, characterData: true });
    }
    if (document.readyState === 'complete') start();
    else window.addEventListener('load', start, { once: true });
  })(); true;`;
}
