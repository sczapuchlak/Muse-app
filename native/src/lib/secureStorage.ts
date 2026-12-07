import * as SecureStore from 'expo-secure-store';

// Keychain values are limited in size; a Supabase session can exceed it. Store it in parts and
// commit a small manifest only after every part is written (pattern proven in Riot Club).
const PART = 1800;
type Manifest = { museParts: 1; generation: string; count: number };
const partKey = (key: string, gen: string, i: number) => `${key}.p.${gen}.${i}`;
const safeKey = (key: string) => key.replace(/[^A-Za-z0-9._-]/g, '_');

function manifest(value: string | null): Manifest | null {
  if (!value) return null;
  try {
    const m = JSON.parse(value) as Partial<Manifest>;
    if (m.museParts === 1 && typeof m.generation === 'string' && /^[a-z0-9]+$/i.test(m.generation) && Number.isInteger(m.count) && m.count! > 0 && m.count! <= 128) return m as Manifest;
  } catch { /* plain value */ }
  return null;
}
async function removeParts(key: string, m: Manifest | null) {
  if (m) for (let i = 0; i < m.count; i++) await SecureStore.deleteItemAsync(partKey(key, m.generation, i));
}

export const secureStorage = {
  async getItem(raw: string) {
    const key = safeKey(raw);
    const value = await SecureStore.getItemAsync(key);
    const m = manifest(value);
    if (!m) return value;
    const parts: string[] = [];
    for (let i = 0; i < m.count; i++) {
      const part = await SecureStore.getItemAsync(partKey(key, m.generation, i));
      if (part === null) return null; // incomplete: treat as signed out rather than crash
      parts.push(part);
    }
    return decodeURIComponent(parts.join(''));
  },
  async setItem(raw: string, value: string) {
    const key = safeKey(raw);
    const previous = manifest(await SecureStore.getItemAsync(key));
    const encoded = encodeURIComponent(value);
    const count = Math.max(1, Math.ceil(encoded.length / PART));
    const m: Manifest = { museParts: 1, generation: Date.now().toString(36) + Math.random().toString(36).slice(2, 8), count };
    try {
      for (let i = 0; i < count; i++) await SecureStore.setItemAsync(partKey(key, m.generation, i), encoded.slice(i * PART, (i + 1) * PART));
      await SecureStore.setItemAsync(key, JSON.stringify(m));
    } catch (e) {
      await removeParts(key, m).catch(() => undefined);
      throw e;
    }
    await removeParts(key, previous).catch(() => undefined);
  },
  async removeItem(raw: string) {
    const key = safeKey(raw);
    const previous = manifest(await SecureStore.getItemAsync(key));
    await SecureStore.deleteItemAsync(key);
    await removeParts(key, previous);
  },
};
