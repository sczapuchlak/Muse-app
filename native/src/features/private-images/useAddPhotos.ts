import { useState } from 'react';
import { Alert } from 'react-native';
import { currentProfile } from '@native/data/stores';
import { pickPrivateImages, type PrivateImage } from './pickPrivateImages';

/**
 * The web's `<input type="file">` + `uploadBoardImage(userId, ownerId, file, { allowJpeg: true })`, for one owner record
 * (a review, an experience, a bucket entry…). `pick(limit)` resolves with the uploaded images (empty if cancelled);
 * failures are shown and also left in `error` for an inline message.
 */
export function useAddPhotos(ownerId: string) {
  const [busy, setBusy] = useState(false), [error, setError] = useState('');
  async function pick(limit = 1): Promise<PrivateImage[]> {
    if (busy || limit < 1) return [];
    setBusy(true); setError('');
    try {
      const r = await pickPrivateImages(currentProfile().id, ownerId, { limit });
      if (r.errors.length) { setError(r.errors.join('\n')); if (!r.images.length) Alert.alert('That photo didn’t upload', r.errors.join('\n')); }
      return r.images;
    } catch (e) { const m = e instanceof Error ? e.message : 'That image didn’t upload.'; setError(m); Alert.alert('Photos', m); return []; }
    finally { setBusy(false); }
  }
  return { busy, error, pick };
}
