import React, { useMemo, useState } from 'react';
import { Pressable, View } from 'react-native';
import Svg, { Circle, Path } from 'react-native-svg';
import { categories, categoryInfo, type Category } from '@/lib/inner-compass/categories';
import { allTags, matches, relatedIds, sortDiscoveries, sorts, type Discovery, type Sort } from '@/lib/inner-compass/model';
import { Text } from '@native/components/Text';
import { HeartGlyph } from '@native/components/HeartGlyph';
import { Icon } from '@native/components/Icon';
import { Card } from '@native/components/Surfaces';
import { MuseButton, mixColor } from '@native/components/MusePrimitives';
import { MenuButton } from '@native/features/books/Library';
import { useTheme } from '@native/theme/ThemeProvider';
import { fonts } from '@native/theme/tokens';
import { C, addDiscovery, useCompass } from './store';
import { DreamSearch } from '@native/features/whimsy/dreams/parts';
import { solidTag, solidTone } from '@native/features/mindspace/MindspaceArchive';
import { CategoryMark, ChipRow, DiscoveryCard, Kicker, KickerText, QuickAdd, QuietBox, SearchPill, plural, useCompassInk, useFavInk } from './parts';

const PAGE = 36;

/**
 * Collections.tsx: one collection (or all six) with search, tags, stance, significance, sorting and the archive.
 * Philosophy reads as a commonplace book rather than a grid.
 */
