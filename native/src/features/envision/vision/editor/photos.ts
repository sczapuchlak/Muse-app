import type { Asset } from '@/lib/vision-boards/model';
import { pickPrivateImages } from '@native/features/private-images/pickPrivateImages';

/** Board photos: up to 10 at a time, keeping transparency (web BoardEditor: `keepTransparency: true`). */
export async function pickBoardPhotos(userId: string, boardId: string, multiple = true): Promise<{ assets: Asset[]; errors: string[] }> {
  const r = await pickPrivateImages(userId, boardId, { limit: multiple ? 10 : 1, keepTransparency: true });
  return { assets: r.images.map(({ path, thumbnailPath, width, height, mime, name, alpha }) => ({ path, thumbnailPath, width, height, mime, name, ...(alpha ? { alpha } : {}) })), errors: r.errors };
}
