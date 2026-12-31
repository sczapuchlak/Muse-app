import React, { useEffect, useMemo, useState } from 'react';
import { Alert, Pressable, View } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { backgroundPresets, blankBoard, boardFieldsValid, boardPeriods, boardSizes, boardSorts, canvasOf, coverPresets, isBook, libraryView, LIMITS, periodLabel, periodStartFor, type Background, type BoardPeriod, type BoardSize, type BoardSort, type CoverPreset, type PeriodFilter, type VisionBoard } from '@/lib/vision-boards/model';
import { coverBoard, coverPresetInfo, displayBoard } from '@/lib/vision-boards/covers';
import { newPage } from '@/lib/vision-boards/book';
import { Sheet } from '@native/components/Screen';
import { Text } from '@native/components/Text';
import { Icon } from '@native/components/Icon';
import { Card } from '@native/components/Surfaces';
import { MuseStar, mixColor, webRadius } from '@native/components/MusePrimitives';
import { Segmented, tap } from '@native/components/Controls';
import { CssGradient } from '@native/components/CssGradient';
import { useTheme } from '@native/theme/ThemeProvider';
import { fonts } from '@native/theme/tokens';
import { MenuButton } from '@native/features/books/Library';
import { SearchPill } from '../compass/parts';
import { Btn, LabeledInput, Quiet, go, openMenu, usePhone } from '../compass/stories/parts';
import { BoardPreview } from './BoardPreview';
import { BoardView } from './BoardView';
import { Boards, useVisionBoards } from './store';

const prefsKey = 'muse.vision.library';
type FormatFilter = 'all' | 'board' | 'book';
type Prefs = { sort: BoardSort; period: PeriodFilter; format: FormatFilter };
const formatFilters: { id: FormatFilter; label: string }[] = [{ id: 'all', label: 'All Visions' }, { id: 'board', label: 'Vision Boards' }, { id: 'book', label: 'Books' }];
const periodFilters: { id: PeriodFilter; label: string }[] = [{ id: 'all', label: 'All periods' }, ...boardPeriods, { id: 'none', label: 'No period' }];
const edited = (iso: string) => new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric', year: 'numeric' }).format(new Date(iso));

/**
 * Envision → Visions (components/envision/vision/VisionBoards.tsx): the library of Vision Boards and Books (search,
 * Show/Period/Sort kept on this device, cards with the board or the book's cover), and the one that's open (`board`).
 */
