import React, { useEffect, useState } from 'react';
import { Alert, View } from 'react-native';
import { intentionPeriods, intentionRange, intentionTitle, shiftIntention, type IntentionPeriod } from '@/lib/intentions/periods';
import { readIntentions, saveIntentions, deleteIntentions, type IntentionPage } from '@/lib/intentions/persistence';
import { kindOf, newSection, sectionKinds, seedSections, templates, MAX_ITEMS as INTENTION_MAX, MAX_SECTIONS, type IntentionSection, type SectionKindKey } from '@/lib/intentions/model';
import { readReview, saveReview, deleteReview, type Review } from '@/lib/reflections/persistence';
import { periods as reviewPeriods, moduleType, moduleTypes, newModule, layoutsFor, seedModules, canAddItem, type ReflectionModule, type ReflectionPeriod, type ModuleType } from '@/lib/reflections/model';
import { Screen, Section, Sheet, DateStepper } from '@native/components/Screen';
import { Card } from '@native/components/Surfaces';
import { Text } from '@native/components/Text';
import { Button, Chip, Field, IconButton, Segmented } from '@native/components/Controls';
import { Empty, ErrorState, Loading } from '@native/components/Feedback';
import { useToday } from '@native/data/hooks';
import { supabase } from '@native/lib/supabase';

type Kind = 'intentions' | 'reflections';
const textItems = (arr: unknown) => (Array.isArray(arr) ? arr : []) as Record<string, unknown>[];

/**
 * Planner's Intentions and Reflections: one page per period, saved as a whole and revision-checked, exactly like
 * the web (lib/intentions/persistence.ts, lib/reflections/persistence.ts). Writing, lists and items edit here;
 * linked references (aspirations, rituals, boards…), photos and Level 10 ratings are shown and kept as they are.
 */