export function Collections({ category, onCategory, onOpen, onGarden }: { category: Category | 'all'; onCategory: (c: Category | 'all') => void; onOpen: (id: string) => void; onGarden: (k: 'values' | 'character') => void }) {
  const s = useCompass();
  const { theme } = useTheme();
  const inkOf = useCompassInk();
  const [query, setQuery] = useState(''), [tag, setTag] = useState<string | null>(null), [stance, setStance] = useState<string | null>(null), [favorites, setFavorites] = useState(false);
  const [archived, setArchived] = useState<'hide' | 'only'>('hide'), [sort, setSort] = useState<Sort>('recent'), [shown, setShown] = useState(PAGE), [adding, setAdding] = useState(false);
  const info = category === 'all' ? null : categoryInfo[category];
  const pool = useMemo(() => s.discoveries.filter((d) => category === 'all' || d.category === category), [s.discoveries, category]);
  const list = useMemo(() => sortDiscoveries(pool.filter((d) => matches(d, { query, tag, favorites, stance, archived })), sort), [pool, query, tag, favorites, stance, archived, sort]);
  const tags = useMemo(() => allTags(pool), [pool]);
  const stances = info ? [...(info.stances ?? []), ...(info.kinds?.options ?? [])] : [];
  const archivedCount = pool.filter((d) => d.archivedAt).length;
  const filterCount = [tag, stance, favorites || null].filter(Boolean).length;
  const reset = () => { setTag(null); setStance(null); setFavorites(false); setShown(PAGE); };
  const pick = (c: Category | 'all') => { reset(); setArchived('hide'); onCategory(c); };
  const philosophy = category === 'philosophy' && sort !== 'alpha';
  const count = (c?: Category) => s.discoveries.filter((d) => (!c || d.category === c) && !d.archivedAt).length;
  const on = (x: boolean) => (x ? '✓ ' : '');
  const filterOptions = [{ id: 'fav', label: `${on(favorites)}\u2665\uFE0E Especially significant` }, ...stances.map((x) => ({ id: `s:${x.id}`, label: `${on(stance === x.id)}${x.label}` })), ...tags.slice(0, 40).map((t) => ({ id: `t:${t.tag}`, label: `${on(tag === t.tag)}#${t.tag} · ${t.count}` })), ...(filterCount ? [{ id: 'clear', label: 'Clear filters' }] : [])];
  return (
    <Card pad={14}>
      <View style={{ gap: 14 }}>
        {/* .muse-chip-row.muse-compass-cats: solid tags (app/solid-tags.css), tone by position, pressed = primary 62% + ring */}
        <ChipRow>
          {(['all', ...categories] as const).map((c, i) => { const on = category === c, tone = on ? theme.c.primary : solidTone(theme, i);
            return <Pressable key={c} accessibilityRole="button" accessibilityState={{ selected: on }} accessibilityLabel={c === 'all' ? 'Everything' : categoryInfo[c].title} onPress={() => pick(c)}
              style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 7, minHeight: 34, paddingVertical: 4, paddingHorizontal: 12, borderRadius: 999, borderWidth: on ? 2 : 1, ...solidTag(theme, tone, on), opacity: pressed ? 0.85 : 1 })}>
              {c === 'all' ? null : <CategoryMark category={c} size="xs" />}
              <Text style={{ fontFamily: fonts.uiMedium, fontSize: 12.8, lineHeight: 15.36, color: theme.c.text }}>{c === 'all' ? 'Everything' : categoryInfo[c].title.replace('My ', '')}</Text>
              <Text style={{ fontSize: 11.2, color: theme.c.muted }}>{c === 'all' ? count() : count(c)}</Text></Pressable>; })}
        </ChipRow>

        <View style={{ gap: 4 }}>
          <Kicker>{info ? <><CategoryMark category={info.id} size="xs" /><KickerText>Collection</KickerText></> : 'All six collections'}</Kicker>
          <Text style={{ fontFamily: fonts.display, fontSize: 30, lineHeight: 33, color: theme.c.text }}>{info ? info.title : 'Everything I’ve discovered'}</Text>
          <Text style={{ fontSize: 14, lineHeight: 21, color: theme.c.muted }}>{info ? info.line : 'Values, character, beliefs, philosophy, boundaries and patterns, together.'}</Text>
        </View>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
          {category === 'values' || category === 'character' ? <MuseButton height={44} style={{ flexGrow: 1, borderRadius: 10 }} onPress={() => onGarden(category)} accessibilityLabel={category === 'values' ? 'Discover values' : 'Explore qualities'}><Icon name="sparkle" size={15} color={theme.c.text} /><Text style={{ fontFamily: fonts.uiMedium, fontSize: 13 }}>{category === 'values' ? 'Discover values' : 'Explore qualities'}</Text></MuseButton> : null}
          <MuseButton primary height={44} style={{ flexGrow: 1, borderRadius: 10 }} onPress={() => setAdding((a) => !a)} accessibilityLabel={adding ? 'Close' : info ? `Add a ${info.noun}` : 'Add a discovery'}><Icon name={adding ? 'close' : 'plus'} size={15} color={theme.c.onAccent} /><Text style={{ fontFamily: fonts.uiMedium, fontSize: 12.8, color: theme.c.onAccent }}>{adding ? 'Close' : info ? `Add a ${info.noun}` : 'Add a discovery'}</Text></MuseButton>
        </View>

        {adding ? <QuickAdd key={category} initial={category === 'all' ? 'values' : category} lockCategory={category !== 'all'} areas={s.areas} saving={s.saving} onSave={addDiscovery} /> : null}

        <View style={{ gap: 8 }}>
          <DreamSearch label={`Search ${info ? info.title.replace('My ', '').toLowerCase() : 'discoveries'}`} value={query} onChange={(v) => { setQuery(v); setShown(PAGE); }} placeholder="Search words, meanings, tags" count={query ? list.length : undefined} />
          <View style={{ flexDirection: 'row', gap: 8 }}>
            <MenuButton chip style={{ flex: 1 }} label="Filter" trigger={filterCount ? `Filter · ${filterCount}` : 'Filter'} value={'' as string} options={filterOptions}
              onSelect={(id) => { setShown(PAGE); if (id === 'clear') reset(); else if (id === 'fav') setFavorites((f) => !f); else if (id.startsWith('t:')) setTag((t) => (t === id.slice(2) ? null : id.slice(2))); else setStance((x) => (x === id.slice(2) ? null : id.slice(2))); }} />
            <MenuButton chip style={{ flex: 1 }} label="Sort" trigger={sorts.find((x) => x.id === sort)!.label} value={sort} options={sorts} onSelect={setSort} />
            {archivedCount > 0 || archived === 'only' ? <MuseButton height={38} selected={archived === 'only'} onPress={() => { setArchived((a) => (a === 'only' ? 'hide' : 'only')); setShown(PAGE); }} accessibilityLabel="Archived"><Icon name="archive" size={14} color={theme.c.text} /><Text style={{ fontFamily: fonts.uiMedium, fontSize: 13 }}>{archived === 'only' ? 'Back to current' : `Archived · ${archivedCount}`}</Text></MuseButton> : null}
          </View>
        </View>

        {list.length === 0 ? <Empty info={info} filtered={!!(query || filterCount || archived === 'only')} onAdd={() => setAdding(true)} onGarden={category === 'values' || category === 'character' ? () => onGarden(category) : undefined} ink={info ? inkOf(info.id).ink : theme.c.secondary} />
          : philosophy ? <Commonplace list={list.slice(0, shown)} onOpen={onOpen} />
          : <View style={{ gap: 10 }}>{/* Her call (Dec 9): two per row, like Explorations */}{(() => { const shownList = list.slice(0, shown), rows: Discovery[][] = []; for (let i = 0; i < shownList.length; i += 2) rows.push(shownList.slice(i, i + 2)); return rows.map((row) => <View key={row[0]!.id} style={{ flexDirection: 'row', gap: 10, alignItems: 'stretch' }}>{row.map((d) => <View key={d.id} style={{ flex: 1, minWidth: 0 }}><DiscoveryCard d={d} showCategory={category === 'all'} connections={relatedIds(s.links, d.id).length} onOpen={() => onOpen(d.id)} onFavorite={() => void C.save({ ...d, favorite: !d.favorite })} minHeight={150} /></View>)}{row.length === 1 ? <View style={{ flex: 1 }} /> : null}</View>); })()}</View>}
        {list.length > shown ? <MuseButton label={`Show more · ${list.length - shown} left`} height={38} style={{ alignSelf: 'center' }} onPress={() => setShown((n) => n + PAGE)} /> : null}
        {list.length > 0 ? <Text accessibilityLiveRegion="polite" style={{ textAlign: 'right', fontSize: 13, color: theme.c.muted }}>{plural(list.length, archived === 'only' ? 'archived discovery' : 'discovery', archived === 'only' ? 'archived discoveries' : 'discoveries')}</Text> : null}
      </View>
    </Card>
  );
}

