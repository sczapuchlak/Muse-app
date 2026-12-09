import React, { Fragment, useState } from 'react';
import { Linking, Pressable, ScrollView, TextInput, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { HEARTYEARNING, dreamSymbols, dreamVariations, paginate, type DreamSymbol } from '@/lib/whimsy/dreams';
import { Text } from '@native/components/Text';
import { Screen } from '@native/components/Screen';
import { MuseButton, MuseStar, mixColor } from '@native/components/MusePrimitives';
import { CssGradient } from '@native/components/CssGradient';
import { SearchPill } from '@native/features/envision/compass/parts';
import { useTheme } from '@native/theme/ThemeProvider';
import { fonts } from '@native/theme/tokens';
import { EditorialText } from '../tarot/Grimoire';
import { Artifact, DreamPager, PillToggle, Quiet, categoryGlyph, symbolGlyph, useDreamInk } from './parts';
import { saveMeaning, useDreams } from './store';

const PAGE = 24;
/** #98: the encyclopedia shows one interpretation source (HeartYearning) plus your own symbols. */
const libraryProviders = new Set(['heartyearning', 'personal']);
const letterOf = (name: string) => { const ch = name.replace(/^(a|an|the)\s+/i, '').trim()[0]?.toUpperCase() ?? '#'; return /[A-Z]/.test(ch) ? ch : '#'; };
export type SymbolFrom = 'journal' | 'decoder' | 'encyclopedia' | 'atlas';
export function openSymbol(id: string, from: SymbolFrom, o: { dream?: string; q?: string; category?: string } = {}) {
  const p = new URLSearchParams({ from }); for (const [k, v] of Object.entries(o)) if (v) p.set(k, v);
  router.push(`/dreams/${encodeURIComponent(id)}?${p}` as never);
}

/** Symbol Encyclopedia, the Library of Symbols: the hero is the whole finder (search, categories, A–Z). */
export function DreamLibrary({ symbols, categories, dreamCounts, search, setSearch, category, setCategory, addSymbol }: { symbols: DreamSymbol[]; categories: string[]; dreamCounts: Map<string, number>; search: string; setSearch: (v: string) => void; category: string; setCategory: (v: string) => void; addSymbol: React.ReactNode }) {
  const { theme } = useTheme();
  const c = theme.c, ink = useDreamInk();
  const [letter, setLetter] = useState(''), [pageNo, setPageNo] = useState(0);
  const q = search.trim().toLowerCase(), bySource = symbols.filter((s) => libraryProviders.has(s.provider));
  const matchesText = (s: DreamSymbol) => !q || [s.name, s.description, ...s.aliases, ...s.associations].join(' ').toLowerCase().includes(q);
  const inCategory = bySource.filter((s) => (!category || s.category === category) && matchesText(s)), results = inCategory.filter((s) => !letter || letterOf(s.name) === letter);
  const page = paginate(results, pageNo, PAGE), letters = new Set(inCategory.map((s) => letterOf(s.name)));
  const reset = (fn: () => void) => { fn(); setPageNo(0); };
  const yours = [...dreamCounts].sort((a, b) => b[1] - a[1]).slice(0, 8).map(([id, n]) => ({ symbol: symbols.find((s) => s.id === id), n })).filter((x): x is { symbol: DreamSymbol; n: number } => !!x.symbol);
  const browsing = !q && !category && !letter && page.page === 0;
  const go = (id: string) => openSymbol(id, 'encyclopedia', { q: search, category });
  return <View style={{ gap: 14 }}>
    <View style={{ gap: 12, padding: 18, borderRadius: 22, borderWidth: 1, borderColor: c.border, backgroundColor: mixColor(c.surface, 0.72), overflow: 'hidden' }}>
      <CssGradient css={`radial-gradient(circle at 85% 10%, ${mixColor(ink.chart(6), 0.16)}, transparent 60%), radial-gradient(circle at 0% 100%, ${mixColor(ink.chart(5), 0.1)}, transparent 60%)`} style={{ position: 'absolute', inset: 0 }} />
      <Text variant="eyebrow">An enchanted field guide</Text>
      <Text style={{ fontFamily: fonts.editorialItalic, fontSize: 32, lineHeight: 34, color: c.text }}>{bySource.length.toLocaleString('en-US')} symbols to wander through</Text>
      <Text style={{ fontFamily: fonts.uiSemibold, fontSize: 11.5, lineHeight: 16, letterSpacing: 0.4, textTransform: 'uppercase', color: c.muted }}>HeartYearning’s interpretations are possibilities for curiosity, not fixed meanings. Your personal meanings stay private.</Text>
      <SearchPill label="Search symbols" value={search} onChange={(v) => reset(() => setSearch(v))} placeholder="Search a symbol, a feeling, an association…" count={results.length} />
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6 }} accessibilityLabel="Symbol category">
        <PillToggle on={!category} onPress={() => reset(() => setCategory(''))}><Text style={{ fontSize: 13, color: c.text }}>All <Text style={{ fontSize: 11, color: c.muted }}>{bySource.filter(matchesText).length}</Text></Text></PillToggle>
        {categories.map((cat) => { const n = bySource.filter((s) => s.category === cat && matchesText(s)).length; return n || category === cat ? <PillToggle key={cat} on={category === cat} onPress={() => reset(() => setCategory(category === cat ? '' : cat))}>
          <Text style={{ fontSize: 13, color: c.text }}>{categoryGlyph[cat] ?? '✧'} {cat} <Text style={{ fontSize: 11, color: c.muted }}>{n}</Text></Text></PillToggle> : null; })}
      </ScrollView>
      <View accessibilityLabel="Filter by first letter" style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', gap: 2, paddingTop: 10, borderTopWidth: 1, borderColor: mixColor(c.text, 0.1) }}>
        {'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('').map((l) => { const on = letter === l, off = !letters.has(l);
          return <Pressable key={l} accessibilityRole="button" accessibilityState={{ selected: on, disabled: off }} disabled={off} onPress={() => reset(() => setLetter(on ? '' : l))} style={{ minWidth: 26, height: 28, alignItems: 'center', justifyContent: 'center', borderRadius: 7, borderWidth: on ? 1 : 0, borderColor: c.selectedBorder ?? c.primary, backgroundColor: on ? mixColor(c.primary, 0.14) : 'transparent', opacity: off ? 0.25 : 1 }}>
            <Text style={{ fontFamily: fonts.editorial, fontSize: 13.5, color: c.text }}>{l}</Text></Pressable>; })}
      </View>
    </View>
    <View style={{ gap: 12, padding: 16, borderRadius: 22, borderWidth: 1, borderColor: c.border, overflow: 'hidden' }}>
      <CssGradient css={`radial-gradient(circle at 0% 0%, ${mixColor(ink.chart(6), 0.14)}, transparent 70%)`} style={{ position: 'absolute', inset: 0 }} />
      {browsing && yours.length > 0 ? <View accessibilityLabel="Symbols from your dreams" style={{ gap: 10 }}>
        <Text style={{ fontFamily: fonts.editorialItalic, fontSize: 20, color: c.text }}>From your dreams</Text>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>{yours.map(({ symbol, n }) => <Artifact key={symbol.id} glyph={symbolGlyph(symbol)} label={symbol.name} count={n} onPress={() => go(symbol.id)} />)}</View>
      </View> : <Text style={{ fontFamily: fonts.uiSemibold, fontSize: 11.5, letterSpacing: 0.6, textTransform: 'uppercase', color: c.muted }}>{browsing ? 'Symbols you tag in your dreams gather here.' : 'Can’t find it? Keep it as your own symbol.'}</Text>}
      {addSymbol}
    </View>
    {results.length ? <View style={{ gap: 8 }}>{page.items.map((s) => { const n = dreamCounts.get(s.id) ?? 0;
      return <Pressable key={s.id} accessibilityRole="link" onPress={() => go(s.id)} style={({ pressed }) => ({ flexDirection: 'row', gap: 12, alignItems: 'flex-start', paddingVertical: 12, paddingHorizontal: 14, borderRadius: 14, borderWidth: 1, borderColor: pressed ? c.selectedBorder ?? c.primary : c.border, backgroundColor: c.surfaceSubtle })}>
        <View style={{ width: 34, height: 34, borderRadius: 17, alignItems: 'center', justifyContent: 'center', backgroundColor: mixColor(c.secondary, 0.12) }}><Text style={{ fontSize: 16, color: c.secondary }}>{symbolGlyph(s)}</Text></View>
        <View style={{ flex: 1, gap: 2 }}>
          <Text style={{ fontFamily: fonts.editorial, fontSize: 17.5, lineHeight: 22, color: c.text }}>{s.name}</Text>
          <Text numberOfLines={2} style={{ fontSize: 13.5, lineHeight: 19, color: c.muted }}>{s.description || 'Your own dream symbol.'}</Text>
          <Text style={{ fontSize: 11.5, letterSpacing: 0.4, color: c.muted }}>{categoryGlyph[s.category] ?? '✧'} {s.category} · {s.provider === 'muse' ? 'Muse' : s.provider === 'personal' ? 'Yours' : 'HeartYearning'}{n > 0 ? <Text style={{ fontFamily: fonts.uiBold }}> · ✦ in {n} {n === 1 ? 'dream' : 'dreams'}</Text> : null}</Text>
        </View>
      </Pressable>; })}</View>
      : <Quiet>{`No symbols match ${q ? `“${search.trim()}”` : 'these filters'}. Try a broader word, or add it as your own symbol.`}</Quiet>}
    <DreamPager page={page} onPage={setPageNo} label="Symbol pages" />
    <Text style={{ fontFamily: fonts.uiSemibold, fontSize: 11, lineHeight: 16, letterSpacing: 0.4, textTransform: 'uppercase', color: c.muted }}>Muse’s own symbol prompts, plus dream symbol interpretations powered by the <Text style={{ color: c.primary, textDecorationLine: 'underline' }} onPress={() => void Linking.openURL(HEARTYEARNING.site)}>{HEARTYEARNING.name}</Text>.</Text>
  </View>;
}

