import React, { useCallback, useEffect, useState } from 'react';
import { Alert, View } from 'react-native';
import { loadAspirations, saveAspiration, addAspirationUpdate, deleteAspiration } from '@/lib/aspirations/persistence';
import { aspirationProgress } from '@/lib/aspirations/progress';
import type { Aspiration, AspirationUpdate, AspirationStatus } from '@/lib/aspirations/models';
import { loadBucketList, saveBucketEntry } from '@/lib/bucket-list/persistence';
import { statusLabels as bucketStatusLabels, type BucketEntry, type BucketStatus } from '@/lib/bucket-list/models';
import { loadInnerWorld, saveDiscovery, deleteDiscovery, type InnerWorld } from '@/lib/inner-compass/persistence';
import { blankDiscovery, type Discovery } from '@/lib/inner-compass/model';
import { categories, categoryInfo, type Category } from '@/lib/inner-compass/categories';
import { loadStories, saveChapter, saveExperience, deleteChapter, deleteExperience, type Stories } from '@/lib/inner-compass/stories-persistence';
import { blankChapter, blankExperience, chapterStatus, statusLabels as chapterLabels, type Chapter, type Experience } from '@/lib/inner-compass/stories';
import { Screen, Section, Sheet } from '@native/components/Screen';
import { Card, Divider } from '@native/components/Surfaces';
import { Text } from '@native/components/Text';
import { Button, Chip, Field, IconButton, Progress, Row, Segmented } from '@native/components/Controls';
import { DateField } from '@native/components/DateField';
import { Empty, ErrorState, Loading } from '@native/components/Feedback';
import { useToday, monthDay } from '@native/data/hooks';
import { useProfile } from '@native/data/session';
import { supabase } from '@native/lib/supabase';

type Tab = 'aspirations' | 'bucket' | 'compass' | 'chapters';

/**
 * Envision on iPhone: Aspirations (Life Atlas goals), Bucket List, Inner Compass and Chapters & Experiences. Every
 * write goes through the web's revision-checked persistence modules, so two devices never overwrite each other.
 * Vision Boards and the Life Atlas planner stay on Muse Web for now (canvas tools).
 */
export function EnvisionScreen() {
  const [tab, setTab] = useState<Tab>('aspirations');
  return (
    <Screen title="Envision" back toolbar={<Segmented value={tab} onChange={setTab} options={[{ value: 'aspirations', label: 'Aspirations' }, { value: 'bucket', label: 'Bucket' }, { value: 'compass', label: 'Compass' }, { value: 'chapters', label: 'Chapters' }]} />}>
      {tab === 'aspirations' ? <Aspirations /> : tab === 'bucket' ? <Bucket /> : tab === 'compass' ? <Compass /> : <Chapters />}
    </Screen>
  );
}

