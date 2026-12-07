import { navigationAction } from './policy.ts';

export const MAX_SHARE_BYTES = 8 * 1024 * 1024;
export const MAX_SHARE_MESSAGE = Math.ceil(MAX_SHARE_BYTES / 3) * 4 + 24576;
export const SHARE_FILE_NAME_PATTERN = '^[^/\\\\\\x00-\\x1f\\x7f]{1,120}$';
export const SHARE_FILE_TYPES: Record<string, string[]> = {
  'image/png': ['png'], 'image/jpeg': ['jpg', 'jpeg'], 'image/webp': ['webp'],
  'application/pdf': ['pdf'], 'application/json': ['json'], 'application/zip': ['zip'], 'text/csv': ['csv'],
  'text/plain': ['txt'], 'text/markdown': ['md'],
};
export type ShareFile = { name: string; mime: string; base64: string; size: number };
export type ShareRequest = { type: 'muse:share'; token: string; id: string; title: string; text: string; url: string; file?: ShareFile };

export function parseShareRequest(data: string, source: string, origin: string, token: string): ShareRequest | null {
  if (data.length > MAX_SHARE_MESSAGE || navigationAction(source, origin) !== 'internal') return null;
  try {
    const v = JSON.parse(data);
    if (!v || v.type !== 'muse:share' || v.token !== token || typeof v.id !== 'string' || !/^[a-zA-Z0-9-]{1,80}$/.test(v.id)) return null;
    for (const key of ['title', 'text', 'url']) if (typeof v[key] !== 'string') return null;
    if (v.title.length > 256 || v.text.length > 20000 || v.url.length > 2048) return null;
    if (v.url) { const url = new URL(v.url); if (url.protocol !== 'https:' || url.username || url.password) return null; }
    if (v.file !== undefined) {
      const f = v.file;
      if (!f || typeof f.name !== 'string' || typeof f.mime !== 'string' || typeof f.base64 !== 'string') return null;
      // Keep the user's filename, but never let it select a native path or executable extension.
      if (!new RegExp(SHARE_FILE_NAME_PATTERN).test(f.name) || f.name.startsWith('.')) return null;
      const extensions = Object.hasOwn(SHARE_FILE_TYPES, f.mime) ? SHARE_FILE_TYPES[f.mime] : null;
      if (!extensions?.includes(f.name.split('.').at(-1)?.toLowerCase() ?? '')) return null;
      if (!Number.isInteger(f.size) || f.size < 1 || f.size > MAX_SHARE_BYTES || f.base64.length % 4 !== 0) return null;
      if (!/^[A-Za-z0-9+/]+={0,2}$/.test(f.base64)) return null;
      const bytes = f.base64.length * 3 / 4 - (f.base64.endsWith('==') ? 2 : f.base64.endsWith('=') ? 1 : 0);
      if (bytes !== f.size) return null;
      return { type: 'muse:share', token, id: v.id, title: v.title, text: v.text, url: v.url, file: { name: f.name, mime: f.mime, size: f.size, base64: f.base64 } };
    }
    if (!v.text && !v.url) return null;
    return { type: 'muse:share', token, id: v.id, title: v.title, text: v.text, url: v.url };
  } catch { return null; }
}