/** `nav` embeds the page as a Planner tab: Planner's title and section nav lead, as on the web (/planner?view=…). */
export function PagesScreen({ kind, nav }: { kind: Kind; nav?: React.ReactNode }) {
  const today = useToday();
  const [period, setPeriod] = useState<IntentionPeriod>(kind === 'intentions' ? 'month' : 'week');
  const [anchor, setAnchor] = useState(today);
  const range = intentionRange(period, anchor);
  const [page, setPage] = useState<IntentionPage | Review | null | undefined>(undefined);
  const [dirty, setDirty] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [adding, setAdding] = useState(false);
  useEffect(() => {
    let alive = true; setPage(undefined); setDirty(false); setError('');
    const read = kind === 'intentions' ? readIntentions(supabase(), period, range.start) : readReview(supabase(), period as ReflectionPeriod, range.start);
    read.then((p) => { if (alive) setPage(p); }).catch(() => { if (alive) { setPage(null); setError('This page could not load. Check your connection.'); } });
    return () => { alive = false; };
  }, [kind, period, range.start]); // eslint-disable-line react-hooks/exhaustive-deps

  const start = () => setPage(kind === 'intentions'
    ? { id: crypto.randomUUID(), period, start: range.start, end: range.end, sections: seedSections(period), revision: 0 }
    : (() => { const layout = layoutsFor(period as ReflectionPeriod)[0]!; return { id: crypto.randomUUID(), period: period as ReflectionPeriod, start: range.start, end: range.end, layout: layout.id, modules: seedModules(layout.id), status: 'draft' as const, title: '', revision: 0 }; })());
  const blocks = page ? ('sections' in page ? page.sections : page.modules) : [];
  const setBlocks = (next: (IntentionSection | ReflectionModule)[]) => { if (!page) return; setPage('sections' in page ? { ...page, sections: next as IntentionSection[] } : { ...page, modules: next as ReflectionModule[] }); setDirty(true); };
  const patchBlock = (id: string, content: unknown, title?: string) => setBlocks(blocks.map((b) => (b.id === id ? { ...b, content, ...(title !== undefined ? { title } : {}) } as typeof b : b)));
  async function save() {
    if (!page || busy) return; setBusy(true); setError('');
    try { setPage('sections' in page ? await saveIntentions(supabase(), page) : await saveReview(supabase(), page)); setDirty(false); }
    catch (e) { setError(e instanceof Error ? e.message : 'Not saved. Your words are still here.'); }
    finally { setBusy(false); }
  }
  const periodOptions = (kind === 'intentions' ? intentionPeriods : reviewPeriods).map((p) => ({ value: p.id as IntentionPeriod, label: p.label }));
  return (
    <Screen title={nav ? 'Planner' : kind === 'intentions' ? 'Intentions' : 'Reflections'} eyebrow={nav ? undefined : intentionTitle(range)} back={!nav}
      actions={page ? <Button compact label={dirty ? 'Save' : 'Saved'} disabled={!dirty} busy={busy} onPress={save} /> : undefined}
      toolbar={<View style={{ gap: 8 }}>
        {nav}
        <Segmented value={period} onChange={(p) => { if (dirty) { Alert.alert('Unsaved changes', 'Save before switching?', [{ text: 'Discard', style: 'destructive', onPress: () => setPeriod(p) }, { text: 'Keep editing', style: 'cancel' }]); return; } setPeriod(p); }} options={periodOptions} />
        <DateStepper sky label={intentionTitle(range)} isToday={range.start <= today && today <= range.end} onPrev={() => setAnchor(shiftIntention(period, anchor, -1))} onNext={() => setAnchor(shiftIntention(period, anchor, 1))} onToday={() => setAnchor(today)} />
      </View>}>
      {error ? <ErrorState message={error} /> : null}
      {page === undefined ? <Loading /> : null}
      {page === null ? (
        <Card><Empty icon={kind === 'intentions' ? 'envision' : 'journal'} title={kind === 'intentions' ? templates[period].name : 'Nothing written yet'}
          detail={kind === 'intentions' ? templates[period].tagline : layoutsFor(period as ReflectionPeriod)[0]?.tagline} action={{ label: kind === 'intentions' ? 'Set intentions' : 'Start a reflection', onPress: start }} /></Card>
      ) : null}
      {page ? (
        <>
          {'modules' in page ? <Field label="Title" value={page.title} onChangeText={(title) => { setPage({ ...page, title }); setDirty(true); }} maxLength={120} placeholder="A name for this chapter" /> : null}
          {blocks.filter((b) => !b.hidden).map((b) => (
            <Card key={b.id}>
              <Section title={`${'sections' in page ? kindOf(b as IntentionSection).emoji : moduleType((b as ReflectionModule).type).emoji} ${b.title}`}
                action={<IconButton icon="close" size={14} label={`Remove ${b.title}`} onPress={() => Alert.alert(`Remove “${b.title}”?`, undefined, [{ text: 'Cancel', style: 'cancel' }, { text: 'Remove', style: 'destructive', onPress: () => setBlocks(blocks.filter((x) => x.id !== b.id)) }])} />}>
                <BlockEditor block={b} onChange={(content) => patchBlock(b.id, content)} />
              </Section>
            </Card>
          ))}
          <Button kind="secondary" icon="plus" label="Add a section" onPress={() => setAdding(true)} disabled={blocks.length >= MAX_SECTIONS} />
          {'modules' in page ? <Button kind="secondary" label={page.status === 'complete' ? 'Mark as draft' : 'Mark complete'} onPress={() => { setPage({ ...page, status: page.status === 'complete' ? 'draft' : 'complete' }); setDirty(true); }} /> : null}
          {page.revision > 0 ? <Button kind="danger" icon="trash" label="Clear this page" onPress={() => Alert.alert('Clear this page?', 'Linked aspirations, rituals, tasks and events are untouched.', [{ text: 'Cancel', style: 'cancel' }, { text: 'Clear', style: 'destructive', onPress: () => { void (kind === 'intentions' ? deleteIntentions(supabase(), page.id) : deleteReview(supabase(), page.id)).then(() => { setPage(null); setDirty(false); }).catch(() => setError('Not cleared. Try again.')); } }])} /> : null}
        </>
      ) : null}
      <Sheet visible={adding} title="Add a section" onClose={() => setAdding(false)}>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
          {kind === 'intentions'
            ? sectionKinds.filter((k) => ['theme', 'writing', 'list', 'priorities', 'forward'].includes(k.type)).map((k) => <Chip key={k.key} label={`${k.emoji} ${k.title}`} onPress={() => { setBlocks([...blocks, newSection(k.key as SectionKindKey, crypto.randomUUID())]); setAdding(false); }} />)
            : moduleTypes.filter((m) => m.id !== 'photos' && m.id !== 'level10').map((m) => <Chip key={m.id} label={`${m.emoji} ${m.label}`} onPress={() => { setBlocks([...blocks, newModule(m.id as ModuleType, crypto.randomUUID())]); setAdding(false); }} />)}
        </View>
        <Text variant="meta" tone="muted">Linked sections (aspirations, rituals, boards), photos and Level 10 are added on Muse Web.</Text>
      </Sheet>
    </Screen>
  );
}