const chapters = [['symbol', 'The Symbol'], ['interpretations', 'Interpretations'], ['variations', 'Variations'], ['origins', 'Origins & Perspectives'], ['connections', 'Connections'], ['reflection', 'Reflection']] as const;
type Chapter = typeof chapters[number][0];

/** DreamEncyclopediaEntry: one symbol as numbered chapters, with your own private meaning and the dreams it appears in. */
export function DreamSymbolScreen() {
  const { theme } = useTheme();
  const c = theme.c;
  const q = useLocalSearchParams<{ symbolId: string; from?: string; dream?: string }>(), symbolId = decodeURIComponent(String(q.symbolId));
  const { dreams, extras, extrasReady, custom } = useDreams();
  const symbol = dreamSymbols.find((s) => s.id === symbolId) ?? custom.find((s) => s.id === symbolId) ?? null;
  const personal = extras.meanings.find((m) => m.symbol_id === symbolId), [draft, setDraft] = useState<string | null>(null), [saving, setSaving] = useState(false), [saved, setSaved] = useState(false), [error, setError] = useState('');
  const meaning = draft ?? personal?.meaning ?? '', linked = dreams.filter((d) => d.symbolIds.includes(symbolId));
  const ordered = [...dreamSymbols].sort((a, b) => a.name.localeCompare(b.name)), index = ordered.findIndex((s) => s.id === symbolId);
  const from = q.from, back = from === 'journal' ? 'Back to Dream Journal' : from === 'decoder' ? 'Back to Dream Decoder' : from === 'atlas' ? 'Back to Dream Atlas' : 'Back to Dream Encyclopedia';
  async function save() {
    if (!extrasReady || saving || !symbol) return; setSaving(true); setError(''); setSaved(false);
    try { await saveMeaning(symbol.id, meaning, personal?.revision ?? 0); setDraft(null); setSaved(true); }
    catch (e) { setError(e instanceof Error ? e.message : 'Your meaning could not be saved. Your text remains here.'); }
    finally { setSaving(false); }
  }
  const has = (id: Chapter) => { if (!symbol) return false; if (id === 'variations') return dreamVariations(symbol).length > 0; if (id === 'origins' || id === 'connections') return false; if (id === 'interpretations') return symbol.associations.length > 0 || !!symbol.context || symbol.interpretations.some((i) => i.text !== symbol.description); return true; };
  const p = (t: string) => <Text style={{ fontSize: 15, lineHeight: 25, color: c.text }}>{t}</Text>;
  const content = (id: Chapter): React.ReactNode => {
    if (!symbol) return null;
    switch (id) {
      case 'symbol': return symbol.description ? <EditorialText text={symbol.description} /> : p('This personal symbol has no encyclopedia description. Your own meaning is available in Reflection.');
      case 'interpretations': return <View style={{ gap: 12 }}>
        {symbol.associations.length > 0 && <><Text style={{ fontFamily: fonts.editorial, fontSize: 19, color: c.text }}>Possible associations</Text>{symbol.associations.map((a) => <Text key={a} style={{ fontSize: 15, lineHeight: 23, color: c.text }}><Text style={{ color: c.primary }}>•  </Text>{a}</Text>)}</>}
        {symbol.context ? <EditorialText text={symbol.context} /> : null}
        {symbol.interpretations.filter((i) => i.text !== symbol.description).map((i) => <View key={i.url} style={{ gap: 4, paddingVertical: 10, paddingHorizontal: 14, borderLeftWidth: 2, borderColor: c.secondary, backgroundColor: mixColor(c.secondary, 0.06) }}>{p(i.text)}<Text style={{ fontSize: 12, color: c.muted }}>{i.title} · <Text style={{ color: c.primary, textDecorationLine: 'underline' }} onPress={() => void Linking.openURL(i.url)}>{i.source}</Text></Text></View>)}
      </View>;
      case 'variations': { const v = dreamVariations(symbol); return <View style={{ gap: 8 }}>
        <Text style={{ fontFamily: fonts.uiSemibold, fontSize: 11.5, letterSpacing: 0.6, textTransform: 'uppercase', color: c.muted }}>{v.length} related {v.length === 1 ? 'dream' : 'dreams'} in the encyclopedia</Text>
        {v.map((x) => <Pressable key={x.id} accessibilityRole="link" onPress={() => router.push(`/dreams/${encodeURIComponent(x.id)}?from=encyclopedia` as never)} style={({ pressed }) => ({ flexDirection: 'row', gap: 12, padding: 12, borderRadius: 12, borderWidth: 1, borderColor: pressed ? c.selectedBorder ?? c.primary : c.border, backgroundColor: c.surfaceSubtle })}>
          <Text style={{ fontSize: 18, color: c.secondary }}>{symbolGlyph(x)}</Text>
          <View style={{ flex: 1, gap: 2 }}><Text style={{ fontFamily: fonts.uiBold, fontSize: 14.5, color: c.text }}>{x.name}</Text><Text numberOfLines={2} style={{ fontSize: 13, lineHeight: 18, color: c.muted }}>{x.description}</Text><Text style={{ fontSize: 11.5, color: c.muted }}>{categoryGlyph[x.category] ?? '✧'} {x.category}</Text></View>
        </Pressable>)}</View>; }
      case 'origins': return p('No reviewed historical or cultural perspectives are attached to this entry yet.');
      case 'connections': return p('No related-symbol links are recorded for this entry yet. Your own dreams with this symbol appear in Reflection.');
      case 'reflection': return <View style={{ gap: 10 }}>
        {symbol.question ? <Text style={{ fontFamily: fonts.editorial, fontSize: 18, lineHeight: 26, color: c.muted }}>{symbol.question}</Text> : null}
        <Text style={{ fontSize: 13.5, color: c.text }}>Your own meaning</Text>
        <TextInput accessibilityLabel="Your own meaning" multiline value={meaning} maxLength={10000} onChangeText={(t) => { setDraft(t); setSaved(false); }} placeholder="What does this symbol mean in your dreams?" placeholderTextColor={c.muted}
          style={{ fontFamily: fonts.ui, minHeight: 100, padding: 10, borderRadius: 10, borderWidth: 1, borderColor: c.border, backgroundColor: c.surfaceControl ?? c.surfaceSubtle, fontSize: 15, color: c.text, textAlignVertical: 'top' }} />
        <MuseButton primary height={40} label={saving ? 'Saving…' : 'Save my meaning'} disabled={!extrasReady || saving || meaning === (personal?.meaning ?? '')} onPress={() => void save()} style={{ alignSelf: 'flex-start', paddingHorizontal: 14 }} />
        {saved ? <Text accessibilityRole="alert" style={{ fontSize: 13.5, color: c.muted }}>Your meaning was saved.</Text> : null}
        {error ? <Text accessibilityRole="alert" style={{ fontSize: 13.5, color: c.text }}>{error}</Text> : null}
        <Text style={{ marginTop: 6, fontFamily: fonts.editorial, fontSize: 19, color: c.text }}>Dreams with this symbol</Text>
        {linked.length ? linked.map((d) => <Pressable key={d.id} accessibilityRole="link" onPress={() => router.navigate(`/dreams?view=decoder&dream=${encodeURIComponent(d.id)}` as never)}><Text style={{ fontSize: 15, color: c.primary }}>{d.date} · {d.title || 'A dream remembered'}</Text></Pressable>) : p('No saved dreams use this symbol yet.')}
      </View>;
    }
  };
  return <Screen title="Whimsy" back>
    <View accessibilityLabel="Breadcrumb" style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 6 }}>
      {['Whimsy', 'Dreamscapes', 'Encyclopedia'].map((l, i) => <Fragment key={l}><Pressable accessibilityRole="link" onPress={() => i === 0 ? router.push('/more' as never) : router.navigate(`/dreams${i === 2 ? '?view=encyclopedia' : ''}` as never)}><Text style={{ fontSize: 12.5, color: c.muted, textDecorationLine: 'underline' }}>{l}</Text></Pressable><Text style={{ fontSize: 12.5, color: c.muted }}>›</Text></Fragment>)}
      <Text style={{ fontSize: 12.5, color: c.text }}>{symbol?.name ?? 'Symbol'}</Text>
    </View>
    <MuseButton height={38} label={`${back} →`} onPress={() => router.canGoBack() ? router.back() : router.navigate('/dreams' as never)} style={{ alignSelf: 'flex-start', paddingHorizontal: 13 }} />
    {!symbol ? <View style={{ padding: 20, borderRadius: 20, borderWidth: 1, borderColor: c.border, backgroundColor: c.surfaceSubtle }}><Text style={{ color: c.text }}>{extrasReady ? 'This symbol is unavailable in your encyclopedia.' : 'Loading your private symbol library…'}</Text></View> : <>
      <View style={{ flexDirection: 'row', gap: 18, alignItems: 'center', padding: 18, borderRadius: 22, borderWidth: 1, borderColor: c.border, backgroundColor: c.surfaceSubtle }}>
        <View style={{ width: 86, alignItems: 'center', justifyContent: 'center' }}>{symbol.icon ? <><Text style={{ fontSize: 56 }}>{symbol.icon}</Text><View style={{ position: 'absolute', right: 0, top: 0 }}><MuseStar size={22} /></View></> : <MuseStar size={76} />}</View>
        <View style={{ flex: 1, gap: 6 }}>
          <Text style={{ fontFamily: fonts.uiSemibold, fontSize: 10.5, letterSpacing: 1.3, textTransform: 'uppercase', color: c.muted }}>{symbol.category} · Dream Encyclopedia</Text>
          <Text style={{ fontFamily: fonts.editorialItalic, fontSize: 34, lineHeight: 37, color: c.text }}>{symbol.name}</Text>
          {symbol.description ? <Text numberOfLines={4} style={{ fontFamily: fonts.editorial, fontSize: 15.5, lineHeight: 22, color: c.muted }}>{symbol.description}</Text> : null}
          <Text style={{ fontSize: 11.5, lineHeight: 16, color: c.muted }}>{symbol.sourceUrl ? <Text style={{ color: c.primary, textDecorationLine: 'underline' }} onPress={() => void Linking.openURL(symbol.sourceUrl!)}>{symbol.source}</Text> : symbol.source} · Interpretations are possibilities shaped by your own experience.</Text>
        </View>
      </View>
      {chapters.filter(([id]) => has(id)).map(([id, label], i) => <View key={id} style={{ gap: 12, padding: 18, borderRadius: 20, borderWidth: 1, borderColor: id === 'reflection' ? mixColor(c.primary, 0.35, c.border) : c.border, backgroundColor: id === 'reflection' ? mixColor(c.primary, 0.05, c.surfaceSubtle) : c.surfaceSubtle }}>
        <Text style={{ fontFamily: fonts.editorialItalic, fontSize: 26, lineHeight: 31, color: c.text }}><Text style={{ color: c.primary }}>{['I', 'II', 'III', 'IV', 'V', 'VI'][i]}</Text>  {label}</Text>
        {content(id)}
      </View>)}
      {index >= 0 && <View accessibilityLabel="Adjacent symbols" style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap' }}>
        {ordered[index - 1] ? <MuseButton height={42} label={`← ${ordered[index - 1]!.name}`} onPress={() => router.replace(`/dreams/${encodeURIComponent(ordered[index - 1]!.id)}` as never)} style={{ paddingHorizontal: 12 }} /> : <View />}
        {ordered[index + 1] ? <MuseButton height={42} label={`${ordered[index + 1]!.name} →`} onPress={() => router.replace(`/dreams/${encodeURIComponent(ordered[index + 1]!.id)}` as never)} style={{ paddingHorizontal: 12 }} /> : null}
      </View>}
    </>}
    <Text style={{ paddingBottom: 12, fontSize: 11.5, lineHeight: 16, color: c.muted }}>Dream symbol interpretations powered by the <Text style={{ color: c.primary, textDecorationLine: 'underline' }} onPress={() => void Linking.openURL(HEARTYEARNING.site)}>{HEARTYEARNING.name}</Text>, alongside Muse’s own prompts.</Text>
  </Screen>;
}
