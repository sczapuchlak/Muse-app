// Web APIs the shared ../lib code relies on that Hermes doesn't provide. Imported first by the root layout.
import 'react-native-url-polyfill/auto';
import { randomUUID, getRandomValues, digest, CryptoDigestAlgorithm } from 'expo-crypto';

type CryptoLike = { randomUUID?: () => string; getRandomValues?: <T extends ArrayBufferView>(a: T) => T; subtle?: { digest?: (alg: string, data: BufferSource) => Promise<ArrayBuffer> } };
const g = globalThis as unknown as { crypto?: CryptoLike };
// Browsers expose crypto as a getter-only global; define it only where it is truly missing (Hermes).
if (!g.crypto) { try { Object.defineProperty(globalThis, 'crypto', { value: {}, configurable: true, writable: true }); } catch { /* keep the host's */ } }
if (!g.crypto) throw new Error('crypto is unavailable');
// Command ids (idempotency keys) for every shared store come from crypto.randomUUID().
if (!g.crypto.randomUUID) g.crypto.randomUUID = randomUUID as () => string;
// lib/books/finish.ts derives stable command ids with SHA-256 (crypto.subtle.digest).
if (!g.crypto.subtle?.digest) {
  const algorithms: Record<string, CryptoDigestAlgorithm> = { 'SHA-256': CryptoDigestAlgorithm.SHA256, 'SHA-1': CryptoDigestAlgorithm.SHA1, 'SHA-512': CryptoDigestAlgorithm.SHA512 };
  g.crypto.subtle = { ...(g.crypto.subtle ?? {}), digest: (alg: string, data: BufferSource) => { const a = algorithms[alg.toUpperCase()]; if (!a) return Promise.reject(new Error(`Unsupported digest ${alg}`)); return digest(a, data); } };
}
if (!g.crypto.getRandomValues) g.crypto.getRandomValues = getRandomValues as CryptoLike['getRandomValues'];

// lib/data/daily.ts validates single emoji with Intl.Segmenter. Hermes lacks it: a small grapheme
// splitter (combining marks, ZWJ sequences, variation selectors, flags, skin tones) stands in.
const intl = Intl as unknown as { Segmenter?: unknown };
if (!intl.Segmenter) {
  const joiner = /[‍︎️⃣̀-ͯ]|[\u{1f3fb}-\u{1f3ff}]|[\u{e0020}-\u{e007f}]/u;
  const regional = /[\u{1f1e6}-\u{1f1ff}]/u;
  class Segmenter {
    segment(input: string) {
      const out: { segment: string; index: number }[] = [];
      let index = 0;
      for (const ch of Array.from(input)) {
        const last = out[out.length - 1];
        const afterZwj = last?.segment.endsWith('‍');
        const pairFlag = last && regional.test(ch) && Array.from(last.segment).length === 1 && regional.test(last.segment);
        if (last && (joiner.test(ch) || afterZwj || pairFlag)) last.segment += ch;
        else out.push({ segment: ch, index });
        index += ch.length;
      }
      return out;
    }
  }
  intl.Segmenter = Segmenter;
}

// lib/astrology/store.ts copies each command with structuredClone (plain JSON records). Hermes may lack it.
const sc = globalThis as unknown as { structuredClone?: <T>(value: T) => T };
if (typeof sc.structuredClone !== 'function') sc.structuredClone = <T,>(value: T): T => (value === undefined ? value : JSON.parse(JSON.stringify(value)));

// The shared ../lib persistence code tells other browser tabs about a save with window.dispatchEvent(new Event(…))
// whenever `window` exists. React Native has a `window` (the global object) but no dispatchEvent, so every Whimsy
// save (books, reading sessions, tarot, dreams, fortunes) saved and then threw "undefined is not a function".
// Here there are no other tabs to tell: the native stores reload after a save themselves. Only what is missing is
// added, and addEventListener is deliberately left out, so libraries that look for a browser still don't find one.
const w = globalThis as unknown as { Event?: unknown; dispatchEvent?: unknown };
if (typeof w.Event !== 'function') w.Event = class Event { readonly type: string; constructor(type: string) { this.type = type; } };
if (typeof w.dispatchEvent !== 'function') w.dispatchEvent = () => true;
