import React, { useMemo, useState } from 'react';
import { ItalicPlaceholderInput } from '@native/components/ItalicPlaceholderInput';
import { View } from 'react-native';
import { useRouter } from 'expo-router';
import { categoryInfo } from '@/lib/inner-compass/categories';
import { relatedIds, wordsChanged, LIMITS, type Discovery } from '@/lib/inner-compass/model';
import { Sheet } from '@native/components/Screen';
import { Text } from '@native/components/Text';
import { Icon } from '@native/components/Icon';
import { DateField } from '@native/components/DateField';
import { MuseButton, mixColor } from '@native/components/MusePrimitives';
import { MenuButton } from '@native/features/books/Library';
import { useTheme } from '@native/theme/ThemeProvider';
import { fonts } from '@native/theme/tokens';
import { C, useCompass } from './store';
import { AreaPicker, CategoryMark, DiscoveryFields, EvolvedRing, Heart, Kicker, KickerText, plural, shortDate, stanceLabel, useCompassInk, useFavInk } from './parts';
import { ReflectionComposer, ReflectionList, TextLink } from './Reflections';

type Mode = 'view' | 'edit' | 'evolve' | 'delete';
const Section = ({ title, children }: { title: string; children: React.ReactNode }) => {
  const { theme } = useTheme();
  return <View style={{ gap: 8 }}><Text style={{ fontFamily: fonts.editorial, fontSize: 16.5, color: theme.c.text }}>{title}</Text>{children}</View>;
};
const Quiet = ({ children }: { children: React.ReactNode }) => { const { theme } = useTheme(); return <Text style={{ fontSize: 13.5, lineHeight: 20, color: theme.c.muted }}>{children}</Text>; };

/**
 * DiscoveryDetail.tsx: one discovery read like a page. Editing is ordinary and leaves no trace; "Record evolution" is
 * the separate, explicit way to keep the earlier words.
 */