export function VisionBoards({ today, openId, onOpen }: { today: string; openId: string | null; onOpen: (id: string | null) => void }) {
  const lib = useVisionBoards();
  const { theme } = useTheme();
  const [prefs, setPrefs] = useState<Prefs>({ sort: 'updated', period: 'all', format: 'all' });
  useEffect(() => { void AsyncStorage.getItem(prefsKey).then((raw) => { try { const v = JSON.parse(raw ?? '{}'); setPrefs({ sort: boardSorts.some((s) => s.id === v.sort) ? v.sort : 'updated', period: periodFilters.some((p) => p.id === v.period) ? v.period : 'all', format: formatFilters.some((f) => f.id === v.format) ? v.format : 'all' }); } catch { /* defaults */ } }); }, []);
  const changePrefs = (p: Partial<Prefs>) => setPrefs((v) => { const next = { ...v, ...p }; void AsyncStorage.setItem(prefsKey, JSON.stringify(next)).catch(() => undefined); return next; });
  const [query, setQuery] = useState('');
  const [details, setDetails] = useState<VisionBoard | null>(null);
  const visible = useMemo(() => libraryView(lib.boards, query, prefs.period, prefs.sort).filter((b) => prefs.format === 'all' || (prefs.format === 'book') === isBook(b)), [lib.boards, query, prefs]);
  const open = lib.boards.find((b) => b.id === openId);
  const create = () => { Boards.clearError(); setDetails(blankBoard(Boards.newId(), new Date().toISOString())); };
  const remove = (b: VisionBoard) => Alert.alert(`Delete “${b.title}”?`, `${isBook(b) ? 'The book, its cover and pages' : 'The board, its arrangement'} and the photos only it uses are deleted for good. Linked Aspirations, Bucket List dreams and Intentions are not touched.`, [
    { text: 'Keep it', style: 'cancel' },
    { text: `Delete ${isBook(b) ? 'book' : 'board'}`, style: 'destructive', onPress: () => void Boards.remove(b).then((ok) => { if (!ok) Alert.alert('Not deleted', 'This Vision changed on another device. Reload to see the latest before deleting.'); }) },
  ]);

  if (openId && lib.status.loaded && !lib.status.error) {
    if (!open) return <Card pad={14}><View style={{ gap: 10 }}><Quiet>This Vision isn’t here any more. It may have been deleted on another device.</Quiet><Btn label="Back to Visions" onPress={() => onOpen(null)} /></View></Card>;
    return <BoardView key={open.id} board={open} onBack={() => onOpen(null)} onDetails={() => { Boards.clearError(); setDetails(open); }} detailsSheet={details && <BoardDetails initial={details} today={today} busy={lib.status.saving} error={lib.status.error} onClose={() => setDetails(null)} onSave={(b) => void Boards.save(b).then((saved) => { if (saved) setDetails(null); })} />} />;
  }

  return <View style={{ gap: 12 }}>
    {lib.status.error && !details ? <Text style={{ color: theme.c.urgency, fontSize: 13.5 }}>{lib.status.error}</Text> : null}
    {!lib.status.loaded ? <Quiet>Loading your Visions…</Quiet> : lib.status.unavailable ? null : !lib.boards.length ? <EmptyLibrary onCreate={create} /> : <>
      <View style={{ gap: 8 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
          <SearchPill label="Search your Visions" value={query} onChange={setQuery} placeholder="Search Visions, themes, periods…" count={query ? visible.length : undefined} />
          {/* The small square + used to add elsewhere (Planner's Add task), not a labelled button. */}
          <Pressable accessibilityRole="button" accessibilityLabel="New Vision" onPress={create}
            style={({ pressed }) => ({ width: 38, height: 38, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: theme.c.border, borderRadius: webRadius.control, backgroundColor: pressed ? theme.c.washSecondary : theme.c.surfaceControl })}>
            <Icon name="plus" size={16} color={theme.c.selectedText} />
          </Pressable>
        </View>
        <View style={{ flexDirection: 'row', gap: 6 }}>
          <MenuButton label="Show" trigger={formatFilters.find((f) => f.id === prefs.format)!.label} value={prefs.format} options={formatFilters} onSelect={(id) => changePrefs({ format: id })} height={34} small style={{ flex: 1, minWidth: 0 }} />
          <MenuButton label="Period" trigger={periodFilters.find((p) => p.id === prefs.period)!.label} value={prefs.period} options={periodFilters} onSelect={(id) => changePrefs({ period: id })} height={34} small style={{ flex: 1, minWidth: 0 }} />
          <MenuButton label="Sort" trigger={boardSorts.find((s) => s.id === prefs.sort)!.label} value={prefs.sort} options={boardSorts} onSelect={(id) => changePrefs({ sort: id })} height={34} small style={{ flex: 1.3, minWidth: 0 }} />
        </View>
      </View>
      {!visible.length ? <Text style={{ fontSize: 13.5, color: theme.c.muted }}>Nothing matches. <Text style={{ color: theme.c.text, textDecorationLine: 'underline' }} onPress={() => { setQuery(''); changePrefs({ period: 'all', format: 'all' }); }}>Show all Visions</Text></Text>
        : <Grid items={visible} render={(b) => <BoardCard board={b} busy={lib.status.saving} onOpen={() => onOpen(b.id)} onDetails={() => { Boards.clearError(); setDetails(b); }} onDuplicate={() => void Boards.duplicate(b)} onDelete={() => remove(b)} />} />}
    </>}
    {details && <BoardDetails initial={details} today={today} busy={lib.status.saving} error={lib.status.error} onClose={() => setDetails(null)}
      onSave={(b) => void Boards.save(b).then((saved) => { if (!saved) return; const isNew = details.revision === 0; setDetails(null); if (isNew) onOpen(saved.id); })} />}
  </View>;
}

/** .muse-vision-grid: auto-fill columns of at least 260px; two columns on a phone (compact). */
function Grid<T extends { id: string }>({ items, render }: { items: T[]; render: (t: T) => React.ReactNode }) {
  const [w, setW] = useState(0), gap = 10, phone = usePhone();
  const cols = phone ? 2 : Math.max(1, Math.floor((w + 16) / (260 + 16))), cw = cols ? (w - gap * (cols - 1)) / cols : 0;
  return <View onLayout={(e) => setW(e.nativeEvent.layout.width)} style={{ flexDirection: 'row', flexWrap: 'wrap', gap }}>
    {w > 0 && items.map((t) => <View key={t.id} style={{ width: cw }}>{render(t)}</View>)}
  </View>;
}

function BoardCard({ board: b, busy, onOpen, onDetails, onDuplicate, onDelete }: { board: VisionBoard; busy: boolean; onOpen: () => void; onDetails: () => void; onDuplicate: () => void; onDelete: () => void }) {
  const { theme } = useTheme();
  const period = periodLabel(b.period, b.periodStart), book = isBook(b), count = book ? b.pages?.length ?? 0 : b.elements.length;
  const menu = () => openMenu(b.title, [{ label: 'Open', run: onOpen }, { label: 'Rename & details', run: onDetails }, ...(busy ? [] : [{ label: 'Duplicate', run: onDuplicate }]), { label: 'Delete…', destructive: true, run: onDelete }]);
  return <Card pad={0} style={{ flexGrow: 1 }}>
    <Pressable accessibilityRole="button" accessibilityLabel={`Open ${b.title}`} onPress={() => { tap(); onOpen(); }} onLongPress={menu} style={{ padding: 7, paddingBottom: 0 }}>
      {book ? <BookObject board={b} /> : <CardPreview board={b} />}
    </Pressable>
    <View style={{ gap: 3, paddingHorizontal: 10, paddingTop: 7, paddingBottom: 10 }}>
      <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 6 }}>
        <Text onPress={onOpen} numberOfLines={2} style={{ flex: 1, fontFamily: fonts.displayRegular, fontSize: 16.5, lineHeight: 20, color: theme.c.text }}>{b.title}</Text>
        <Pressable accessibilityRole="button" accessibilityLabel={`${b.title}: more`} hitSlop={8} onPress={menu} style={{ width: 26, height: 26, alignItems: 'center', justifyContent: 'center', borderRadius: 13 }}><Icon name="more" size={16} color={theme.c.muted} /></Pressable>
      </View>
      {b.theme ? <Text numberOfLines={1} style={{ fontFamily: fonts.uiBold, fontSize: 10.5, letterSpacing: 1.2, textTransform: 'uppercase', color: theme.c.muted }}>{b.theme}</Text> : null}
      <Text style={{ fontFamily: fonts.uiMedium, fontSize: 11.5, lineHeight: 15, color: theme.c.muted }}>
        {book ? <Text style={{ fontFamily: fonts.uiBold, fontSize: 9.5, letterSpacing: 1, color: theme.c.text, backgroundColor: mixColor(theme.c.primary, 0.14) }}> BOOK </Text> : null}{book ? ' ' : ''}
        {[period, book ? `${count} ${count === 1 ? 'page' : 'pages'}` : `${count} ${count === 1 ? 'piece' : 'pieces'}`, `edited ${edited(b.updatedAt)}`].filter(Boolean).join(' · ')}
      </Text>
    </View>
  </Card>;
}

