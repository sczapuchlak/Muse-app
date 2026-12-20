// Share a book to an Instagram Story: components/whimsy/ShareBookCard.tsx on iPhone. The card is drawn by Production's
// own lib/books/finish-card.ts (drawFinishCard) inside a hidden web view, so all four templates match the website
// pixel for pixel; the app supplies the theme colours, Muse's fonts and the cover. Share hands the PNG to the iOS
// share sheet (Instagram → Story, or Save Image). Nothing is uploaded or saved by Muse.
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, Image, Pressable, View, useWindowDimensions } from 'react-native';
import { WebView } from 'react-native-webview';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Asset } from 'expo-asset';
import { Directory, File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import { randomUUID } from 'expo-crypto';
import type { Book, ReadingSession } from '@/lib/whimsy/models';
import { cardFileName, finishCardFor, finishTemplates, shareableReads, type FinishTemplate } from '@/lib/books/finish-card';
import { MuseModal } from '@native/components/MuseModal';
import { Text } from '@native/components/Text';
import { Icon } from '@native/components/Icon';
import { Button } from '@native/components/Controls';
import { ChoiceMenu, mixColor } from '@native/components/MusePrimitives';
import { useTheme } from '@native/theme/ThemeProvider';
import { fonts } from '@native/theme/tokens';
import { finishCardScript } from './finishCardWeb.generated';

const templateKey = 'muse.shareCard.template';
const FONTS: [family: string, weight: number, style: 'normal' | 'italic', module: number][] = [
  ['MuseSerif', 500, 'normal', require('../../../../assets/fonts/MuseFrauncesEditorial.ttf')],
  ['MuseSerif', 600, 'normal', require('../../../../assets/fonts/MuseFrauncesSemibold.ttf')],
  ['MuseSerif', 700, 'normal', require('../../../../assets/fonts/MuseFrauncesBold.ttf')],
  ['MuseSerif', 500, 'italic', require('../../../../assets/fonts/MuseFrauncesDisplay.ttf')],
  ['MuseSerif', 700, 'italic', require('../../../../assets/fonts/MuseFrauncesBoldItalic.ttf')],
  ['MuseSans', 400, 'normal', require('../../../../assets/fonts/MuseJakartaRegular.ttf')],
  ['MuseSans', 500, 'normal', require('../../../../assets/fonts/MuseJakartaMedium.ttf')],
  ['MuseSans', 600, 'normal', require('../../../../assets/fonts/MuseJakartaSemibold.ttf')],
  ['MuseSans', 700, 'normal', require('../../../../assets/fonts/MuseJakartaBold.ttf')],
  ['MuseSans', 800, 'normal', require('../../../../assets/fonts/MuseJakartaExtraBold.ttf')],
];

let fontCss: Promise<string> | null = null;
/** Muse's own font files as @font-face rules, read once per launch. */
function loadFontCss() {
  return fontCss ??= Promise.all(FONTS.map(async ([family, weight, style, mod]) => {
    const asset = Asset.fromModule(mod); await asset.downloadAsync();
    const b64 = await new File(asset.localUri ?? asset.uri).base64();
    return `@font-face{font-family:${family};font-weight:${weight};font-style:${style};src:url(data:font/ttf;base64,${b64}) format('truetype');}`;
  })).then((rules) => rules.join('\n')).catch((e) => { fontCss = null; throw e; });
}

/** The cover as a data URL, fetched by the phone itself (no website cover route needed); null when it can't load. */
async function loadCover(url: string | undefined): Promise<string | null> {
  if (!url) return null;
  const folder = new Directory(Paths.cache, `muse-cover-${randomUUID()}`);
  try {
    folder.create();
    const file = await File.downloadFileAsync(url, folder);
    const type = file.type || (/\.png(\?|$)/i.test(url) ? 'image/png' : 'image/jpeg');
    return `data:${type};base64,${await file.base64()}`;
  } catch { return null; } finally { try { folder.delete(); } catch { /* cache is temporary anyway */ } }
}

const html = (css: string) => `<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width"><style>${css}</style></head><body>
<script>${finishCardScript}</script>
<script>
function rgb(v,f){var p=document.createElement('span');p.style.color='';p.style.color=v;if(!p.style.color)return f;document.body.append(p);
 var x=document.createElement('canvas').getContext('2d');x.canvas.width=x.canvas.height=1;x.fillStyle='#000';x.fillStyle=getComputedStyle(p).color;x.fillRect(0,0,1,1);
 var d=x.getImageData(0,0,1,1).data;p.remove();return [d[0],d[1],d[2]];}
var hex=function(c){return 'rgb('+c[0]+','+c[1]+','+c[2]+')';},lum=function(c){return (0.2126*c[0]+0.7152*c[1]+0.0722*c[2])/255;};
var covers={};
window.museDraw=async function(job){try{
 await Promise.all(['500 10px MuseSerif','600 10px MuseSerif','700 10px MuseSerif','italic 500 10px MuseSerif','italic 700 10px MuseSerif','400 10px MuseSans','500 10px MuseSans','600 10px MuseSans','700 10px MuseSans','800 10px MuseSans'].map(function(f){return document.fonts.load(f);}));
 var t=job.theme,bg=rgb(t.bg,[8,8,20]);
 var theme={a:hex(rgb(t.a,[124,92,255])),b:hex(rgb(t.b,[56,214,196])),pop:hex(rgb(t.pop,[255,92,170])),bg:hex(bg),ink:hex(rgb(t.ink,[255,255,255])),dark:lum(bg)<0.5,serif:'MuseSerif, Georgia, serif',sans:'MuseSans, system-ui, sans-serif'};
 var img=null;if(job.cover){img=covers[job.cover.slice(0,200)+job.cover.length];if(!img){img=new Image();img.src=job.cover;await img.decode();covers[job.cover.slice(0,200)+job.cover.length]=img;}}
 var c=document.createElement('canvas');window.MuseFinishCard.drawFinishCard(c,job.card,job.template,img,theme);
 window.ReactNativeWebView.postMessage(JSON.stringify({id:job.id,png:c.toDataURL('image/png')}));
}catch(e){window.ReactNativeWebView.postMessage(JSON.stringify({id:job.id,error:String(e&&e.message||e)}));}};
window.ReactNativeWebView.postMessage(JSON.stringify({ready:true}));
</script></body></html>`;

export function ShareBookCard({ book, sessions, today, onClose }: { book: Book; sessions: ReadingSession[]; today: string; onClose: () => void }) {
  const { theme } = useTheme(), c = theme.c, win = useWindowDimensions();
  const reads = useMemo(() => shareableReads(book), [book]);
  const [readId, setReadId] = useState(reads[0]?.id), [template, setTemplate] = useState<FinishTemplate>('starlight');
  const [css, setCss] = useState<string | null>(null), [cover, setCover] = useState<string | null | undefined>(undefined), [ready, setReady] = useState(false);
  const [png, setPng] = useState<string | null>(null), [status, setStatus] = useState<'drawing' | 'ready' | 'shared' | 'error'>('drawing');
  const web = useRef<WebView<{}>>(null), job = useRef(0);
  const read = reads.find((r) => r.id === readId) ?? reads[0];
  const card = useMemo(() => read ? finishCardFor(book, sessions, read, today) : null, [book, sessions, read, today]);

  useEffect(() => { void AsyncStorage.getItem(templateKey).then((v) => { if (finishTemplates.some((t) => t.id === v)) setTemplate(v as FinishTemplate); }); }, []);
  useEffect(() => { let live = true; loadFontCss().then((v) => { if (live) setCss(v); }).catch(() => { if (live) setCss(''); }); return () => { live = false; }; }, []);
  useEffect(() => { let live = true; setCover(undefined); void loadCover(book.coverUrl).then((v) => { if (live) setCover(v); }); return () => { live = false; }; }, [book.coverUrl]);
  // Draw whenever the read, template, theme or cover changes.
  useEffect(() => {
    if (!ready || !card || cover === undefined) return;
    const id = ++job.current; setStatus('drawing'); setPng(null);
    const payload = { id, card, template, cover, theme: { a: c.primary, b: c.secondary, pop: c.pop, bg: c.background, ink: c.text } };
    web.current?.injectJavaScript(`window.museDraw(${JSON.stringify(payload)});true;`);
  }, [ready, card, template, cover, c.primary, c.secondary, c.pop, c.background, c.text]);

  const pick = (t: FinishTemplate) => { setTemplate(t); void AsyncStorage.setItem(templateKey, t).catch(() => {}); };
  async function share() {
    if (!png || !card) return;
    const folder = new Directory(Paths.cache, `muse-share-${randomUUID()}`);
    try {
      folder.create();
      const file = new File(folder, cardFileName(card, template));
      file.write(png.slice(png.indexOf(',') + 1), { encoding: 'base64' });
      await Sharing.shareAsync(file.uri, { mimeType: 'image/png', UTI: 'public.png', dialogTitle: book.title });
      setStatus('shared');
    } catch { setStatus('error'); } finally { try { folder.delete(); } catch { /* temporary */ } }
  }

  const busy = status === 'drawing' || !png;
  const previewH = Math.min(win.height * 0.52, 520);
  const label = (t: FinishTemplate) => finishTemplates.find((x) => x.id === t)!.label;
  return (
    <MuseModal visible title={card?.state === 'reading' ? 'Share where you are' : 'Share this book'} onClose={onClose} size="tall">
      <View style={{ gap: 14 }}>
        {css !== null ? <View pointerEvents="none" style={{ position: 'absolute', width: 2, height: 2, opacity: 0 }}>
          <WebView<{}> ref={web} originWhitelist={['*']} source={{ html: html(css) }} javaScriptEnabled
            onMessage={(e) => { try { const m = JSON.parse(e.nativeEvent.data); if (m.ready) { setReady(true); return; } if (m.id !== job.current) return; if (m.error) { setStatus('error'); return; } setPng(m.png); setStatus('ready'); } catch { setStatus('error'); } }} />
        </View> : null}
        {/* .muse-share-card-preview: the 9:16 card, radius 18, soft shadow, on the subtle surface while it draws. */}
        <View style={{ alignItems: 'center', justifyContent: 'center' }}>
          <View accessibilityRole="image" accessibilityLabel={card ? `${label(template)} card for ${card.title}` : 'Share card'} style={{ height: previewH, aspectRatio: 9 / 16, borderRadius: 18, overflow: 'hidden', backgroundColor: c.surfaceSubtle, alignItems: 'center', justifyContent: 'center', shadowColor: '#000', shadowOpacity: 0.35, shadowRadius: 24, shadowOffset: { width: 0, height: 24 } }}>
            {png ? <Image source={{ uri: png }} style={{ width: '100%', height: '100%' }} /> : null}
            {busy ? <View style={{ position: 'absolute', alignItems: 'center', gap: 8 }}>{status === 'error' ? null : <ActivityIndicator color={c.muted} />}<Text variant="meta" tone="muted">{status === 'error' ? 'Couldn’t make the image.' : 'Making your card…'}</Text></View> : null}
          </View>
        </View>
        {reads.length > 1 ? <View style={{ gap: 6 }}>
          <Text variant="meta" tone="muted">Which read</Text>
          <ChoiceMenu label="Which read" value={read?.id ?? ''} valueLabel={read?.open ? 'Reading now' : `Read ${read?.number}`} onSelect={(id) => setReadId(id)}
            options={reads.map((r) => ({ id: r.id, label: r.open ? 'Reading now' : `Read ${r.number}${r.finishedOn ? ` · finished ${new Intl.DateTimeFormat('en-US', { month: 'short', year: 'numeric', timeZone: 'UTC' }).format(new Date(`${r.finishedOn}T12:00:00Z`))}` : ''}` }))} />
        </View> : null}
        {/* .muse-share-card-templates: two columns of choices, the chosen one tinted with an accent underline. */}
        <View accessibilityRole="radiogroup" accessibilityLabel="Template" style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
          {finishTemplates.map((t) => { const on = template === t.id; return (
            <Pressable key={t.id} accessibilityRole="radio" accessibilityState={{ checked: on }} onPress={() => pick(t.id)}
              style={{ width: '48.5%', minHeight: 64, gap: 2, paddingVertical: 10, paddingHorizontal: 12, borderRadius: 14, borderWidth: 1, borderColor: on ? c.selectedBorder : c.border, backgroundColor: on ? mixColor(c.primary, 0.14, c.surfaceSubtle) : c.surfaceSubtle, borderBottomWidth: on ? 2 : 1, borderBottomColor: on ? c.secondary : c.border }}>
              <Text style={{ fontFamily: fonts.editorialSemibold, fontStyle: 'italic', fontSize: 16.8, color: c.text }}>{t.label}</Text>
              <Text style={{ fontFamily: fonts.ui, fontSize: 11.84, lineHeight: 15.4, color: c.muted }}>{t.note}</Text>
            </Pressable>); })}
        </View>
        <Text variant="meta" tone="muted">Colours follow your theme. {card?.state === 'reading' ? 'Progress, sessions and time so far' : 'Pages, sessions, time read, your rating and emojis'} are on it; your review isn’t.{!book.coverUrl ? ' No cover saved, so the card draws one.' : cover === null ? ' The cover couldn’t be loaded, so the card draws one.' : ''}</Text>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 10 }}>
          <Button label="Share" icon="share" disabled={busy} onPress={() => void share()} />
          <Button label="Save image" kind="secondary" disabled={busy} onPress={() => void share()} />
          {status === 'shared' ? <Text variant="meta" tone="muted">Shared ✦</Text> : status === 'error' && png ? <Text variant="meta" tone="muted">Couldn’t share the image. Try again.</Text> : null}
        </View>
        <Text variant="meta" tone="muted">Share → Instagram → Story. Save image is in the same sheet.</Text>
      </View>
    </MuseModal>
  );
}
