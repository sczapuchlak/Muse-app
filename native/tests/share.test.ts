import { test } from 'node:test';
import assert from 'node:assert/strict';
import { runInNewContext } from 'node:vm';
import { parseShareRequest, MAX_SHARE_BYTES, MAX_SHARE_MESSAGE } from '../src/web/share-policy.ts';
import { shareBootstrap } from '../src/web/share-bootstrap.ts';
import { STAGING_ORIGIN as origin } from '../src/web/policy.ts';

const token = 'test-native-session';
const request = { type: 'muse:share', token, id: 'share-1', title: 'Muse', text: '', url: '',
  file: { name: 'muse-reading.png', mime: 'image/png', base64: 'aGVsbG8=', size: 5 } };
const parse = (value: unknown, source = origin, secret = token) => parseShareRequest(JSON.stringify(value), source, origin, secret);

test('file requests require the current capability and the allowed Muse origin', () => {
  assert.deepEqual(parse(request), request);
  assert.equal(parse(request, 'https://example.test'), null);
  assert.equal(parse(request, origin, 'another-session'), null);
  assert.equal(parse({ ...request, id: 'bad\nidentifier' }), null);
  assert.equal(parseShareRequest(' '.repeat(MAX_SHARE_MESSAGE + 1), origin, origin, token), null);
});

test('file payloads cannot choose native paths, executable types or invalid sizes', () => {
  for (const name of ['../secret.png', 'a/b.png', 'a\\b.png', '.hidden.png', 'a\0.png', 'a\n.png', 'x'.repeat(121), 'muse.exe']) {
    assert.equal(parse({ ...request, file: { ...request.file, name } }), null, name);
  }
  for (const update of [{ mime: '__proto__' }, { mime: 'text/html' }, { size: 0 }, { size: 3.5 }, { size: MAX_SHARE_BYTES + 1 },
    { size: 6 }, { base64: '!GVsbG8=' }, { base64: 'aGVsbG8' }, { base64: 'a=GVsbG8' }]) {
    assert.equal(parse({ ...request, file: { ...request.file, ...update } }), null, JSON.stringify(update));
  }
  assert.ok(parse({ ...request, file: { ...request.file, name: 'muse-saved-data.json', mime: 'application/json' } }));
  assert.ok(parse({ ...request, file: { ...request.file, name: 'muse-library.zip', mime: 'application/zip' } }));
});

test('text and link requests reject credential URLs, non-HTTPS links and oversized values', () => {
  const text = { ...request, file: undefined, text: 'A little Muse surprise' };
  assert.ok(parse(text));
  assert.equal(parse({ ...text, text: '' }), null);
  for (const url of ['javascript:alert(1)', 'file:///private/data', 'http://example.test', 'https://name:password@example.test']) {
    assert.equal(parse({ ...text, url }), null);
  }
  assert.equal(parse({ ...text, text: 'x'.repeat(20001) }), null);
  assert.equal(parse({ ...text, title: 'x'.repeat(257) }), null);
  assert.ok(parse({ ...text, url: 'https://example.test/book' }));
});

function browser(filesAvailable = true) {
  const messages: string[] = [], alerts: string[] = [];
  const listeners: Record<string, (event: any) => void> = {};
  const frame = {};
  class Anchor {
    href = ''; download = ''; originalClicks = 0;
    hasAttribute(name: string) { return name === 'download'; }
    click() { this.originalClicks++; }
  }
  class Reader {
    result = ''; onload = () => {}; onerror = () => {};
    readAsDataURL(blob: Blob) {
      void blob.arrayBuffer().then(bytes => { this.result = `data:${blob.type};base64,${Buffer.from(bytes).toString('base64')}`; this.onload(); });
    }
  }
  const context = {
    location: { origin }, window: { top: frame, self: frame, ReactNativeWebView: { postMessage: (message: string) => messages.push(message) } } as any,
    navigator: {} as any, URL, File, Blob, FileReader: Reader, DOMException, HTMLAnchorElement: Anchor,
    document: { addEventListener: (name: string, handler: (event: any) => void) => { listeners[name] = handler; } },
    alert: (message: string) => alerts.push(message), fetch: async () => ({ blob: async () => new Blob(['hello'], { type: 'application/json' }) }),
  };
  runInNewContext(shareBootstrap(origin, token, filesAvailable), context);
  const respond = (result = 'ok', secret = token) => {
    const message = JSON.parse(messages.at(-1)!);
    context.window.__museNativeShareResult(secret, message.id, result);
  };
  return { context, messages, respond, Anchor, alerts, listeners };
}
const tick = () => new Promise(resolve => setImmediate(resolve));