/**
 * .muse-vision-preview: presets keep their card shapes (4:3, 3:4, square); a custom board's card follows its proportions
 * within 3:4 and 16:9, and anything more extreme is fitted whole inside.
 */
export function CardPreview({ board: raw, radius = 12 }: { board: Pick<VisionBoard, 'size' | 'canvas' | 'background' | 'elements'> & Partial<Pick<VisionBoard, 'format' | 'cover' | 'title'>>; radius?: number }) {
  const { theme } = useTheme();
  const board = displayBoard(raw), c = canvasOf(board), ratio = c.w / c.h;
  const card = board.size === 'landscape' ? 4 / 3 : board.size === 'portrait' ? 3 / 4 : board.size === 'square' ? 1 : Math.min(16 / 9, Math.max(3 / 4, ratio));
  const [w, setW] = useState(0), h = w / card, bw = Math.min(w, h * ratio);
  return <View onLayout={(e) => setW(e.nativeEvent.layout.width)} style={{ aspectRatio: card, borderRadius: radius, overflow: 'hidden', backgroundColor: theme.c.surfaceSubtle, alignItems: 'center', justifyContent: 'center', borderWidth: 0.5, borderColor: theme.c.border }}>
    {w > 0 && <BoardPreview board={board} width={bw} />}
    {!board.elements.length && <View style={{ position: 'absolute', paddingHorizontal: 10, paddingVertical: 4, borderRadius: 999, backgroundColor: 'rgba(255,255,255,0.7)' }}><Text style={{ fontFamily: fonts.uiMedium, fontSize: 12, color: '#4a3d5c' }}>An empty canvas</Text></View>}
  </View>;
}
/** .muse-book-shelf + .muse-book: the cover as a small physical book (spine, page edges, soft shadow) at its own proportions. */
export function BookObject({ board }: { board: VisionBoard }) {
  const { theme } = useTheme();
  const c = canvasOf(board), ratio = c.w / c.h, cover = useMemo(() => displayBoard(board), [board]);
  const [box, setBox] = useState({ w: 0, h: 0 }), bh = box.h * 0.86, bw = Math.min(box.w * 0.86, bh * ratio), ch = bw / ratio;
  return <View onLayout={(e) => setBox({ w: e.nativeEvent.layout.width, h: e.nativeEvent.layout.height })} style={{ aspectRatio: 4 / 3, borderRadius: 12, overflow: 'hidden', alignItems: 'center', justifyContent: 'center' }}>
    <CssGradient css={`radial-gradient(120% 80% at 50% 100%, ${mixColor(theme.c.primary, 0.1)}, transparent 70%), ${theme.c.surfaceSubtle}`} style={{ position: 'absolute', inset: 0 }} />
    {box.w > 0 && <View style={{ width: bw, height: ch, shadowColor: '#140a28', shadowOpacity: 0.45, shadowRadius: 12, shadowOffset: { width: 0, height: 10 } }}>
      {/* Page edges: the paper block peeking out behind the cover. */}
      {[[7, 1, '#d6cdbd'], [6, 0, '#f4efe6'], [4, 1, '#e0d8ca'], [3, 0, '#f4efe6']].map(([dx, dy, col], i) => <View key={i} style={{ position: 'absolute', top: 2 + (dy as number), bottom: 2 - (dy as number), left: 4, right: -(dx as number), borderRadius: 4, backgroundColor: col as string }} />)}
      <View style={{ flex: 1, borderTopLeftRadius: 3, borderBottomLeftRadius: 3, borderTopRightRadius: 7, borderBottomRightRadius: 7, overflow: 'hidden' }}>
        <BoardPreview board={cover} width={bw} />
        <CssGradient css="linear-gradient(90deg, rgba(0,0,0,.28), rgba(255,255,255,.18) 45%, rgba(0,0,0,.12) 70%, transparent)" style={{ position: 'absolute', top: 0, bottom: 0, left: 0, width: '7%' }} />
        <CssGradient css="linear-gradient(115deg, transparent 40%, rgba(255,255,255,.18) 50%, transparent 60%)" style={{ position: 'absolute', inset: 0 }} />
      </View>
    </View>}
  </View>;
}

