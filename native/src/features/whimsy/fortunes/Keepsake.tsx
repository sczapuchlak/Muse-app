import React, { useState } from 'react';
import { Linking, Pressable, TextInput, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { curiosityCategoryAccents, fortuneLabels, safeSourceUrl, type FortuneContent, type FortuneKind } from '@/lib/whimsy/fortunes';
import type { SavedDiscovery } from '@/lib/whimsy/models';
import { Text } from '@native/components/Text';
import { CssGradient } from '@native/components/CssGradient';
import { MuseStar, mixColor } from '@native/components/MusePrimitives';
import { useTheme } from '@native/theme/ThemeProvider';
import { fonts } from '@native/theme/tokens';
import { Mark, chart } from '@native/features/whimsy/observatory/parts';
import { ColorLabel, GhostButton, TextButton, looks } from './parts';
import { ShareToStream } from '@native/features/stream-share/ShareToStream';

/**
 * FortuneCollectionCard: each keepsake keeps its own shape (FortunesCollection.css): a paper slip for a cookie, a
 * verdict in the glass for the Oracle, a sealed letter for a prophecy and a specimen label for a curiosity. Tapping
 * opens its details (the web's <details>); the saved snapshot stays readable even if the original is gone.
 */
export function Keepsake({ item, kind, content, busy, onReopen, onRemove, onSaveNote }: { item: SavedDiscovery; kind?: FortuneKind; content?: FortuneContent; busy: boolean; onReopen?: () => void; onRemove: () => void; onSaveNote: (note: string) => Promise<boolean> }) {
  const { theme } = useTheme();
  const c = theme.c;
  const [open, setOpen] = useState(false), [editing, setEditing] = useState(false), [draft, setDraft] = useState(item.note ?? '');
  const title = item.snapshot?.title ?? content?.title ?? 'Historical discovery';
  const body = item.snapshot?.body ?? content?.body ?? 'Original content unavailable.';
  const category = item.category || content?.metadata.category || '';
  const accent = curiosityCategoryAccents[category];
  const source = safeSourceUrl(item.snapshot ? item.snapshot.sourceUrl : content?.sources[0]?.url);
  const savedDate = new Intl.DateTimeFormat('en-US', { timeZone: item.timeZone, month: 'short', day: 'numeric', year: 'numeric' }).format(new Date(item.savedAt));
  const shape = kind ?? 'curiosity', look = looks[shape];
  const tint = shape === 'curiosity' ? accent ?? chart(theme, 2) : chart(theme, look.tone);
  const preview = { numberOfLines: open ? undefined : 3 } as const;
  const smallCaps = { fontFamily: fonts.uiSemibold, fontSize: 11.5, letterSpacing: 1.4, textTransform: 'uppercase', color: c.muted, textAlign: 'center' } as const;

  return <View style={{ borderRadius: 18, borderWidth: 1, borderTopWidth: 3, borderLeftWidth: shape === 'curiosity' ? 3 : 1, borderColor: open ? tint : c.border, borderTopColor: tint, borderLeftColor: shape === 'curiosity' ? tint : open ? tint : c.border, backgroundColor: c.surfaceSubtle, overflow: 'hidden', shadowColor: tint, shadowOpacity: open ? 0.2 : 0, shadowRadius: 12 }}>
    <Pressable accessibilityRole="button" accessibilityState={{ expanded: open }} accessibilityLabel={`${kind ? fortuneLabels[kind] : 'Saved discovery'}: ${title}`} onPress={() => setOpen((v) => !v)} style={{ gap: 12, padding: 16 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
        <Mark icon={look.icon} tone={look.tone} size="sm" />
        <Text style={{ fontFamily: fonts.uiBold, fontSize: 11, letterSpacing: 1.3, textTransform: 'uppercase', color: c.muted }}>{kind ? fortuneLabels[kind] : 'Saved discovery'}</Text>
        <View style={{ opacity: open ? 1 : 0.65 }}><MuseStar size={14} /></View>
      </View>
      {shape === 'cookie' ? <>
        <View style={{ marginHorizontal: -4, paddingVertical: 13, paddingHorizontal: 18, transform: [{ rotate: open ? '0deg' : '-1.2deg' }], shadowColor: '#000', shadowOpacity: 0.3, shadowRadius: 9, shadowOffset: { width: 0, height: 6 } }}>
          <CssGradient css="linear-gradient(180deg, #fffaf0, #f6ead2)" style={{ position: 'absolute', inset: 0, borderWidth: 1, borderColor: 'rgba(160,120,60,.18)' }} />
          <Text style={{ position: 'absolute', left: 5, top: '50%', marginTop: -7, fontSize: 9.5, color: '#c9973a' }}>✦</Text><Text style={{ position: 'absolute', right: 5, top: '50%', marginTop: -7, fontSize: 9.5, color: '#c9973a' }}>✦</Text>
          <Text {...(open ? {} : { numberOfLines: 5 })} style={{ fontFamily: fonts.editorial, fontSize: 16.5, lineHeight: 24, textAlign: 'center', color: '#3a2a14' }}>{body}</Text>
        </View>
        <Text style={smallCaps}>{title}</Text>
      </> : shape === 'oracle' ? <>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}>
          <View style={{ width: 46, height: 46, borderRadius: 23, overflow: 'hidden', shadowColor: tint, shadowOpacity: 0.6, shadowRadius: 11 }}>
            <CssGradient css={`radial-gradient(circle at 34% 30%, #ffffff 0%, #ffffff 6%, ${mixColor(tint, 0.55, '#ffffff')} 14%, ${tint} 46%, ${mixColor(tint, 0.55, '#120a22')} 100%)`} style={{ position: 'absolute', inset: 0 }} />
          </View>
          <Text style={{ flex: 1, fontFamily: fonts.display, fontSize: 26, lineHeight: 28, color: c.text }}>{title}</Text>
        </View>
        {item.question ? <Text style={{ fontFamily: fonts.editorialItalic, fontSize: 13, lineHeight: 18, color: c.muted }}>You asked: “{item.question}”</Text> : null}
        <Text {...preview} style={{ fontSize: 14, lineHeight: 21, color: c.text }}>{body}</Text>
      </> : shape === 'prophecy' ? <>
        <View style={{ paddingTop: 26, paddingHorizontal: 16, paddingBottom: 16, borderRadius: 12, borderWidth: 1, borderColor: mixColor(tint, 0.4, c.border), overflow: 'hidden' }}>
          <CssGradient css={`linear-gradient(180deg, ${mixColor(tint, 0.12, c.surfaceSubtle)}, ${c.surfaceSubtle})`} style={{ position: 'absolute', inset: 0 }} />
          <View style={{ position: 'absolute', left: -1, right: -1, top: -1, height: 34, alignItems: 'center' }}><Flap color={mixColor(tint, 0.2, c.surfaceControl)} /></View>
          <View style={{ position: 'absolute', alignSelf: 'center', top: 16, width: 22, height: 22, borderRadius: 11, overflow: 'hidden', alignItems: 'center', justifyContent: 'center', shadowColor: '#000', shadowOpacity: 0.4, shadowRadius: 3 }}>
            <CssGradient css={`radial-gradient(circle at 35% 30%, ${mixColor(tint, 0.6, '#ffffff')}, ${tint} 55%, ${mixColor(tint, 0.6, '#000000')})`} style={{ position: 'absolute', inset: 0 }} />
            <Text style={{ fontSize: 9.5, color: '#ffffff' }}>✦</Text>
          </View>
          <Text {...(open ? {} : { numberOfLines: 5 })} style={{ marginTop: 16, fontFamily: fonts.editorialItalic, fontSize: 16.5, lineHeight: 25, textAlign: 'center', color: c.text }}>{body}</Text>
        </View>
        <Text style={smallCaps}>{title}</Text>
      </> : <>
        {category ? <View style={{ alignSelf: 'flex-start', paddingVertical: 3, paddingHorizontal: 10, borderRadius: 6, borderWidth: 1, borderStyle: 'dashed', borderColor: mixColor(tint, 0.65, c.border) }}><ColorLabel color={accent}>{category}</ColorLabel></View> : null}
        <Text style={{ fontFamily: fonts.editorial, fontSize: 18, lineHeight: 23, color: c.text }}>{title}</Text>
        {!open ? <Text {...preview} style={{ fontSize: 14, lineHeight: 21, color: c.muted }}>{body}</Text> : null}
      </>}
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline', flexWrap: 'wrap', gap: 8 }}>
        <Text style={{ fontSize: 11.5, color: c.muted }}>Saved {savedDate}</Text>
        <Text style={{ fontSize: 11.5, color: c.text }}>{open ? 'Close' : 'Details ↗'}</Text>
      </View>
    </Pressable>
    {open ? <View style={{ gap: 12, padding: 16, borderTopWidth: 1, borderTopColor: c.border }}>
      {shape === 'curiosity' ? <Text style={{ fontSize: 15, lineHeight: 23, color: c.text }}>{body}</Text> : null}
      {shape !== 'curiosity' && category ? <ColorLabel color={accent}>{category}</ColorLabel> : null}
      {item.question && shape !== 'oracle' ? <Text style={{ fontSize: 14, lineHeight: 20, color: c.text }}><Text style={{ fontFamily: fonts.uiSemibold }}>Your question:</Text> {item.question}</Text> : null}
      {item.note ? <Text style={{ fontSize: 14, lineHeight: 21, color: c.text }}><Text style={{ fontFamily: fonts.uiSemibold }}>Your note:</Text> {item.note}</Text> : null}
      {source ? <TextButton label="Original source ↗" color={c.text} onPress={() => void Linking.openURL(source)} /> : null}
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', columnGap: 14 }}>
        {onReopen ? <TextButton label="Reopen experience" disabled={busy} onPress={onReopen} /> : null}
        <ShareToStream kind="fortune" id={item.id} category="fortunes" label="Share" variant="text" />
        <TextButton label="Add or edit note" disabled={busy} onPress={() => { setDraft(item.note ?? ''); setEditing(true); }} />
        <TextButton label="Remove" disabled={busy} onPress={onRemove} />
      </View>
      {editing ? <View style={{ gap: 8 }}>
        <Text style={{ fontFamily: fonts.uiSemibold, fontSize: 13.5, color: c.text }}>Private note</Text>
        <TextInput accessibilityLabel="Private note" autoFocus multiline value={draft} maxLength={2000} editable={!busy} onChangeText={setDraft}
          style={{ fontFamily: fonts.ui, minHeight: 90, padding: 12, borderRadius: 12, borderWidth: 1, borderColor: c.border, backgroundColor: c.surfaceControl, color: c.text, fontSize: 15, textAlignVertical: 'top' }} />
        <View style={{ flexDirection: 'row', gap: 12, alignItems: 'center' }}>
          <GhostButton label="Save note" disabled={busy} onPress={() => void onSaveNote(draft).then((ok) => { if (ok) setEditing(false); })} />
          <TextButton label="Cancel" disabled={busy} onPress={() => setEditing(false)} />
        </View>
      </View> : null}
    </View> : null}
  </View>;
}
/** The envelope flap (.muse-fortune-letter::before): a triangle across the top of the letter. */
function Flap({ color }: { color: string }) {
  return <Svg width="100%" height={34} viewBox="0 0 100 34" preserveAspectRatio="none"><Path d="M0 0H100L50 34Z" fill={color} /></Svg>;
}
