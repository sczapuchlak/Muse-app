import { AppState, Platform } from 'react-native';
import Constants from 'expo-constants';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { File, Directory } from 'expo-file-system';
import { ReadingSurfaceDriver, type ActivityHandle, type SurfaceInput, type WidgetAppearance } from './driver';
import type { ReadingActivitySnapshot } from './model';

export const readingScheme = () => Constants.expoConfig?.extra?.appVariant === 'beta' ? 'muse' : 'muse-dev';
let driver: ReadingSurfaceDriver | null | undefined;
let coverKey = '', coverUri = '';
function surfaceDriver() {
  if (driver !== undefined) return driver;
  driver = null;
  if (Platform.OS !== 'ios' || Constants.executionEnvironment === 'storeClient') return null;
  try {
    // Lazy boundary: existing Expo Go, old binaries and the web still open normally.
    const { ReadingWidget, ReadingActivity, plistSafe } = require('./views') as typeof import('./views');
    const { widgetsDirectory } = require('expo-widgets') as typeof import('expo-widgets');
    if (!widgetsDirectory) return null;
    const directory = new Directory(widgetsDirectory, 'muse-reading');
    const handle = (a: ReturnType<typeof ReadingActivity.start>): ActivityHandle => ({id:a.getId(),update:(p,stale)=>a.update(p,stale),end:()=>a.end('immediate')});
    const key = (scope:string) => `muse.reading.activity.v1.${scope}`;
    driver = new ReadingSurfaceDriver({
      widget: entries => ReadingWidget.updateTimeline(plistSafe(entries)),
      activities: () => ReadingActivity.getInstances().map(handle),
      start: (p: ReadingActivitySnapshot, stale) => handle(ReadingActivity.start(p,p.url,stale)),
      record: async scope => { try { return JSON.parse(await AsyncStorage.getItem(key(scope)) ?? 'null'); } catch { return null; } },
      remember: (scope,record) => record ? AsyncStorage.setItem(key(scope),JSON.stringify(record)) : AsyncStorage.removeItem(key(scope)),
      clearCovers: async () => { if (directory.exists) directory.delete(); coverKey='';coverUri=''; },
      cover: async book => {
        if (!book?.coverUrl) return '';
        const url = new URL(book.coverUrl);
        if (url.protocol!=='https:' || url.username || url.password) return '';
        const nextKey = `${book.id}:${book.coverUrl}`;
        if (coverKey===nextKey && coverUri && new File(coverUri).exists) return coverUri;
        directory.create({intermediates:true,idempotent:true});
        // Download straight into the widget's folder (covers are small). The resize step left image-manipulator temp
        // files that later threw "file doesn't exist" errors, so it's gone; oversized images are skipped.
        const dest = new File(directory,`cover-${Date.now()}.jpg`);
        try { await File.downloadFileAsync(url.href,dest); } catch { return ''; }
        if (!dest.exists) return '';
        if (dest.size>700*1024) { dest.delete(); return ''; }
        // Keep at most the current and previous cover while WidgetKit replaces its timeline.
        const old = directory.list().filter((f):f is File => f instanceof File).sort((a,b)=>b.name.localeCompare(a.name));
        old.slice(2).forEach(f=>{ try { f.delete(); } catch { /* already gone */ } });
        coverKey=nextKey;coverUri=dest.uri;return coverUri;
      },
    });
  } catch { /* No extension in this binary; native surfaces are optional. */ }
  return driver;
}
const appearanceKey = 'muse.reading.widget-appearance.v1';
export async function readWidgetAppearance(): Promise<WidgetAppearance> {
  const v = await AsyncStorage.getItem(appearanceKey).catch(() => null);
  return v === 'light' || v === 'system' ? v : 'dark';
}
export async function saveWidgetAppearance(v: WidgetAppearance) {
  await AsyncStorage.setItem(appearanceKey, v);
  preferredListeners.forEach(l=>l()); // republish the widget with the new look
}
export async function publishReadingSurfaces(input: Omit<SurfaceInput,'scheme'|'foreground'|'appearance'>) {
  const appearance = await readWidgetAppearance();
  return surfaceDriver()?.publish({...input,appearance,scheme:readingScheme(),foreground:AppState.currentState==='active'}).catch(()=>undefined);
}
export function clearReadingSurfaces() { return surfaceDriver()?.clear(readingScheme()).catch(()=>undefined); }
const preferredListeners = new Set<()=>void>();
export const subscribeReadingSelection = (l:()=>void) => {preferredListeners.add(l);return()=>{preferredListeners.delete(l);};};
export const readingSelectionKey = (id:string) => `muse.reading.selection.v1.${readingScheme()}.${id}`;
export async function selectReadingWidgetBook(id:string,bookId:string) {
  await AsyncStorage.setItem(readingSelectionKey(id),bookId);
  preferredListeners.forEach(l=>l());
}