export function DiscoveryDetail({ d, today, onClose, onOpen, initialMode = 'view' }: { d: Discovery; today: string; onClose: () => void; onOpen: (id: string) => void; initialMode?: 'view' | 'evolve' }) {
  const s = useCompass();
  const { theme } = useTheme();
  const router = useRouter();
  const inkOf = useCompassInk(), favInk = useFavInk();
  const { ink, inkB } = inkOf(d.category), line = mixColor(theme.c.text, 0.13);
  const [mode, setMode] = useState<Mode>(initialMode), [reflecting, setReflecting] = useState(false);
  const info = categoryInfo[d.category], stance = stanceLabel(d);
  const history = useMemo(() => s.versions.filter((v) => v.discoveryId === d.id).sort((a, b) => b.evolvedOn.localeCompare(a.evolvedOn) || b.createdAt.localeCompare(a.createdAt)), [s.versions, d.id]);
  const related = relatedIds(s.links, d.id).map((id) => s.discoveries.find((x) => x.id === id)).filter((x): x is Discovery => !!x);
  const areaIds = C.areasOf(d.id), areas = s.areas.filter((a) => areaIds.includes(a.id));
  const reflections = s.reflections.filter((r) => r.discoveryId === d.id);
  const connectable = s.discoveries.filter((x) => x.id !== d.id && !x.archivedAt && !related.some((r) => r.id === x.id));
  const filled = info.fields.filter((f) => d.details[f.key]);
  const quote = d.details.kind === 'quote';
  return (
    <Sheet visible title={info.title} onClose={onClose}>
      {mode === 'edit' ? <EditForm d={d} onDone={() => setMode('view')} onEvolve={() => setMode('evolve')} /> : null}
      {mode === 'evolve' ? <EvolveForm d={d} today={today} onDone={() => setMode('view')} /> : null}
      {mode === 'view' || mode === 'delete' ? <>
        <View style={{ gap: 10, paddingBottom: 14, borderBottomWidth: 1, borderBottomColor: line }}>
          <Kicker><CategoryMark category={d.category} size="xs" /><KickerText>{info.title}{stance ? ` · ${stance}` : ''}</KickerText></Kicker>
          <Text style={{ fontFamily: quote ? fonts.editorialItalic : fonts.editorial, fontSize: 27, lineHeight: 32, letterSpacing: -0.2, color: theme.c.text }}>{quote ? `“${d.title}”` : d.title}</Text>
          {d.details.attribution ? <Text style={{ color: theme.c.muted }}>— {d.details.attribution}</Text> : null}
          {d.meaning.trim() ? <Text style={{ fontSize: 16, lineHeight: 25, color: theme.c.text }}>{d.meaning}</Text> : null}
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', columnGap: 14, rowGap: 4 }}>
            <Text style={{ fontSize: 12.5, color: theme.c.muted }}>Added {shortDate(d.createdAt)}</Text>
            {d.significanceDate ? <Text style={{ fontSize: 12.5, color: theme.c.muted }}>Significant {shortDate(d.significanceDate)}</Text> : null}
            {d.evolvedAt ? <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}><EvolvedRing color={mixColor(ink, 0.7, theme.c.text)} /><Text style={{ fontFamily: fonts.uiSemibold, fontSize: 11.5, color: mixColor(ink, 0.7, theme.c.text) }}>{plural(history.length, 'evolution')}</Text></View> : null}
            {d.details.theme ? <Text style={{ fontSize: 12.5, color: theme.c.muted }}>Theme · {d.details.theme}</Text> : null}
            {d.archivedAt ? <Text style={{ fontSize: 12.5, color: theme.c.muted }}>Archived {shortDate(d.archivedAt)}</Text> : null}
          </View>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
            <MuseButton height={38} onPress={() => setMode('edit')} accessibilityLabel="Edit"><Icon name="edit" size={15} color={theme.c.text} /><Text style={{ fontFamily: fonts.uiMedium, fontSize: 13 }}>Edit</Text></MuseButton>
            <MuseButton height={38} onPress={() => setMode('evolve')} accessibilityLabel="Record evolution"><EvolvedRing color={theme.c.text} /><Text style={{ fontFamily: fonts.uiMedium, fontSize: 13 }}>Record evolution</Text></MuseButton>
            <MuseButton height={38} onPress={() => setReflecting(true)} accessibilityLabel="Reflect on this"><Icon name="notes" size={15} color={theme.c.text} /><Text style={{ fontFamily: fonts.uiMedium, fontSize: 13 }}>Reflect on this</Text></MuseButton>
            <MuseButton height={38} selected={d.favorite} onPress={() => void C.save({ ...d, favorite: !d.favorite })} accessibilityLabel={d.favorite ? 'Significant' : 'Mark significant'}><Heart filled={d.favorite} color={d.favorite ? favInk : theme.c.text} /><Text style={{ fontFamily: fonts.uiMedium, fontSize: 13, color: d.favorite ? favInk : theme.c.text }}>{d.favorite ? 'Significant' : 'Mark significant'}</Text></MuseButton>
          </View>
        </View>

        {filled.map((f, i) => <Panel key={f.key} title={f.label} ink={i % 2 ? inkB : ink}>{d.details[f.key]}</Panel>)}
        {d.reflection.trim() ? <Panel title="Reflection" ink={ink} longform>{d.reflection}</Panel> : null}
        {d.tags.length ? <View style={{ flexDirection: 'row', flexWrap: 'wrap', columnGap: 10, rowGap: 6 }}>{d.tags.map((t) => <Text key={t} style={{ fontFamily: fonts.uiMedium, fontSize: 12.5, color: theme.c.muted }}>#{t}</Text>)}</View> : null}
        {d.source ? <Quiet>{d.source.kind === 'exploration' ? <>From the exploration <Text style={{ fontFamily: fonts.uiSemibold, color: theme.c.text }}>{d.source.label}</Text>.</> : d.source.kind === 'garden' ? `Chosen in the ${d.source.label}.` : d.source.kind === 'journal' && d.source.id ? <>From your journal: <Text accessibilityRole="link" style={{ color: theme.c.link }} onPress={() => {onClose();router.push({pathname:'/journal',params:{entry:d.source!.id!}});}}>{d.source.label || 'a journal entry'}</Text>.</> : `From ${d.source.label}.`}</Quiet> : null}

        <Section title="Connected discoveries">
          {related.length ? <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>{related.map((r) => (
            <View key={r.id} style={{ flexDirection: 'row', alignItems: 'center', gap: 2, paddingRight: 2, borderRadius: 999, borderWidth: 1, borderColor: mixColor(inkOf(r.category).ink, 0.4, theme.c.border), backgroundColor: theme.c.surfaceSubtle }}>
              <MuseButton height={32} style={{ borderWidth: 0, backgroundColor: 'transparent' }} onPress={() => onOpen(r.id)} accessibilityLabel={r.title}><CategoryMark category={r.category} size="xs" /><Text numberOfLines={1} style={{ fontFamily: fonts.uiMedium, fontSize: 13, maxWidth: 220 }}>{r.title}</Text></MuseButton>
              <TextLink label="×" size={17} onPress={() => void C.disconnect(d.id, r.id)} />
            </View>
          ))}</View> : <Quiet>Connect this to a value, a belief or an experience that belongs with it. Only you make connections.</Quiet>}
          {connectable.length ? <MenuButton label="Connect a discovery" icon="link" trigger="＋ Connect" value={'' as string} style={{ alignSelf: 'flex-start' }} options={connectable.map((x) => ({ id: x.id, label: `${categoryInfo[x.category].title.replace('My ', '')} · ${x.title}` }))} onSelect={(id) => void C.connect(d.id, id)} /> : null}
        </Section>

        <Section title="Life Atlas areas">
          <AreaPicker legend={false} areas={s.areas} value={areaIds} onChange={(ids) => void C.setDiscoveryAreas(d.id, ids)} />
          {areas.length === 0 && s.areas.length > 0 ? <Quiet>An association is only a link, never a rating.</Quiet> : null}
        </Section>

        <Section title="Reflections">
          {reflecting ? <ReflectionComposer today={today} about={{ discoveryId: d.id, discoveryTitle: d.title }} onDone={() => setReflecting(false)} /> : null}
          <ReflectionList today={today} items={reflections} ink={inkB} />
          {!reflecting && !reflections.length ? <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}><Quiet>Nothing written yet.</Quiet><TextLink label="Reflect on this" onPress={() => setReflecting(true)} /></View> : null}
        </Section>

        {history.length ? <Section title="How this has evolved">
          <View style={{ paddingLeft: 22 }}>
            <View style={{ position: 'absolute', left: 5, top: 8, bottom: 8, width: 1.5, backgroundColor: mixColor(ink, 0.6) }} />
            <HistoryStop ink={ink} now><Text style={styles(theme).date}>Now</Text><Text style={styles(theme).words}>{d.title}</Text></HistoryStop>
            {history.map((v) => <HistoryStop key={v.id} ink={ink}>
              <Text style={styles(theme).date}>{shortDate(v.evolvedOn)}</Text>
              <Text style={styles(theme).label}>Before</Text>
              <Text style={[styles(theme).words, { color: mixColor(theme.c.text, 0.74) }]}>{v.title}</Text>
              {v.meaning.trim() ? <Text style={{ fontSize: 14, lineHeight: 21, color: theme.c.muted }}>{v.meaning}</Text> : null}
              {v.reason ? <Text style={{ fontSize: 13.5, lineHeight: 20, color: theme.c.text }}><Text style={styles(theme).label}>What changed  </Text>{v.reason}</Text> : null}
              {v.reflection ? <Text style={{ fontSize: 13.5, lineHeight: 20, color: theme.c.text }}><Text style={styles(theme).label}>Reflection  </Text>{v.reflection}</Text> : null}
              <VersionRemove onRemove={() => void C.removeVersion(v.id)} />
            </HistoryStop>)}
            <HistoryStop ink={ink} origin><Text style={styles(theme).date}>{shortDate(d.createdAt)}</Text><Text style={styles(theme).label}>First written down</Text></HistoryStop>
          </View>
        </Section> : null}

        <View style={{ paddingTop: 12, borderTopWidth: 1, borderTopColor: line }}>
          {mode === 'delete' ? (
            <View accessibilityRole="alert" style={{ gap: 10, padding: 12, borderRadius: 14, borderWidth: 1, borderColor: mixColor(theme.c.urgency, 0.35, theme.c.border), backgroundColor: theme.c.surfaceSubtle }}>
              <Text style={{ fontSize: 14.5, lineHeight: 21, color: theme.c.text }}><Text style={{ fontFamily: fonts.uiBold }}>Delete “{d.title}”?</Text> Its evolution history and connections go with it. Reflections keep their words. Archiving keeps everything instead.</Text>
              <View style={{ flexDirection: 'row', justifyContent: 'flex-end', gap: 8 }}><MuseButton label="Keep it" height={38} onPress={() => setMode('view')} /><MuseButton label="Delete forever" height={38} textStyle={{ color: theme.c.urgency }} onPress={async () => { if (await C.remove(d)) onClose(); }} /></View>
            </View>
          ) : (
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', flexWrap: 'wrap', gap: 10 }}>
              <TextLink icon="archive" size={13.5} label={d.archivedAt ? 'Restore to my collection' : 'Archive (keeps its history)'} onPress={() => void C.save({ ...d, archivedAt: d.archivedAt ? null : new Date().toISOString() })} />
              <TextLink icon="trash" size={13.5} danger label="Delete…" onPress={() => setMode('delete')} />
            </View>
          )}
        </View>
      </> : null}
      {s.error ? <Text accessibilityRole="alert" style={{ color: theme.c.urgency }}>{s.error}</Text> : null}
    </Sheet>
  );
}
const styles = (theme: ReturnType<typeof useTheme>['theme']) => ({
  date: { fontFamily: fonts.uiSemibold, fontSize: 12, letterSpacing: 0.5, color: theme.c.muted },
  label: { fontFamily: fonts.uiBold, fontSize: 10, letterSpacing: 1.2, textTransform: 'uppercase' as const, color: theme.c.muted },
  words: { fontFamily: fonts.editorial, fontSize: 16.5, lineHeight: 23, color: theme.c.text },
});
function HistoryStop({ ink, now, origin, children }: { ink: string; now?: boolean; origin?: boolean; children: React.ReactNode }) {
  const { theme } = useTheme();
  return <View style={{ gap: 3, marginBottom: 14 }}>
    <View style={{ position: 'absolute', left: -22, top: 4, width: 11, height: 11, borderRadius: 6, borderWidth: 1.5, borderStyle: origin ? 'dashed' : 'solid', borderColor: ink, backgroundColor: now ? ink : theme.c.surfaceRaised, shadowColor: ink, shadowOpacity: now ? 0.4 : 0, shadowRadius: 4 }} />
    {children}
  </View>;
}
function Panel({ title, ink, longform, children }: { title: string; ink: string; longform?: boolean; children: React.ReactNode }) {
  const { theme } = useTheme();
  return <View style={{ paddingVertical: 12, paddingHorizontal: 14, borderLeftWidth: 3, borderLeftColor: ink, borderTopRightRadius: 12, borderBottomRightRadius: 12, backgroundColor: theme.c.surfaceSubtle, gap: 4 }}>
    <Text style={{ fontFamily: fonts.uiBold, fontSize: 10.5, letterSpacing: 1.3, textTransform: 'uppercase', color: theme.c.muted }}>{title}</Text>
    <Text style={longform ? { fontFamily: fonts.editorial, fontSize: 16, lineHeight: 27, color: theme.c.text } : { fontSize: 15, lineHeight: 23, color: theme.c.text }}>{children}</Text>
  </View>;
}
function VersionRemove({ onRemove }: { onRemove: () => void }) {
  const { theme } = useTheme();
  const [asking, setAsking] = useState(false);
  return asking
    ? <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}><Text style={{ fontSize: 12.5, color: theme.c.muted }}>Remove this earlier version from the history?</Text><TextLink label="Keep" size={12.5} onPress={() => setAsking(false)} /><TextLink label="Remove" size={12.5} danger onPress={onRemove} /></View>
    : <View style={{ alignSelf: 'flex-start' }}><TextLink label="Remove from history…" size={12.5} onPress={() => setAsking(true)} /></View>;
}

