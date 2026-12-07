import { Share } from 'react-native';
import { Directory, File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import { randomUUID } from 'expo-crypto';
import type { ShareRequest } from './share-policy';

/** Only a user-selected destination receives the payload; no upload endpoint or persistent export copy. */
export async function presentShare(request: ShareRequest): Promise<'ok' | 'cancel'> {
  if (!request.file) {
    const result = await Share.share({ title: request.title, message: request.text, url: request.url || undefined });
    return result.action === Share.dismissedAction ? 'cancel' : 'ok';
  }
  if (!await Sharing.isAvailableAsync()) throw new Error('File sharing unavailable');
  const folder = new Directory(Paths.cache, `muse-share-${randomUUID()}`);
  folder.create();
  try {
    const file = new File(folder, request.file.name);
    await file.write(request.file.base64, { encoding: 'base64' });
    await Sharing.shareAsync(file.uri, { mimeType: request.file.mime, dialogTitle: request.title || 'Save or share from Muse' });
    // Expo resolves when the file sheet closes; it does not distinguish save from cancellation.
    return 'ok';
  } finally {
    try { folder.delete(); } catch { /* The OS may already have removed temporary cache contents. */ }
  }
}