/** Philosophy as a commonplace book: themes as running heads, principles numbered in the margin, quotations credited. */
function Commonplace({ list, onOpen }: { list: Discovery[]; onOpen: (id: string) => void }) {
  const { theme } = useTheme();
  const inkOf = useCompassInk(), fav = useFavInk(), ink = inkOf('philosophy').ink, rule = mixColor(theme.c.text, 0.13);
  const groups = useMemo(() => {
    const m = new Map<string, Discovery[]>();
    for (const d of list) { const k = d.details.theme?.trim() || ''; m.set(k, [...(m.get(k) ?? []), d]); }
    return [...m.entries()].sort(([a], [b]) => (a ? 0 : 1) - (b ? 0 : 1) || a.localeCompare(b));
  }, [list]);
  let n = 0;
  return <View style={{ gap: 22 }}>{groups.map(([th, items]) => (
    <View key={th || '_'}>
      {th || groups.length > 1 ? <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 6 }}><View style={{ flex: 1, height: 1, backgroundColor: rule }} /><Text style={{ fontFamily: fonts.uiBold, fontSize: 11, letterSpacing: 2, textTransform: 'uppercase', color: theme.c.muted }}>{th || 'Unthemed'}</Text><View style={{ flex: 1, height: 1, backgroundColor: rule }} /></View> : null}
      {items.map((d, i) => { n++; const quote = d.details.kind === 'quote'; return (
        <View key={d.id} style={{ flexDirection: 'row', gap: 10, alignItems: 'baseline', paddingVertical: 12, borderBottomWidth: i === items.length - 1 ? 0 : 1, borderBottomColor: rule }}>
          <Text style={{ width: 34, fontFamily: fonts.editorial, fontSize: 12.5, letterSpacing: 0.6, color: mixColor(ink, 0.75, theme.c.text), fontVariant: ['tabular-nums'] }}>{String(n).padStart(2, '0')}</Text>
          <Pressable accessibilityRole="button" onPress={() => onOpen(d.id)} style={{ flex: 1, gap: 4 }}>
            <Text style={{ fontFamily: quote ? fonts.editorialItalic : fonts.editorial, fontSize: 18, lineHeight: 26, color: theme.c.text }}>{quote ? `“${d.title}”` : d.title}</Text>
            {d.details.attribution ? <Text style={{ fontSize: 12.5, color: theme.c.muted }}>— {d.details.attribution}</Text> : null}
            {d.meaning.trim() ? <Text style={{ fontSize: 14, lineHeight: 21, color: theme.c.muted }}>{d.meaning}</Text> : null}
          </Pressable>
          {d.favorite ? <View accessibilityLabel="Especially significant"><HeartGlyph size={13} color={fav} /></View> : null}
        </View>
      ); })}
    </View>
  ))}</View>;
}

