import { test } from 'node:test';
import assert from 'node:assert/strict';
import { runInNewContext } from 'node:vm';
import { recoveryOrigin, navigationAction, pageAppearance, STAGING_ORIGIN } from '../src/web/policy.ts';
import { webBootstrap } from '../src/web/bootstrap.ts';
import { nativeViewportScript } from '../src/web/viewport.ts';

test('recovery configuration fails closed on Production, spoofed hosts, credentials and URL payloads', () => {
  assert.equal(recoveryOrigin(), STAGING_ORIGIN);
  assert.equal(recoveryOrigin('staging', STAGING_ORIGIN + '/'), STAGING_ORIGIN);
  for (const url of ['https://hellomuse.life', STAGING_ORIGIN + '.evil.test', STAGING_ORIGIN + '/planner',
    STAGING_ORIGIN + '?token=x', STAGING_ORIGIN + '#x', 'https://name:secret@muse-staging-khaki.vercel.app',
    STAGING_ORIGIN.replace('https:', 'http:'), 'file:///tmp/muse.html']) {
    assert.throws(() => recoveryOrigin('staging', url), url);
  }
  assert.throws(() => recoveryOrigin('production', 'https://hellomuse.life'));
  assert.equal(recoveryOrigin('development', 'http://127.0.0.1:3000'), 'http://127.0.0.1:3000');
  assert.throws(() => recoveryOrigin('development', 'https://example.test'));
});

test('nested Muse routes and queries stay inside one document; external and executable URLs do not', () => {
  for (const path of ['/', '/planner?view=intentions&date=2026-12-06', '/collections/books/book-1', '/journal',
    '/auth/verify', '/envision?view=inner-compass', '/notes', '/nourish', '/whimsy/tarot']) {
    assert.equal(navigationAction(STAGING_ORIGIN + path, STAGING_ORIGIN), 'internal');
  }
  for (const url of ['https://example.test/book', 'mailto:hello@example.test', 'tel:+15550000000']) {
    assert.equal(navigationAction(url, STAGING_ORIGIN), 'external');
  }
  for (const url of ['javascript:alert(1)', 'data:text/html,hello', 'file:///etc/passwd', 'intent://x', 'not a url',
    'http://example.test', 'https://user:password@example.test']) {
    assert.equal(navigationAction(url, STAGING_ORIGIN), 'block');
  }
});

test('appearance messages are bounded, validated, same-origin display data only', () => {
  const message = JSON.stringify({ type: 'muse:appearance', background: '#01020f', dark: true });
  assert.deepEqual(pageAppearance(message, STAGING_ORIGIN + '/planner', STAGING_ORIGIN), { background: '#01020f', dark: true });
  assert.equal(pageAppearance(message, 'https://example.test', STAGING_ORIGIN), null);
  for (const data of ['null', '{', JSON.stringify({ type: 'health:write' }), message.replace('#01020f', 'url(evil)'),
    message.replace('true', '1'), ' '.repeat(257)]) assert.equal(pageAppearance(data, STAGING_ORIGIN, STAGING_ORIGIN), null);
});

function bootstrapContext(saved: string | null = null, origin = STAGING_ORIGIN) {
  const storage = new Map(saved === null ? [] : [['muse.mobileDensity', saved]]);
  const messages: string[] = [];
  const callbacks: Record<string, () => void> = {};
  let color = '#f8f5fd';
  const window = { location: { origin }, top: {}, self: {}, ReactNativeWebView: { postMessage: (s: string) => messages.push(s) },
    addEventListener: (name: string, callback: () => void) => { callbacks[name] = callback; } };
  window.top = window.self;
  const context = { window, localStorage: { getItem: (key: string) => storage.get(key) ?? null, setItem: (key: string, value: string) => storage.set(key, value) },
    document: { readyState: 'complete', documentElement: {} },
    getComputedStyle: () => ({ getPropertyValue: () => color }),
    MutationObserver: class { constructor(callback: () => void) { callbacks.theme = callback; } observe() {} } };
  return { context, storage, messages, callbacks, color: (next: string) => { color = next; } };
}

test('bootstrap uses existing compact mode once, respects preferences and follows real CSS theme color', () => {
  const b = bootstrapContext();
  runInNewContext(webBootstrap(STAGING_ORIGIN), b.context);
  assert.equal(b.storage.get('muse.mobileDensity'), 'compact');
  assert.deepEqual(JSON.parse(b.messages[0]!), { type: 'muse:appearance', background: '#f8f5fd', dark: false });
  b.color('#080812'); b.callbacks.theme!();
  assert.equal(JSON.parse(b.messages.at(-1)!).dark, true);
  const count = b.messages.length;
  runInNewContext(webBootstrap(STAGING_ORIGIN), b.context);
  assert.equal(b.messages.length, count, 'before/after load injection must not install two observers');
  const existing = bootstrapContext('comfortable');
  runInNewContext(webBootstrap(STAGING_ORIGIN), existing.context);
  assert.equal(existing.storage.get('muse.mobileDensity'), 'comfortable');
  const foreign = bootstrapContext(null, 'https://example.test');
  runInNewContext(webBootstrap(STAGING_ORIGIN), foreign.context);
  assert.equal(foreign.storage.size, 0); assert.equal(foreign.messages.length, 0);
});

test('full-bleed adaptation preserves viewport zoom, hides the native logo strip, and updates safe areas without duplicate styles', () => {
  const elements: Record<string, { id?: string; name?: string; content?: string; textContent?: string }> = {};
  const meta = { content: 'width=device-width, initial-scale=1, viewport-fit=contain' };
  const frame = {};
  const context = {
    location: { origin: STAGING_ORIGIN }, window: { top: frame, self: frame },
    document: {
      readyState: 'complete',
      head: { appendChild: (element: { id: string }) => { elements[element.id] = element; } },
      querySelector: () => meta, getElementById: (id: string) => elements[id], createElement: () => ({}),
    },
  };
  runInNewContext(nativeViewportScript({ top: 62, bottom: 34, left: 0, right: 0 }, STAGING_ORIGIN), context);
  assert.equal(meta.content, 'width=device-width, initial-scale=1, viewport-fit=cover');
  const css = elements['muse-native-viewport']!.textContent!;
  assert.ok(css.includes('safe-area-inset-top, 0px), 62px'));
  assert.ok(css.includes('safe-area-inset-bottom, 0px), 34px'));
  assert.ok(css.includes('.muse-global-bar { display: none !important; }'));
  runInNewContext(nativeViewportScript({ top: 0, bottom: 21, left: 0, right: 0 }, STAGING_ORIGIN), context);
  assert.equal(Object.keys(elements).length, 1);
  assert.equal((meta.content.match(/viewport-fit=cover/g) ?? []).length, 1);
  assert.ok(elements['muse-native-viewport']!.textContent!.includes('safe-area-inset-bottom, 0px), 21px'));
  const previous = elements['muse-native-viewport']!.textContent;
  context.location.origin = 'https://example.test';
  runInNewContext(nativeViewportScript({ top: 99, bottom: 99, left: 0, right: 0 }, STAGING_ORIGIN), context);
  assert.equal(elements['muse-native-viewport']!.textContent, previous);
});
