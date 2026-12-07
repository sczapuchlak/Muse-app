// Web APIs the shared ../lib code relies on that Hermes doesn't provide. Imported first by the root layout.
import 'react-native-url-polyfill/auto';
import { randomUUID, getRandomValues } from 'expo-crypto';

type CryptoLike = { randomUUID?: () => string; getRandomValues?: <T extends ArrayBufferView>(a: T) => T };
const g = globalThis as unknown as { crypto?: CryptoLike };
g.crypto = g.crypto ?? {};
// Command ids (idempotency keys) for every shared store come from crypto.randomUUID().
if (!g.crypto.randomUUID) g.crypto.randomUUID = randomUUID as () => string;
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