/** Load-once helper with an error and a reload. */
function useLoad<T>(load: () => Promise<T>) {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState('');
  const reload = useCallback(() => { setError(''); load().then(setData).catch(() => setError('This couldn’t load. Check your connection and try again.')); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(reload, [reload]);
  return { data, setData, error, setError, reload };
}
const fail = (set: (m: string) => void) => (e: unknown) => set(e instanceof Error ? e.message : 'Not saved. Try again.');

const statusOrder: AspirationStatus[] = ['active', 'planned', 'paused', 'completed'];
function Aspirations() {
  const { id: userId } = useProfile();
  const today = useToday();
  const { data, setData, error, setError, reload } = useLoad(() => loadAspirations(supabase(), userId));
  const [open, setOpen] = useState<Aspiration | null>(null);
  if (error) return <ErrorState message={error} onRetry={reload} />;
  if (!data) return <Loading />;
  const save = async (a: Aspiration) => { try { const s = await saveAspiration(supabase(), userId, a, a.revision); setData({ ...data, aspirations: data.aspirations.map((x) => (x.id === s.id ? s : x)) }); setOpen(s); } catch (e) { fail(setError)(e); } };
  const visible = data.aspirations.filter((a) => a.status !== 'archived' && a.status !== 'discontinued');
  return (
    <>
      {statusOrder.map((st) => {
        const list = visible.filter((a) => a.status === st);
        if (!list.length) return null;
        return (
          <Section key={st} title={st[0]!.toUpperCase() + st.slice(1)}>
            {list.map((a) => {
              const p = aspirationProgress(a, { updates: data.updates.filter((u) => u.aspirationId === a.id), today });
              return (
                <Card key={a.id} onPress={() => setOpen(a)} accessibilityLabel={a.title}>
                  <View style={{ gap: 6 }}>
                    <Text variant="heading">{a.icon ? `${a.icon} ` : ''}{a.title}</Text>
                    {a.mantra ? <Text variant="quote" tone="muted" numberOfLines={2}>{a.mantra}</Text> : null}
                    {a.showProgress !== false && p.percent !== null ? <><Progress value={p.percent / 100} /><Text variant="meta" tone="muted">{Math.round(p.percent)}%{p.current !== null && p.target !== null ? ` · ${p.current} of ${p.target} ${p.unit}` : ''}</Text></> : null}
                    {a.milestones.length ? <Text variant="meta" tone="muted">{a.milestones.filter((m) => (m as { done?: boolean }).done).length}/{a.milestones.length} milestones</Text> : null}
                  </View>
                </Card>
              );
            })}
          </Section>
        );
      })}
      {!visible.length ? <Card><Empty icon="envision" title="No aspirations yet" detail="Create them on Muse Web; track them here." /></Card> : null}
      <AspirationSheet a={open} updates={data.updates.filter((u) => u.aspirationId === open?.id)} onClose={() => setOpen(null)} onSave={save}
        onUpdate={async (u) => { try { await addAspirationUpdate(supabase(), userId, u); setData({ ...data, updates: [...data.updates, { ...u, createdAt: new Date().toISOString() }] }); } catch (e) { fail(setError)(e); } }}
        onDelete={async (a) => { try { await deleteAspiration(supabase(), userId, a); setData({ ...data, aspirations: data.aspirations.filter((x) => x.id !== a.id) }); setOpen(null); } catch (e) { fail(setError)(e); } }} />
    </>
  );
}

function AspirationSheet({ a, updates, onClose, onSave, onUpdate, onDelete }: { a: Aspiration | null; updates: AspirationUpdate[]; onClose: () => void; onSave: (a: Aspiration) => void; onUpdate: (u: Omit<AspirationUpdate, 'createdAt'>) => void; onDelete: (a: Aspiration) => void }) {
  const today = useToday();
  const [value, setValue] = useState('');
  const [note, setNote] = useState('');
  if (!a) return null;
  return (
    <Sheet visible title={a.title} onClose={onClose}>
      {a.description ? <Text variant="reading">{a.description}</Text> : null}
      {a.motivation ? <Text variant="quote" tone="muted">{a.motivation}</Text> : null}
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>{statusOrder.map((s) => <Chip key={s} label={s[0]!.toUpperCase() + s.slice(1)} selected={a.status === s} onPress={() => onSave({ ...a, status: s, completedOn: s === 'completed' ? a.completedOn ?? today : a.completedOn })} />)}</View>
      <Section title="Log progress">
        {a.progressKind !== 'milestones' ? <Field label={`Value${a.unit ? ` (${a.unit})` : ''}`} keyboardType="decimal-pad" value={value} onChangeText={setValue} /> : null}
        <Field label="Note" value={note} onChangeText={setNote} maxLength={2000} multiline />
        <Button compact label="Add update" disabled={!value.trim() && !note.trim()} onPress={() => { onUpdate({ id: crypto.randomUUID(), aspirationId: a.id, recordedOn: today, value: value.trim() ? Number(value) : null, note: note.trim() || null, milestoneId: null }); setValue(''); setNote(''); }} />
      </Section>
      {updates.length ? <Section title="Updates">{[...updates].reverse().slice(0, 10).map((u) => <Text key={u.id} variant="meta" tone="muted">{monthDay(u.recordedOn)}{u.value !== null ? ` · ${u.value}${a.unit ? ` ${a.unit}` : ''}` : ''}{u.note ? ` · ${u.note}` : ''}</Text>)}</Section> : null}
      <Button kind="secondary" label="Archive" onPress={() => onSave({ ...a, status: 'archived' })} />
      <Button kind="danger" label="Delete aspiration" onPress={() => Alert.alert('Delete this aspiration?', 'Its updates go too. Archive keeps it.', [{ text: 'Cancel', style: 'cancel' }, { text: 'Delete', style: 'destructive', onPress: () => onDelete(a) }])} />
    </Sheet>
  );
}

function Bucket() {
  const { id: userId } = useProfile();
  const { data, setData, error, setError, reload } = useLoad(() => loadBucketList(supabase(), userId));
  const [filter, setFilter] = useState<BucketStatus | ''>('');
  if (error) return <ErrorState message={error} onRetry={reload} />;
  if (!data) return <Loading />;
  const entries = data.entries.filter((e) => !e.archivedAt && (!filter || e.status === filter));
  const setStatus = async (e: BucketEntry, status: BucketStatus) => { try { const s = await saveBucketEntry(supabase(), userId, { ...e, status }); setData({ ...data, entries: data.entries.map((x) => (x.id === s.id ? s : x)) }); } catch (er) { fail(setError)(er); } };
  return (
    <>
      <Text variant="section">{data.list?.title ?? 'Bucket List'}</Text>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
        <Chip label="All" selected={!filter} onPress={() => setFilter('')} />
        {(Object.keys(bucketStatusLabels) as BucketStatus[]).map((s) => <Chip key={s} label={bucketStatusLabels[s]} selected={filter === s} onPress={() => setFilter(s)} />)}
      </View>
      <Card pad={8}>
        {entries.map((e, i) => (
          <View key={e.id}>{i ? <Divider /> : null}
            <Row title={`${e.number !== null && data.list?.showNumbers ? `${e.number}. ` : ''}${e.icon ? `${e.icon} ` : ''}${e.title}`} detail={[bucketStatusLabels[e.status], e.targetYear, e.completedOn ? monthDay(e.completedOn) : null].filter(Boolean).join(' · ')} strike={e.status === 'completed' && data.list?.completionStyle === 'strike'}
              onPress={() => Alert.alert(e.title, e.notes ?? undefined, [...(['dreaming', 'planned', 'in_progress'] as BucketStatus[]).filter((s) => s !== e.status).map((s) => ({ text: bucketStatusLabels[s], onPress: () => void setStatus(e, s) })), { text: 'Close', style: 'cancel' as const }])} />
          </View>
        ))}
        {!entries.length ? <Empty icon="map-pin" title="Nothing here" /> : null}
      </Card>
      <Text variant="meta" tone="muted" center>Completing a dream (with its story and photos), numbering and adding new ones: Muse Web.</Text>
    </>
  );
}

function Compass() {
  const { id: userId } = useProfile();
  const { data, setData, error, setError, reload } = useLoad<InnerWorld>(() => loadInnerWorld(supabase(), userId));
  const [cat, setCat] = useState<Category>('values');
  const [edit, setEdit] = useState<Discovery | null>(null);
  if (error) return <ErrorState message={error} onRetry={reload} />;
  if (!data) return <Loading />;
  const info = categoryInfo[cat];
  const list = data.discoveries.filter((d) => d.category === cat && !d.archivedAt);
  const save = async (d: Discovery) => { try { const s = await saveDiscovery(supabase(), userId, d); setData({ ...data, discoveries: data.discoveries.some((x) => x.id === s.id) ? data.discoveries.map((x) => (x.id === s.id ? s : x)) : [...data.discoveries, s] }); setEdit(null); } catch (e) { fail(setError)(e); } };
  return (
    <>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>{categories.map((c) => <Chip key={c} label={categoryInfo[c].title} selected={cat === c} onPress={() => setCat(c)} />)}</View>
      <Text variant="quote" tone="muted">{info.line}</Text>
      {list.map((d) => (
        <Card key={d.id} onPress={() => setEdit(d)} accessibilityLabel={d.title}>
          <View style={{ gap: 4 }}><Text variant="title">{d.favorite ? '★ ' : ''}{d.title}</Text>{d.meaning ? <Text variant="reading" numberOfLines={4}>{d.meaning}</Text> : null}</View>
        </Card>
      ))}
      {!list.length ? <Card><Empty icon="sparkle" title={`No ${info.noun}s yet`} /></Card> : null}
      <Button kind="secondary" icon="plus" label={`Add a ${info.noun}`} onPress={() => setEdit(blankDiscovery(cat))} />
      {data.manifesto?.blocks.length ? <Card><Section title={data.manifesto.title}><Text variant="meta" tone="muted">Your manifesto lives on Muse Web as a keepsake page.</Text></Section></Card> : null}
      <Sheet visible={!!edit} title={edit?.revision ? `Edit ${info.noun}` : `New ${info.noun}`} onClose={() => setEdit(null)} onDone={() => edit && edit.title.trim() && void save(edit)} doneDisabled={!edit?.title.trim()}>
        {edit ? <>
          <Field label={info.statement} placeholder={info.statementPlaceholder} value={edit.title} onChangeText={(title) => setEdit({ ...edit, title })} maxLength={120} autoFocus={!edit.revision} />
          <Field label={info.meaning} multiline value={edit.meaning} onChangeText={(meaning) => setEdit({ ...edit, meaning })} maxLength={4000} />
          <Chip label={edit.favorite ? '★ Favorite' : '☆ Favorite'} selected={edit.favorite} onPress={() => setEdit({ ...edit, favorite: !edit.favorite })} />
          {edit.revision ? <Button kind="danger" label="Delete" onPress={() => Alert.alert('Delete this?', 'Its history goes too.', [{ text: 'Cancel', style: 'cancel' }, { text: 'Delete', style: 'destructive', onPress: () => { void deleteDiscovery(supabase(), userId, edit).then(() => { setData({ ...data, discoveries: data.discoveries.filter((x) => x.id !== edit.id) }); setEdit(null); }).catch(fail(setError)); } }])} /> : null}
        </> : null}
      </Sheet>
    </>
  );
}

function Chapters() {
  const { id: userId } = useProfile();
  const today = useToday();
  const { data, setData, error, setError, reload } = useLoad<Stories>(() => loadStories(supabase(), userId));
  const [chapter, setChapter] = useState<Chapter | null>(null);
  const [experience, setExperience] = useState<Experience | null>(null);
  if (error) return <ErrorState message={error} onRetry={reload} />;
  if (!data) return <Loading />;
  const chapters = data.chapters.filter((c) => !c.archivedAt);
  const experiences = data.experiences.filter((e) => !e.archivedAt).sort((a, b) => (b.happenedOn ?? '').localeCompare(a.happenedOn ?? ''));
  const putC = async (c: Chapter) => { try { const s = await saveChapter(supabase(), userId, c); setData({ ...data, chapters: data.chapters.some((x) => x.id === s.id) ? data.chapters.map((x) => (x.id === s.id ? s : x)) : [...data.chapters, s] }); setChapter(null); } catch (e) { fail(setError)(e); } };
  const putE = async (x: Experience) => { try { const s = await saveExperience(supabase(), userId, x); setData({ ...data, experiences: data.experiences.some((y) => y.id === s.id) ? data.experiences.map((y) => (y.id === s.id ? s : y)) : [...data.experiences, s] }); setExperience(null); } catch (e) { fail(setError)(e); } };
  return (
    <>
      <Section title="Chapters" action={<IconButton icon="plus" filled label="New chapter" onPress={() => setChapter(blankChapter())} />}>
        {chapters.map((c) => (
          <Card key={c.id} onPress={() => setChapter(c)} accessibilityLabel={c.title}>
            <View style={{ gap: 3 }}>
              <Text variant="eyebrow" tone="muted">{chapterLabels[chapterStatus(c, today)]}{c.isPrimary ? ' · this chapter' : ''}</Text>
              <Text variant="title">{c.title || 'Untitled chapter'}</Text>
              {c.word ? <Text variant="label" tone="accent">{c.word}</Text> : null}
              {c.meaning ? <Text variant="meta" tone="muted" numberOfLines={3}>{c.meaning}</Text> : null}
            </View>
          </Card>
        ))}
        {!chapters.length ? <Text variant="meta" tone="muted">No chapters yet.</Text> : null}
      </Section>
      <Section title="Experiences" action={<IconButton icon="plus" filled label="New experience" onPress={() => setExperience(blankExperience())} />}>
        <Card pad={8}>
          {experiences.slice(0, 40).map((x, i) => <View key={x.id}>{i ? <Divider /> : null}<Row title={x.title || 'Untitled'} detail={[x.happenedOn ? monthDay(x.happenedOn) : null, x.location || null].filter(Boolean).join(' · ') || undefined} onPress={() => setExperience(x)} /></View>)}
          {!experiences.length ? <Text variant="meta" tone="muted">Moments worth keeping land here.</Text> : null}
        </Card>
      </Section>
      <Sheet visible={!!chapter} title={chapter?.revision ? 'Edit chapter' : 'New chapter'} onClose={() => setChapter(null)} onDone={() => chapter && chapter.title.trim() && void putC(chapter)} doneDisabled={!chapter?.title.trim()}>
        {chapter ? <>
          <Field label="Title" value={chapter.title} onChangeText={(title) => setChapter({ ...chapter, title })} maxLength={120} />
          <Field label="Subtitle" value={chapter.subtitle} onChangeText={(subtitle) => setChapter({ ...chapter, subtitle })} maxLength={160} />
          <Field label="A word for it" value={chapter.word} onChangeText={(word) => setChapter({ ...chapter, word })} maxLength={40} />
          <Field label="What it means" multiline value={chapter.meaning} onChangeText={(meaning) => setChapter({ ...chapter, meaning })} maxLength={4000} />
          <DateField label="Starts" value={chapter.startsOn ?? undefined} optional onChange={(d) => setChapter({ ...chapter, startsOn: d ?? null })} />
          <DateField label="Ends" value={chapter.endsOn ?? undefined} optional onChange={(d) => setChapter({ ...chapter, endsOn: d ?? null })} />
          {chapter.revision ? <Button kind="danger" label="Delete chapter" onPress={() => Alert.alert('Delete this chapter?', 'Its experiences stay.', [{ text: 'Cancel', style: 'cancel' }, { text: 'Delete', style: 'destructive', onPress: () => { void deleteChapter(supabase(), userId, chapter).then(() => { setData({ ...data, chapters: data.chapters.filter((c) => c.id !== chapter.id) }); setChapter(null); }).catch(fail(setError)); } }])} /> : null}
        </> : null}
      </Sheet>
      <Sheet visible={!!experience} title={experience?.revision ? 'Edit experience' : 'New experience'} onClose={() => setExperience(null)} onDone={() => experience && experience.title.trim() && void putE(experience)} doneDisabled={!experience?.title.trim()}>
        {experience ? <>
          <Field label="Title" value={experience.title} onChangeText={(title) => setExperience({ ...experience, title })} maxLength={160} />
          <DateField label="When" value={experience.happenedOn ?? undefined} optional onChange={(d) => setExperience({ ...experience, happenedOn: d ?? null })} />
          <Field label="Where" value={experience.location} onChangeText={(location) => setExperience({ ...experience, location })} maxLength={200} />
          <Field label="With" value={experience.people} onChangeText={(people) => setExperience({ ...experience, people })} maxLength={200} />
          <Field label="The story" multiline value={experience.description} onChangeText={(description) => setExperience({ ...experience, description })} maxLength={8000} />
          {experience.revision ? <Button kind="danger" label="Delete experience" onPress={() => Alert.alert('Delete this experience?', undefined, [{ text: 'Cancel', style: 'cancel' }, { text: 'Delete', style: 'destructive', onPress: () => { void deleteExperience(supabase(), userId, experience).then(() => { setData({ ...data, experiences: data.experiences.filter((y) => y.id !== experience.id) }); setExperience(null); }).catch(fail(setError)); } }])} /> : null}
        </> : null}
      </Sheet>
    </>
  );
}