/** An ordinary edit: spelling, clarity, details. Nothing is versioned, and the hint offers evolution instead. */
function EditForm({ d, onDone, onEvolve }: { d: Discovery; onDone: () => void; onEvolve: () => void }) {
  const s = useCompass();
  const { theme } = useTheme();
  const ink = useCompassInk()(d.category).ink;
  const [draft, setDraft] = useState(d), [areaIds, setAreaIds] = useState(C.areasOf(d.id));
  const changed = wordsChanged(d, draft);
  async function save() {
    if (!draft.title.trim()) return;
    const saved = await C.save({ ...draft, title: draft.title.trim() });
    if (!saved) return;
    const before = C.areasOf(d.id);
    if (before.length !== areaIds.length || before.some((x) => !areaIds.includes(x))) await C.setDiscoveryAreas(d.id, areaIds);
    onDone();
  }
  return (
    <View style={{ gap: 14 }}>
      <Kicker>Edit</Kicker>
      <DiscoveryFields draft={draft} set={(p) => setDraft((x) => ({ ...x, ...p }))} areas={s.areas} areaIds={areaIds} setAreaIds={setAreaIds} expanded />
      {changed ? <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 6, padding: 10, borderRadius: 12, backgroundColor: mixColor(ink, 0.1, theme.c.surfaceSubtle) }}>
        <EvolvedRing color={ink} /><Text style={{ fontSize: 13.5, color: theme.c.text }}>Has your understanding changed, rather than the wording?</Text><TextLink label="Record an evolution" onPress={onEvolve} /><Text style={{ fontSize: 13.5, color: theme.c.text }}>keeps the earlier words too.</Text>
      </View> : null}
      <View style={{ flexDirection: 'row', justifyContent: 'flex-end', gap: 8 }}><MuseButton label="Cancel" height={38} onPress={onDone} /><MuseButton label="Save" primary height={38} disabled={!draft.title.trim() || s.saving} onPress={() => void save()} /></View>
    </View>
  );
}