/** .muse-envision-empty with its pinned collage (Envision.css): six taped tiles and a prismatic star. */
function EmptyLibrary({ onCreate }: { onCreate: () => void }) {
  const { theme } = useTheme();
  const c = theme.c, phone = usePhone();
  const pop = c.pop ?? c.primary, warm = c.warm ?? c.secondary;
  const tile = (key: string, style: object, body?: React.ReactNode, wash?: string, tapeAlt?: boolean) => <View key={key} style={[{ borderRadius: 12, borderWidth: 1, borderColor: c.border, shadowColor: '#000', shadowOpacity: 0.35, shadowRadius: 9, shadowOffset: { width: 0, height: 8 } }, style]}>
    {wash ? <CssGradient css={wash} style={{ position: 'absolute', inset: 0, borderRadius: 12 }} /> : null}
    <View style={{ position: 'absolute', top: -7, left: '31%', width: '38%', maxWidth: 54, height: 14, borderRadius: 2, opacity: 0.85, transform: [{ rotate: tapeAlt ? '5deg' : '-4deg' }], backgroundColor: mixColor(tapeAlt ? c.secondary : pop, 0.5) }} />
    {body}
  </View>;
  const row = 62;
  return <Card pad={0}><View style={{ padding: phone ? 16 : 28, gap: 16, flexDirection: phone ? 'column' : 'row', alignItems: phone ? 'stretch' : 'center' }}>
    <View style={{ flex: phone ? undefined : 1, padding: 12, borderRadius: 22, backgroundColor: c.surfaceSubtle, maxWidth: 420, gap: 10 }}>
      <View style={{ flexDirection: 'row', gap: 10, height: row * 2 + 10 }}>
        {tile('sky', { flex: 1, transform: [{ rotate: '-2deg' }] }, null, `linear-gradient(170deg, ${mixColor(c.secondary, 0.55)}, ${mixColor(c.primary, 0.3)})`)}
        <View style={{ flex: 2, gap: 10 }}>
          <View style={{ flexDirection: 'row', gap: 10, height: row }}>
            {tile('word', { flex: 1, backgroundColor: c.surfaceControl, alignItems: 'center', justifyContent: 'center', transform: [{ rotate: '2deg' }] }, <Text style={{ fontFamily: fonts.editorialItalic, fontSize: 17, color: c.text }}>dream</Text>, undefined, true)}
            {tile('bloom', { flex: 1, backgroundColor: c.surfaceControl }, null, `radial-gradient(circle at 35% 35%, ${mixColor(pop, 0.6)}, transparent 70%)`)}
          </View>
          {tile('photo', { height: row, transform: [{ rotate: '1deg' }] }, null, `linear-gradient(120deg, ${mixColor(c.primary, 0.4)}, ${mixColor(pop, 0.35)})`, true)}
        </View>
      </View>
      <View style={{ flexDirection: 'row', gap: 10, height: row }}>
        {tile('bold', { flex: 1, backgroundColor: c.surfaceControl, alignItems: 'center', justifyContent: 'center', transform: [{ rotate: '-3deg' }] }, <Text style={{ fontFamily: fonts.uiBold, fontSize: 12.5, letterSpacing: 1.5, color: c.text }}>BOLD</Text>)}
        {tile('sun', { flex: 2, backgroundColor: c.surfaceControl, transform: [{ rotate: '-1.5deg' }] }, null, `radial-gradient(circle closest-side at 22% 50%, ${mixColor(warm, 0.7)} 0 62%, transparent 66%), radial-gradient(60% 80% at 80% 50%, ${mixColor(c.secondary, 0.22)}, transparent 70%)`, true)}
      </View>
      <View style={{ position: 'absolute', top: -8, right: -8 }}><MuseStar size={22} /></View>
    </View>
    <View style={{ flex: phone ? undefined : 1.25, gap: 8 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}><Text style={{ fontFamily: fonts.uiBold, fontSize: 11, letterSpacing: 1.5, textTransform: 'uppercase', color: c.muted }}>Visions</Text><MuseStar size={13} /></View>
      <Text style={{ fontFamily: fonts.display, fontSize: phone ? 25 : 32, lineHeight: phone ? 29 : 36, color: c.text }}>A canvas for the life you’re imagining</Text>
      <Text style={{ fontSize: 14.5, lineHeight: 22, color: c.text }}>Collage photos, words and stickers into a Vision Board, or make a Book of beautiful pages for a trip, a season or a story. Nothing in a Vision becomes a task or a goal unless you decide it should.</Text>
      <Text style={{ fontSize: 13.5, lineHeight: 20, color: c.muted }}>Pieces can point at your <Text style={{ color: c.text, textDecorationLine: 'underline' }} onPress={() => go('/envision?view=aspirations')}>Aspirations</Text> or <Text style={{ color: c.text, textDecorationLine: 'underline' }} onPress={() => go('/envision?view=bucket')}>Bucket List</Text>, and <Text style={{ color: c.text, textDecorationLine: 'underline' }} onPress={() => go('/planner?view=intentions')}>Intentions</Text> in Planner can show a board for the period.</Text>
      <View style={{ marginTop: 6, alignSelf: 'flex-start' }}><Btn primary icon="plus" label="Create your first Vision" onPress={onCreate} /></View>
    </View>
  </View></Card>;
}

// ---------- Details ----------
const months = Array.from({ length: 12 }, (_, i) => ({ id: String(i + 1).padStart(2, '0'), label: new Intl.DateTimeFormat('en-US', { month: 'long', timeZone: 'UTC' }).format(new Date(Date.UTC(2026, i, 15))) }));
export const backgroundCss = (b: Background) => b.kind === 'solid' ? b.color : b.kind === 'gradient' ? `linear-gradient(${b.gradient.angle}deg, ${b.gradient.colors.filter(Boolean).join(', ')})` : b.paint.base ?? '#e9e2f2';

/** BoardDetails: create a Vision (Board or Book), or change its name, theme, description and period. */
export function BoardDetails({ initial, today, busy, error, onSave, onClose }: { initial: VisionBoard; today: string; busy: boolean; error: string; onSave: (b: VisionBoard) => void; onClose: () => void }) {
  const { theme } = useTheme();
  const c = theme.c;
  const [b, setB] = useState(initial);
  const isNew = initial.revision === 0;
  const [format, setFormat] = useState<'board' | 'book'>(initial.format === 'book' ? 'book' : 'board'), [preset, setPreset] = useState<CoverPreset>('classic');
  const set = (patch: Partial<VisionBoard>) => setB((x) => ({ ...x, ...patch }));
  const submit = () => {
    const base = { ...b, title: b.title.trim() };
    if (!isNew || format === 'board') return onSave(base);
    onSave({ ...base, format: 'book', pages: [newPage(Boards.newId(), 1, base.background)], cover: { preset, title: base.title, palette: 0 } });
  };
  const anchor = b.periodStart ?? today;
  const year = Number(anchor.slice(0, 4)), thisYear = Number((today || anchor).slice(0, 4));
  const years = Array.from({ length: 13 }, (_, i) => thisYear - 2 + i).concat(year < thisYear - 2 || year > thisYear + 10 ? [year] : []).sort().map((y) => ({ id: String(y), label: String(y) }));
  const setPeriod = (p: BoardPeriod | 'none') => p === 'none' ? set({ period: null, periodStart: null }) : set({ period: p, periodStart: periodStartFor(p, anchor) });
  const setStart = (y: string, m: string) => b.period && set({ periodStart: periodStartFor(b.period, `${y}-${m}-01`) });
  const problem = boardFieldsValid(b), thing = format === 'book' ? 'book' : 'board';
  const legend = (t: string, optional?: boolean) => <Text style={{ fontFamily: fonts.uiSemibold, fontSize: 13, color: c.text }}>{t}{optional ? <Text style={{ fontFamily: fonts.uiMedium, fontSize: 12, color: c.muted }}> · optional</Text> : null}</Text>;
  const small = (t: string) => <Text style={{ fontSize: 12, lineHeight: 16, color: c.muted }}>{t}</Text>;
  const page = canvasOf(b);
  return <Sheet visible title={isNew ? 'A new Vision' : `${thing === 'book' ? 'Book' : 'Board'} details`} onClose={onClose} onDone={() => { if (!problem) submit(); }} doneLabel={isNew ? `Create ${thing}` : 'Save'} doneDisabled={busy || !!problem}>
    <View style={{ gap: 14 }}>
      {isNew && <View style={{ flexDirection: 'row', gap: 8 }}>
        {(['board', 'book'] as const).map((f) => <Pressable key={f} accessibilityRole="radio" accessibilityState={{ checked: format === f }} onPress={() => setFormat(f)}
          style={{ flex: 1, gap: 5, padding: 10, borderRadius: 16, borderWidth: format === f ? 2 : 1, borderColor: format === f ? c.primary : c.border, backgroundColor: c.surfaceControl }}>
          <FormatArt kind={f} />
          <Text style={{ fontFamily: fonts.display, fontSize: 16, color: c.text }}>{f === 'board' ? 'Vision Board' : 'Book'}</Text>
          <Text style={{ fontSize: 12, lineHeight: 16, color: c.muted }}>{f === 'board' ? 'One expansive canvas for ideas, inspiration and everything you imagine.' : 'A collection of beautiful pages for stories, plans, memories and creative exploration.'}</Text>
        </Pressable>)}
      </View>}
      <LabeledInput label="Name" value={b.title} max={LIMITS.title} placeholder={format === 'book' ? 'Paris in the Spring' : 'My 2027 Vision'} autoFocus={!isNew ? false : true} onChange={(v) => set({ title: v })} />
      <LabeledInput label="Theme or chapter" optional value={b.theme} max={LIMITS.theme} placeholder="Becoming Her" onChange={(v) => set({ theme: v })} />
      <LabeledInput label="Description" optional multiline rows={2} value={b.description} max={LIMITS.description} placeholder={`What this ${thing} is about…`} onChange={(v) => set({ description: v })} />
      <View style={{ gap: 7 }}>
        {legend('For a period', true)}
        <Segmented value={b.period ?? 'none'} onChange={(v) => setPeriod(v as BoardPeriod | 'none')} options={[{ value: 'none', label: 'No period' }, ...boardPeriods.map((p) => ({ value: p.id, label: p.label }))]} />
        {b.period && b.periodStart && <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 6 }}>
          {b.period === 'month' && <MenuButton label="Month" trigger={months[Number(b.periodStart.slice(5, 7)) - 1].label} value={b.periodStart.slice(5, 7)} options={months} onSelect={(m) => setStart(b.periodStart!.slice(0, 4), m)} />}
          {b.period === 'quarter' && <MenuButton label="Quarter" trigger={`Q${Math.floor((Number(b.periodStart.slice(5, 7)) - 1) / 3) + 1}`} value={b.periodStart.slice(5, 7)} options={['01', '04', '07', '10'].map((m, i) => ({ id: m, label: `Q${i + 1}` }))} onSelect={(m) => setStart(b.periodStart!.slice(0, 4), m)} />}
          <MenuButton label="Year" trigger={b.periodStart.slice(0, 4)} value={b.periodStart.slice(0, 4)} options={years} onSelect={(y) => setStart(y, b.periodStart!.slice(5, 7))} />
          <Text style={{ fontSize: 12, color: c.muted }}>{periodLabel(b.period, b.periodStart)}</Text>
        </View>}
      </View>
      {isNew && <>
        {format === 'book' && <View style={{ gap: 7 }}>
          {legend('Cover')}
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
            {coverPresets.map((p) => <Pressable key={p} accessibilityRole="button" accessibilityState={{ selected: preset === p }} onPress={() => setPreset(p)}
              style={{ width: '31.5%', gap: 5, padding: 6, borderRadius: 12, borderWidth: preset === p ? 2 : 1, borderColor: preset === p ? c.primary : c.border, backgroundColor: c.surfaceControl }}>
              <MiniCover board={b} preset={p} />
              <Text style={{ fontFamily: fonts.uiSemibold, fontSize: 11.5, textAlign: 'center', color: c.text }}>{coverPresetInfo[p].label}</Text>
            </Pressable>)}
          </View>
          {small(`${coverPresetInfo[preset].blurb}. Change the cover, its colors, words and image any time.`)}
        </View>}
        <View style={{ gap: 7 }}>
          {legend(format === 'book' ? 'Page shape' : 'Shape')}
          <Segmented value={b.size === 'custom' ? 'landscape' : b.size} onChange={(size) => set({ size: size as BoardSize, canvas: undefined })} options={(Object.keys(boardSizes) as Exclude<BoardSize, 'custom'>[]).map((s) => ({ value: s, label: boardSizes[s].label }))} />
          {small(format === 'book' ? 'Every page in a book shares this shape, like a real book. Pages can be larger than your screen; zoom and pan around them.' : 'Portrait suits a phone wallpaper. The shape stays the same on every screen, and you can add space on any side later.')}
        </View>
        <View style={{ gap: 7 }}>
          {legend(format === 'book' ? 'First page background' : 'Background')}
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
            {backgroundPresets.map((p) => { const on = JSON.stringify(b.background) === JSON.stringify(p.background); return <Pressable key={p.id} accessibilityRole="button" accessibilityLabel={p.label} accessibilityState={{ selected: on }} onPress={() => set({ background: p.background })}
              style={{ width: 44, height: 44, borderRadius: 12, padding: on ? 2 : 0, borderWidth: on ? 2 : 0, borderColor: c.primary }}>
              <CssGradient css={backgroundCss(p.background)} style={{ flex: 1, borderRadius: on ? 8 : 12, borderWidth: 1, borderColor: c.border }} />
            </Pressable>; })}
          </View>
          {small('You can change it any time, with any color or gradient.')}
        </View>
      </>}
      {(problem && b.title) || error ? <Text style={{ color: c.urgency, fontSize: 13 }}>{error || problem}</Text> : null}
    </View>
  </Sheet>;
}
function MiniCover({ board, preset }: { board: VisionBoard; preset: CoverPreset }) {
  const page = canvasOf(board), ratio = page.w / page.h, [w, setW] = useState(0);
  const cover = useMemo(() => coverBoard({ preset, title: board.title.trim() || 'Your Title', palette: 0 }, page), [preset, board.title, page.w, page.h]); // eslint-disable-line react-hooks/exhaustive-deps
  return <View onLayout={(e) => setW(e.nativeEvent.layout.width)} style={{ aspectRatio: ratio, borderTopLeftRadius: 2, borderBottomLeftRadius: 2, borderTopRightRadius: 5, borderBottomRightRadius: 5, overflow: 'hidden', shadowColor: '#140a28', shadowOpacity: 0.4, shadowRadius: 5, shadowOffset: { width: 0, height: 5 } }}>
    {w > 0 && <BoardPreview board={{ size: board.size, canvas: board.canvas, ...cover }} width={w} />}
    <CssGradient css="linear-gradient(90deg, rgba(0,0,0,.28), rgba(255,255,255,.16) 50%, transparent)" style={{ position: 'absolute', top: 0, bottom: 0, left: 0, width: '7%' }} />
  </View>;
}
/** .muse-vision-format-art: four pinned scraps for a board, an open book for a Book. */
function FormatArt({ kind }: { kind: 'board' | 'book' }) {
  const { theme } = useTheme();
  const tile = (l: string, t: string, w: string, h: string, r: string, bg: string, radius = 3) => <View style={{ position: 'absolute', left: l as never, top: t as never, width: w as never, height: h as never, borderRadius: radius, backgroundColor: bg, transform: [{ rotate: r }], shadowColor: '#000', shadowOpacity: 0.15, shadowRadius: 3, shadowOffset: { width: 0, height: 2 } }} />;
  return <View style={{ height: 56, borderRadius: 10, overflow: 'hidden' }}>
    <CssGradient css={`linear-gradient(135deg, ${theme.c.washPrimary ?? '#fde2e4'}, ${theme.c.washSecondary ?? '#e2ece9'})`} style={{ position: 'absolute', inset: 0 }} />
    {kind === 'board' ? <>
      {tile('12%', '16%', '26%', '44%', '-6deg', '#fff')}{tile('40%', '30%', '22%', '50%', '4deg', '#ffd6e0')}{tile('66%', '12%', '20%', '34%', '8deg', '#d7f9f1')}{tile('62%', '56%', '26%', '12%', '0deg', '#fff3b0', 999)}
    </> : <>
      <View style={{ position: 'absolute', top: '12%', left: '26%', width: '24%', height: '76%', borderTopLeftRadius: 4, borderBottomLeftRadius: 4, overflow: 'hidden', shadowColor: '#000', shadowOpacity: 0.18, shadowRadius: 4 }}><CssGradient css="linear-gradient(90deg, #f3eadb, #fffaf2)" style={{ flex: 1 }} /></View>
      <View style={{ position: 'absolute', top: '12%', left: '50%', width: '24%', height: '76%', borderTopRightRadius: 4, borderBottomRightRadius: 4, overflow: 'hidden', shadowColor: '#000', shadowOpacity: 0.18, shadowRadius: 4 }}><CssGradient css="linear-gradient(90deg, #fffaf2, #f3eadb)" style={{ flex: 1 }} /></View>
    </>}
  </View>;
}
