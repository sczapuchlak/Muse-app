import { Platform } from 'react-native';
import * as Picker from 'expo-image-picker';
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import { File } from 'expo-file-system';
import * as Crypto from 'expo-crypto';
import type { BoardImage } from '@/lib/constellation-board';
// Same private bucket as lib/data/constellation-images; avoid importing its browser-only upload client.
const boardImageBucket = 'constellation-images';
import { PREVIEW } from '@native/data/preview';
import { supabase } from '@native/lib/supabase';

/**
 * Private photos from the iPhone library, prepared and stored exactly as Muse Web's `uploadBoardImage` does, so every
 * module that keeps photos there (Vision boards, Reflections, Bucket List, Inner Compass) reads native uploads unchanged:
 * the private `constellation-images` bucket, content-hash ids, 8 MB / 40 MP limits, and a 1600px image plus a 400px
 * thumbnail at `<user>/<owner>/<id>.webp` and `.thumb.webp`. iOS encodes WebP, so the web's JPEG fallback isn't needed,
 * and WebP keeps transparency, so a cut-out stays a cut-out.
 *
 * Integration: Codex's `features/mindspace/media.tsx` (pickPrivatePhoto) does the same for Mindspace and Routines.
 * This copy is self-contained so the two branches don't touch each other's files; once merged, keep one of them.
 */
export type PrivateImage = BoardImage & { alpha?: boolean };
const hash = async (bytes: ArrayBuffer) => Array.from(new Uint8Array(await Crypto.digest(Crypto.CryptoDigestAlgorithm.SHA256, bytes))).map((n) => n.toString(16).padStart(2, '0')).join('');
const bytesOf = async (uri: string) => (Platform.OS === 'web' ? await (await fetch(uri)).arrayBuffer() : await new File(uri).arrayBuffer());

/** Opens the photo library and uploads what's chosen. A cancelled picker returns nothing; each failed photo is listed. */
export async function pickPrivateImages(userId: string, ownerId: string, { limit = 1, keepTransparency = false }: { limit?: number; keepTransparency?: boolean } = {}): Promise<{ images: PrivateImage[]; errors: string[] }> {
  if (limit < 1) return { images: [], errors: [] };
  const permission = await Picker.requestMediaLibraryPermissionsAsync();
  if (!permission.granted && permission.accessPrivileges !== 'limited') throw Error('Muse needs permission to your photos to add one. You can allow it in Settings.');
  const picked = await Picker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 1, allowsMultipleSelection: limit > 1, selectionLimit: limit });
  if (picked.canceled) return { images: [], errors: [] };
  const images: PrivateImage[] = [], errors: string[] = [];
  for (const a of picked.assets.slice(0, limit)) {
    try { images.push(await prepare(userId, ownerId, a, keepTransparency)); }
    catch (e) { errors.push(`${a.fileName ?? 'Photo'}: ${e instanceof Error ? e.message : 'couldn’t upload'}`); }
  }
  return { images, errors };
}

async function prepare(userId: string, ownerId: string, a: Picker.ImagePickerAsset, keepTransparency: boolean): Promise<PrivateImage> {
  if ((a.fileSize ?? 0) > 8388608 || a.width * a.height > 40000000) throw Error('Choose a PNG, JPEG, WebP or GIF image under 8 MB and 40 megapixels.');
  // The web samples pixels for transparency; the picker can't, so a PNG or GIF is treated as possibly see-through.
  const alpha = keepTransparency && (a.mimeType === 'image/png' || a.mimeType === 'image/gif');
  const encode = async (max: number) => {
    const context = ImageManipulator.manipulate(a.uri);
    if (Math.max(a.width, a.height) > max) context.resize(a.width >= a.height ? { width: max } : { height: max });
    const ref = await context.renderAsync();
    try { return await ref.saveAsync({ format: SaveFormat.WEBP, compress: 0.85 }); } finally { ref.release(); context.release(); }
  };
  const image = await encode(1600), thumb = await encode(400), name = (a.fileName ?? 'Photo').slice(0, 200);
  const base = { name, alt: name, width: image.width, height: image.height, mime: 'image/webp', ...(alpha ? { alpha: true } : {}) };
  if (PREVIEW) return { id: Crypto.randomUUID(), path: image.uri, thumbnailPath: thumb.uri, ...base };
  const client = supabase(), { data, error } = await client.auth.getUser();
  if (error || data.user?.id !== userId) throw Error('Your account changed. Please try again.');
  const main = await bytesOf(image.uri), small = await bytesOf(thumb.uri), digest = await hash(main);
  const id = `${digest.slice(0, 8)}-${digest.slice(8, 12)}-${digest.slice(12, 16)}-${digest.slice(16, 20)}-${digest.slice(20, 32)}`;
  const path = `${userId}/${ownerId}/${id}.webp`, thumbnailPath = `${userId}/${ownerId}/${id}.thumb.webp`, storage = client.storage.from(boardImageBucket);
  const upload = async (p: string, body: ArrayBuffer) => {
    const result = await storage.upload(p, body, { contentType: 'image/webp', upsert: false }); if (!result.error) return;
    const saved = await storage.download(p);
    if (saved.error || !saved.data || await hash(await saved.data.arrayBuffer()) !== await hash(body)) throw Error('Image upload was not confirmed. Retry the same image.');
  };
  await upload(path, main);
  try { await upload(thumbnailPath, small); } catch { await storage.remove([path]); throw Error('Thumbnail upload failed. Please retry.'); }
  return { id, path, thumbnailPath, ...base };
}

/** Web `removeBoardImages`: deletes stored files (best effort; a failure leaves an orphan, never a broken record). */
export async function removePrivateImages(images: { path: string; thumbnailPath: string }[]) {
  if (PREVIEW || !images.length) return;
  try { await supabase().storage.from(boardImageBucket).remove(images.flatMap((i) => [i.path, i.thumbnailPath])); } catch { /* the record no longer points at it */ }
}