function Empty({ info, filtered, onAdd, onGarden, ink }: { info: (typeof categoryInfo)[Category] | null; filtered: boolean; onAdd: () => void; onGarden?: () => void; ink: string }) {
  const { theme } = useTheme();
  if (filtered) return <QuietBox>Nothing matches. Try another word or clear the filters.</QuietBox>;
  return (
    <View style={{ alignItems: 'center', gap: 8, padding: 22, borderRadius: 18, borderWidth: 1, borderStyle: 'dashed', borderColor: mixColor(ink, 0.4, theme.c.border), backgroundColor: theme.c.surfaceSubtle }}>
      <Svg width={110} height={72} viewBox="0 0 120 80"><Circle cx={60} cy={40} r={30} fill="none" stroke={mixColor(ink, 0.45)} strokeDasharray="2 3" /><Circle cx={60} cy={40} r={18} fill="none" stroke={mixColor(ink, 0.45)} strokeDasharray="2 3" /><Path d="M60 14C61.4 36 62 38.6 84 40C62 41.4 61.4 44 60 66C58.6 44 58 41.4 36 40C58 38.6 58.6 36 60 14Z" fill={ink} /></Svg>
      <Text style={{ fontFamily: fonts.display, fontSize: 21, textAlign: 'center', color: theme.c.text }}>{info ? `${info.title} begins with one ${info.noun}` : 'Your Inner World begins with one discovery'}</Text>
      <Text style={{ fontSize: 14, lineHeight: 21, textAlign: 'center', color: theme.c.muted }}>{info ? <>For example: <Text style={{ fontStyle: 'italic', color: theme.c.muted }}>{info.statementPlaceholder}</Text></> : 'A value, a quality, a belief, a principle, a boundary or a pattern you’ve noticed. One sentence is plenty.'}</Text>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, justifyContent: 'center', marginTop: 6 }}>
        <MuseButton primary height={38} onPress={onAdd} accessibilityLabel="Add"><Icon name="plus" size={15} color={theme.c.onAccent} /><Text style={{ fontFamily: fonts.uiMedium, fontSize: 13, color: theme.c.onAccent }}>Add {info ? `a ${info.noun}` : 'a discovery'}</Text></MuseButton>
        {onGarden ? <MuseButton height={38} onPress={onGarden} accessibilityLabel="Browse a library of words"><Icon name="sparkle" size={15} color={theme.c.text} /><Text style={{ fontFamily: fonts.uiMedium, fontSize: 13 }}>Browse a library of words</Text></MuseButton> : null}
      </View>
    </View>
  );
}
