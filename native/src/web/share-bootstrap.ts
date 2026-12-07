import { MAX_SHARE_BYTES, SHARE_FILE_TYPES, SHARE_FILE_NAME_PATTERN } from './share-policy.ts';

/** Adapt the original Web Share and blob-download actions; no new export UI or remote native fetches. */
export function shareBootstrap(origin: string, token: string, filesAvailable: boolean): string {
  return `(() => {
    if (location.origin !== ${JSON.stringify(origin)} || window.top !== window.self) return;
    const token = ${JSON.stringify(token)};
    window.__museNativeFilesAvailable = ${filesAvailable};
    if (window.__museNativeShareToken === token) return;
    window.__museNativeShareToken = token;
    const allowed = ${JSON.stringify(SHARE_FILE_TYPES)}, maxBytes = ${MAX_SHARE_BYTES};
    let pending = null, sequence = 0;
    const validFilename = new RegExp(${JSON.stringify(SHARE_FILE_NAME_PATTERN)});
    const failure = (message, name = 'DataError') => new DOMException(message, name);
    function canShare(data) {
      if (!data) return false;
      for (const key of ['title', 'text', 'url']) if (data[key] !== undefined && typeof data[key] !== 'string') return false;
      if (data.url) { try { const url = new URL(data.url); if (url.protocol !== 'https:' || url.username || url.password || data.url.length > 2048) return false; } catch (_) { return false; } }
      if ((data.title || '').length > 256 || (data.text || '').length > 20000) return false;
      if (data.files !== undefined) {
        if (!window.__museNativeFilesAvailable || !Array.isArray(data.files) || data.files.length !== 1) return false;
        const f = data.files[0];
        if (!f || typeof f.name !== 'string' || typeof f.type !== 'string') return false;
        const ext = f.name.split('.').pop()?.toLowerCase();
        return !!(validFilename.test(f.name) && !f.name.startsWith('.') && Number.isInteger(f.size) && f.size > 0 && f.size <= maxBytes && Object.hasOwn(allowed, f.type) && allowed[f.type].includes(ext));
      }
      return !!(data.text || data.url);
    }
    window.__museNativeShareResult = (receivedToken, id, outcome) => {
      if (receivedToken !== token || pending?.id !== id) return;
      const p = pending; pending = null;
      if (outcome === 'ok') p.resolve();
      else p.reject(failure(outcome === 'cancel' ? 'Sharing cancelled.' : 'Could not share this item. Please try again.', outcome === 'cancel' ? 'AbortError' : 'DataError'));
    };
    function share(data) {
      if (pending) return Promise.reject(failure('Finish the current share first.', 'InvalidStateError'));
      if (!canShare(data)) return Promise.reject(failure('Share one supported file up to 8 MB, or text and an HTTPS link.'));
      const id = 'share-' + Date.now().toString(36) + '-' + (++sequence) + '-' + Math.random().toString(36).slice(2);
      return new Promise((resolve, reject) => {
        pending = { id, resolve, reject };
        async function send() {
          const message = { type: 'muse:share', token, id, title: data.title || '', text: data.text || '', url: data.url || '' };
          if (data.files) {
            const f = data.files[0];
            const encoded = await new Promise((resolve, reject) => {
              const reader = new FileReader(); reader.onload = () => resolve(reader.result); reader.onerror = () => reject(failure('Could not read this file.')); reader.readAsDataURL(f);
            });
            message.file = { name: f.name, mime: f.type, size: f.size, base64: encoded.slice(encoded.indexOf(',') + 1) };
          }
          window.ReactNativeWebView.postMessage(JSON.stringify(message));
        }
        send().catch(error => { pending = null; reject(error); });
      });
    }
    Object.defineProperty(navigator, 'canShare', { configurable: true, value: canShare });
    Object.defineProperty(navigator, 'share', { configurable: true, value: share });
    function download(anchor) {
      if (!window.__museNativeFilesAvailable || !anchor.hasAttribute('download') || !/^(blob:|data:)/i.test(anchor.href)) return false;
      const href = anchor.href, name = anchor.download;
      // Start reading before the web helper revokes its temporary blob URL.
      fetch(href).then(response => response.blob()).then(blob => share({ files: [new File([blob], name, { type: blob.type.split(';')[0] })] }))
        .catch(error => { if (error.name !== 'AbortError') alert(error.message || 'Could not save this item. Please try again.'); });
      return true;
    }
    if (!window.__museNativeDownloadsInstalled) {
      window.__museNativeDownloadsInstalled = true;
      const click = HTMLAnchorElement.prototype.click;
      HTMLAnchorElement.prototype.click = function() { if (!window.__museNativeDownload(this)) return click.call(this); };
      document.addEventListener('click', event => {
        const anchor = event.target.closest?.('a[download]');
        if (!event.defaultPrevented && anchor && window.__museNativeDownload(anchor)) event.preventDefault();
      }, true);
    }
    window.__museNativeDownload = download;
  })(); true;`;
}