/** Meaningful evolution: the earlier words are kept by the database, with the date and (optionally) why. */
function EvolveForm({ d, today, onDone }: { d: Discovery; today: string; onDone: () => void }) {
  const s = useCompass();
  const { theme } = useTheme();
  const info = categoryInfo[d.category];
  const [title, setTitle] = useState(d.title), [meaning, setMeaning] = useState(d.meaning), [reason, setReason] = useState(''), [reflection, setReflection] = useState(''), [on, setOn] = useState(today);
  const same = title.trim() === d.title.trim() && meaning.trim() === d.meaning.trim();
  const input = { fontFamily: fonts.ui, borderRadius: 12, borderWidth: 1, borderColor: theme.c.border, backgroundColor: theme.c.surfaceControl, color: theme.c.text, paddingHorizontal: 12, paddingVertical: 9, fontSize: 16, lineHeight: 23, textAlignVertical: 'top' as const };
  const L = ({ children }: { children: React.ReactNode }) => <Text style={{ fontSize: 14, color: theme.c.text }}>{children}</Text>;
  return (
    <View style={{ gap: 14 }}>
      <Kicker><EvolvedRing color={theme.c.muted} /><KickerText>Record an evolution</KickerText></Kicker>
      <Quiet>Your earlier words stay in this discovery’s history. Neither version is a mistake; both were true when you wrote them.</Quiet>
      <View style={{ padding: 12, borderRadius: 14, borderWidth: 1, borderStyle: 'dashed', borderColor: theme.c.border, backgroundColor: theme.c.surfaceSubtle, gap: 4 }}>
        <Text style={styles(theme).label}>Until now</Text>
        <Text style={[styles(theme).words, { color: mixColor(theme.c.text, 0.74) }]}>{d.title}</Text>
        {d.meaning.trim() ? <Text style={{ fontSize: 14, lineHeight: 21, color: theme.c.muted }}>{d.meaning}</Text> : null}
      </View>
      <View style={{ gap: 5 }}><Text style={{ fontFamily: fonts.uiBold, fontSize: 11, letterSpacing: 1.1, textTransform: 'uppercase', color: theme.c.muted }}>{info.statement}, now</Text><ItalicPlaceholderInput accessibilityLabel={`${info.statement}, now`} autoFocus multiline maxLength={LIMITS.title} value={title} onChangeText={setTitle} style={[input, { minHeight: 58 }]} /></View>
      <View style={{ gap: 5 }}><L>{info.meaning}, now<Text style={{ fontSize: 12, color: theme.c.muted }}> · optional</Text></L><ItalicPlaceholderInput accessibilityLabel={`${info.meaning}, now`} multiline maxLength={LIMITS.meaning} value={meaning} onChangeText={setMeaning} style={[input, { minHeight: 80 }]} /></View>
      <View style={{ gap: 5 }}><L>What changed?<Text style={{ fontSize: 12, color: theme.c.muted }}> · optional</Text></L><ItalicPlaceholderInput accessibilityLabel="What changed?" multiline maxLength={2000} value={reason} placeholder="A conversation, a hard year, a book, time…" placeholderTextColor={mixColor(theme.c.muted, 0.65)} onChangeText={setReason} style={[input, { minHeight: 58 }]} /></View>
      <View style={{ gap: 5 }}><L>A reflection on the change<Text style={{ fontSize: 12, color: theme.c.muted }}> · optional</Text></L><ItalicPlaceholderInput accessibilityLabel="A reflection on the change" multiline maxLength={8000} value={reflection} onChangeText={setReflection} style={[input, { minHeight: 80 }]} /></View>
      <DateField label="When" value={on} onChange={(v) => setOn(v && v <= today ? v : today)} />
      <View style={{ flexDirection: 'row', justifyContent: 'flex-end', gap: 8 }}><MuseButton label="Cancel" height={38} onPress={onDone} /><MuseButton label="Record evolution" primary height={38} disabled={!title.trim() || same || s.saving} onPress={async () => { if (!title.trim() || same) return; if (await C.evolve(d, { title, meaning, details: d.details, reason, reflection, evolvedOn: on })) onDone(); }} /></View>
      {same ? <Quiet>Change the words to record how they’ve evolved.</Quiet> : null}
    </View>
  );
}