/** Which field of an item is its main line, per section/module type. */
const primaryKey: Record<string, string> = { list: 'text', priorities: 'text', forward: 'text', highlights: 'text', guided: 'text', memories: 'title', music: 'title', books: 'title', watching: 'title', favorites: 'name' };
const secondaryKey: Record<string, string> = { memories: 'text', music: 'artist', books: 'author', favorites: 'description' };
const itemLimit = (type: string) => (INTENTION_MAX as Record<string, number>)[type] ?? 12;

function BlockEditor({ block, onChange }: { block: IntentionSection | ReflectionModule; onChange: (content: unknown) => void }) {
  const c = block.content as Record<string, unknown>;
  const type = block.type as string;
  if (type === 'theme') return <View style={{ gap: 8 }}><Field placeholder="One word" value={String(c.word ?? '')} onChangeText={(word) => onChange({ ...c, word })} maxLength={40} style={{ fontSize: 20 }} /><Field multiline placeholder="What it means to you" value={String(c.text ?? '')} onChangeText={(text) => onChange({ ...c, text })} /></View>;
  if (type === 'writing') return <View style={{ gap: 6 }}>{c.question ? <Text variant="quote" tone="muted">{String(c.question)}</Text> : null}<Field multiline value={String(c.text ?? '')} onChangeText={(text) => onChange({ ...c, text })} placeholder="Write freely…" style={{ minHeight: 110 }} /></View>;
  const listKey = type === 'guided' ? 'entries' : 'items';
  const items = textItems(c[listKey]);
  const pk = primaryKey[type];
  if (!pk) return <View style={{ gap: 4 }}>{items.length ? items.map((it, i) => <Text key={String(it.id ?? i)} variant="body">• {String((it.ref as { label?: string } | undefined)?.label ?? it.caption ?? it.name ?? '…')}</Text>) : <Text variant="meta" tone="muted">Nothing here yet.</Text>}<Text variant="meta" tone="muted">Edit this section on Muse Web.</Text></View>;
  const sk = secondaryKey[type];
  const limit = 'size' in block ? (canAddItem(block.type as ModuleType, items.length) ? Infinity : items.length) : itemLimit(type);
  const set = (next: Record<string, unknown>[]) => onChange({ ...c, [listKey]: next });
  const blank = (): Record<string, unknown> => {
    const id = crypto.randomUUID();
    switch (type) {
      case 'highlights': return { id, text: '', kind: 'moment' };
      case 'memories': return { id, title: '', text: '', caption: '', photos: [] };
      case 'music': return { id, title: '', artist: '', note: '' };
      case 'books': return { id, title: '', author: '', note: '' };
      case 'watching': return { id, title: '', kind: 'movie', note: '' };
      case 'favorites': return { id, name: '', category: '', description: '' };
      default: return { id, text: '' };
    }
  };
  return (
    <View style={{ gap: 6 }}>
      {type === 'guided' && c.question ? <Text variant="quote" tone="muted">{String(c.question)}</Text> : null}
      {items.map((it, i) => (
        <View key={String(it.id)} style={{ flexDirection: 'row', gap: 6, alignItems: 'flex-start' }}>
          <View style={{ flex: 1, gap: 4 }}>
            <Field value={String(it[pk] ?? '')} onChangeText={(v) => set(items.map((x, j) => (j === i ? { ...x, [pk]: v } : x)))} maxLength={300} placeholder={type === 'priorities' ? `Priority ${i + 1}` : '…'} />
            {sk ? <Field value={String(it[sk] ?? '')} onChangeText={(v) => set(items.map((x, j) => (j === i ? { ...x, [sk]: v } : x)))} maxLength={600} placeholder={sk === 'artist' ? 'Artist' : sk === 'author' ? 'Author' : 'Details'} style={{ minHeight: 36, fontSize: 14 }} /> : null}
          </View>
          <IconButton icon="close" size={13} label="Remove item" onPress={() => set(items.filter((_, j) => j !== i))} />
        </View>
      ))}
      {items.length < limit ? <Button compact kind="ghost" icon="plus" label="Add" onPress={() => set([...items, blank()])} /> : null}
    </View>
  );
}
export const IntentionsScreen = () => <PagesScreen kind="intentions" />;
export const ReflectionsScreen = () => <PagesScreen kind="reflections" />;