test('Web Share text waits for the native result, handles cancellation and enforces one pending action', async () => {
  const b = browser();
  const sharing = b.context.navigator.share({ title: 'Muse', text: 'A little surprise' });
  assert.ok(parseShareRequest(b.messages[0]!, origin, origin, token));
  await assert.rejects(b.context.navigator.share({ text: 'another' }), { name: 'InvalidStateError' });
  b.respond('cancel');
  await assert.rejects(sharing, { name: 'AbortError' });
  const second = b.context.navigator.share({ text: 'again' });
  let resolved = false; void second.then(() => { resolved = true; });
  b.respond('ok', 'wrong-token'); await tick(); assert.equal(resolved, false);
  b.respond(); await second; assert.equal(resolved, true);
});

test('file capability upgrade keeps pending text actions and serializes the original file exactly', async () => {
  const b = browser(false);
  const file = new File(['hello'], 'muse-reading.png', { type: 'image/png' });
  assert.equal(b.context.navigator.canShare({ files: [file] }), false);
  const textShare = b.context.navigator.share({ text: 'still pending' });
  const handler = b.context.window.__museNativeShareResult;
  runInNewContext(shareBootstrap(origin, token, true), b.context);
  assert.equal(b.context.window.__museNativeShareResult, handler);
  b.respond(); await textShare;
  assert.equal(b.context.navigator.canShare({ files: [file] }), true);
  const fileShare = b.context.navigator.share({ files: [file], title: 'Book' });
  await tick();
  const native = parseShareRequest(b.messages.at(-1)!, origin, origin, token)!;
  assert.equal(native.file?.base64, 'aGVsbG8=');
  assert.equal(native.file?.name, file.name);
  b.respond(); await fileShare;
  for (const data of [{ files: null }, { files: [{ name: 123 }] }, { files: [file, file] }, { files: [new File(['x'], '../unsafe.png', { type: 'image/png' })] },
    { text: 'hello', url: 'https://name:secret@example.test' }, { text: 123 }]) {
    assert.equal(b.context.navigator.canShare(data), false);
    await assert.rejects(b.context.navigator.share(data), { name: 'DataError' });
  }
});

test('existing detached blob-download anchors open the native file sheet without navigating the page', async () => {
  const b = browser();
  const anchor = new b.Anchor(); anchor.href = 'blob:original-web-export'; anchor.download = 'muse-saved-data.json';
  anchor.click(); await tick(); await tick();
  assert.equal(anchor.originalClicks, 0);
  const native = parseShareRequest(b.messages.at(-1)!, origin, origin, token)!;
  assert.equal(native.file?.name, 'muse-saved-data.json');
  assert.equal(native.file?.mime, 'application/json');
  b.respond(); await tick(); assert.equal(b.alerts.length, 0);
  const link = new b.Anchor(); link.href = 'https://example.test/book'; link.click();
  assert.equal(link.originalClicks, 1, 'ordinary links keep their original behavior');
});

test('a foreign document cannot install the native sharing capability', () => {
  const b = browser(); b.context.location.origin = 'https://example.test';
  delete b.context.navigator.share;
  runInNewContext(shareBootstrap(origin, 'foreign', true), b.context);
  assert.equal(b.context.navigator.share, undefined);
});
