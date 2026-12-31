import React, { useEffect, useMemo, useState } from 'react';
import { Pressable, View } from 'react-native';
import { fetch } from 'expo/fetch';
import type { IntentionRange } from '@/lib/intentions/periods';
import type { AiStatus } from '@/lib/journal/ai-client';
import { approxTokens } from '@/lib/journal/context';
import { costUsd } from '@/lib/journal/pricing';
import type { Source } from '@/lib/life-atlas/insights';
import type { StorySources } from '@/lib/life-atlas/story';
import { fingerprint, liveThemes, MAX_INPUT, MAX_OUTPUT, MIN_ENTRIES, themeEntries, themePeriod, THEME_RULES, type ThemeEntry, type ThemePeriod } from '@/lib/life-atlas/themes';
import { forgetThemes, readThemeState, saveThemeSettings, type SavedThemes, type ThemeSettings } from '@/lib/life-atlas/themes-persistence';
import { Text } from '@native/components/Text';
import { Icon } from '@native/components/Icon';
import { Check, tap } from '@native/components/Controls';
import { MuseButton } from '@native/components/MusePrimitives';
import { PREVIEW } from '@native/data/previewMode';
import { go } from '@native/features/envision/compass/stories/parts';
import { aiStatus } from '@native/features/journal/ai';
import { useGrowthInks } from '@native/features/planner/pages/growth';
import { supabase, webAuthHeaders, webOrigin } from '@native/lib/supabase';
import { fonts } from '@native/theme/tokens';

const said = (e: unknown) => (e instanceof Error ? e.message : (e as { message?: string })?.message ?? 'That didn’t work. Try again.');
/** The one request that uses AI (web themes-persistence findThemes), signed as the app signs Journal's. */
async function findThemes(period: ThemePeriod, start: string): Promise<SavedThemes> {
  const headers = await webAuthHeaders(true); if (!headers) throw Error('Sign in first.');
  let r: Awaited<ReturnType<typeof fetch>>;
  try { r = await fetch(`${webOrigin}/api/life-atlas/themes`, { method: 'POST', headers, credentials: 'omit', body: JSON.stringify({ period, start }) }); } catch { throw Error('Muse couldn’t be reached. Try again.'); }
  const json = await r.json().catch(() => ({})); if (!r.ok) throw Error(json.error ?? 'That didn’t work. Try again.');
  return json as SavedThemes;
}
/** Sample mode stays on the phone: a made-up result over the sample entries, and nothing is sent or saved. */
const sampleAi: AiStatus = { enabled: true, entitled: true, configured: true, provider: null, model: 'gpt-6.1-terra', allowance: null };
const sampleThemes = (list: ThemeEntry[]): SavedThemes => ({ fingerprint: fingerprint(list), createdAt: new Date().toISOString(), data: { themes: [{ title: 'Sample · Slower evenings', note: 'Rest and quiet nights, in different words.', entries: list.slice(0, 3).map((e) => e.id) }], echoes: [{ text: 'Sample · You meant to make space, and later wrote about it.', entries: list.slice(0, 2).map((e) => e.id) }] } });

/**
 * Themes across your words (web: overview/Themes.tsx, its phone values): the one part of the page that uses AI. Nothing is
 * sent until the person agrees and taps, for one period at a time. Hidden for accounts without AI.
 */
export function Themes({ range, src, name }: { range: IntentionRange; src: StorySources; name: string }) {
  const { period, start, end } = range, { c, line } = useGrowthInks();
  const [ai, setAi] = useState<AiStatus | null>(PREVIEW ? sampleAi : null), [settings, setSettings] = useState<ThemeSettings | null>(PREVIEW ? { agreed: false, leftOut: [] } : null), [saved, setSaved] = useState<SavedThemes | null>(null), [busy, setBusy] = useState(false), [error, setError] = useState(''), [picking, setPicking] = useState(false);
  useEffect(() => { if (PREVIEW || !themePeriod(period)) return; let live = true;
    Promise.all([aiStatus(), readThemeState(supabase(), period, start)]).then(([a, s]) => { if (live) { setAi(a); setSettings(s.settings); setSaved(s.saved); } }, () => undefined);
    return () => { live = false; }; }, [period, start]);
  const all = useMemo(() => themeEntries(src, { period, start, end }), [src, period, start, end]), leftOut = settings?.leftOut, sent = useMemo(() => all.filter((e) => !leftOut?.includes(e.id)), [all, leftOut]);
  const shown = useMemo(() => saved && liveThemes(saved.data, sent), [saved, sent]), changed = useMemo(() => !!saved && saved.fingerprint !== fingerprint(sent), [saved, sent]);
  if (!themePeriod(period) || !ai?.enabled || !settings || !all.length) return null;

  const enough = sent.length >= MIN_ENTRIES, most = Math.max(1, Math.ceil(100 * costUsd(ai.model ?? '', { inputTokens: approxTokens(THEME_RULES.length + Math.min(MAX_INPUT, sent.reduce((n, e) => n + e.words.length + 50, 0))), cachedTokens: 0, outputTokens: MAX_OUTPUT })));
  const cost = `up to ${most} ${most === 1 ? 'cent' : 'cents'}`;
  const keepSettings = async (next: ThemeSettings) => { if (!PREVIEW) await saveThemeSettings(supabase(), next); };
  const run = async (work: () => Promise<void>) => { tap(); setBusy(true); setError(''); try { await work(); } catch (e) { setError(said(e)); } finally { setBusy(false); } };
  const find = () => run(async () => { if (!settings.agreed) { const next = { ...settings, agreed: true }; await keepSettings(next); setSettings(next); } setSaved(PREVIEW ? sampleThemes(sent) : await findThemes(period, start)); setPicking(false); });
  const keep = (id: string, on: boolean) => { const before = settings, next = { ...settings, leftOut: on ? settings.leftOut.filter((x) => x !== id) : [...settings.leftOut, id] }; setSettings(next); keepSettings(next).catch((e) => { setSettings(before); setError(said(e)); }); };
  const off = () => run(async () => { if (!PREVIEW) await forgetThemes(supabase(), settings.leftOut); setSettings({ ...settings, agreed: false }); setSaved(null); });

  const note = (t: string) => <Text style={{ fontSize: 13.4, lineHeight: 19.5, color: c.muted }}>{t}</Text>;
  const link = (t: string, onPress: () => void, expanded?: boolean) => <Pressable accessibilityRole="button" accessibilityState={{ disabled: busy, expanded }} disabled={busy} onPress={onPress} style={({ pressed }) => ({ minHeight: 44, justifyContent: 'center', opacity: busy ? 0.5 : pressed ? 0.7 : 1 })}><Text style={{ fontFamily: fonts.uiSemibold, fontSize: 14.4, color: c.link ?? c.primary, textDecorationLine: 'underline' }}>{t}</Text></Pressable>;
  return <View accessibilityState={{ busy }} style={{ gap: 12, paddingTop: 18, borderTopWidth: 1, borderColor: line }}>
    <Text accessibilityRole="header" style={{ fontFamily: fonts.editorialItalic, fontSize: 23, lineHeight: 28, color: c.text }}>Themes across your words</Text>
    {shown ? <>
      {shown.themes.length ? <View>{shown.themes.map((t, i) => <Found key={t.title} title={t.title} note={t.note} list={t.sources} count first={!i} />)}</View> : note(`Nothing clearly repeats across ${name} yet.`)}
      {shown.echoes.length ? <View style={{ gap: 4 }}><Text accessibilityRole="header" style={{ fontFamily: fonts.uiSemibold, fontSize: 14.7, color: c.text }}>What you meant, and what you wrote later</Text>{shown.echoes.map((e, i) => <Found key={e.text} title={e.text} list={e.sources} first={!i} />)}</View> : null}
      {note(`Written by AI on ${new Date(saved!.createdAt).toLocaleDateString('en-US', { month: 'long', day: 'numeric' })}. It can misread you, so every line opens the entries behind it.${changed ? ' Your entries have changed since then.' : ''}`)}
    </> : <>
      {note(enough ? `AI can read your ${sent.length} intentions and reflections from ${name} together and find ideas that keep returning, even in different words.` : `Themes need at least ${MIN_ENTRIES} intentions or reflections. ${name} has ${sent.length} to read.`)}
      {enough && !settings.agreed ? note('Their words, and the names of anything linked in them, are sent to OpenAI. It doesn’t train on them by default and may keep logs for up to 30 days. Photos, ratings, hidden sections and your Journal aren’t sent.') : null}
      {enough ? note(`It runs only when you tap, and costs ${cost} from your AI budget${ai.allowance ? ` ($${ai.allowance.spentMonth.toFixed(2)} of $${ai.allowance.monthlyLimit.toFixed(2)} used this month)` : ''}.`) : null}
    </>}
    {error ? <Text accessibilityRole="alert" style={{ fontSize: 14.5, lineHeight: 21.5, color: c.text }}>{error}</Text> : null}
    {enough && (!shown || changed) ? <MuseButton primary height={46} disabled={busy} label={busy ? 'Reading…' : shown ? `Look again (${cost})` : settings.agreed ? 'Find themes' : 'Agree and find themes'} onPress={() => void find()} /> : null}
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', columnGap: 22 }}>
      {link(picking ? 'Done choosing' : 'Choose what’s read', () => { tap(); setPicking(!picking); }, picking)}
      {settings.agreed ? link('Turn off and remove', () => void off()) : null}
    </View>
    {picking ? <View>{all.map((e, i) => { const on = !settings.leftOut.includes(e.id); return <View key={e.id} style={{ flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 52, paddingVertical: 6, borderTopWidth: i ? 1 : 0, borderColor: line }}>
      <Check checked={on} label={`Read ${e.source.text}`} onPress={() => { if (!busy) keep(e.id, !on); }} />
      <View style={{ flex: 1 }}><Text style={{ fontFamily: fonts.uiSemibold, fontSize: 14.6, lineHeight: 20, color: c.text }}>{e.source.text}</Text><Text style={{ fontSize: 13.1, lineHeight: 18, color: c.muted }}>{e.kind === 'intention' ? 'Intention' : 'Reflection'} · {e.when}</Text></View></View>; })}</View> : null}
  </View>;
}

/** One theme: opens to the entries behind it, each of which opens the record itself. */
function Found({ title, note, list, count, first }: { title: string; note?: string; list: Source[]; count?: boolean; first: boolean }) {
  const { c, line } = useGrowthInks(), [on, setOn] = useState(false);
  return <View style={{ borderTopWidth: first ? 0 : 1, borderColor: line }}>
    <Pressable accessibilityRole="button" accessibilityState={{ expanded: on }} onPress={() => { tap(); setOn(!on); }} style={{ flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 56, paddingVertical: 8 }}>
      <View style={{ flex: 1, gap: 2 }}><Text style={{ fontFamily: fonts.uiSemibold, fontSize: 15.5, lineHeight: 20.5, color: c.text }}>{title}</Text>{note ? <Text style={{ fontSize: 13.4, lineHeight: 19, color: c.muted }}>{note}</Text> : null}</View>
      {count ? <Text style={{ fontSize: 13.1, color: c.muted }}>{list.length} entries</Text> : null}
      <View style={{ transform: [{ rotate: on ? '180deg' : '0deg' }] }}><Icon name="chevron" size={15} color={c.muted} /></View>
    </Pressable>
    {on ? <View style={{ marginBottom: 10, paddingLeft: 14, borderLeftWidth: 2, borderColor: line }}>{list.map((s) => <Pressable key={s.id} accessibilityRole="link" onPress={() => { tap(); go(s.href); }} style={({ pressed }) => ({ minHeight: 44, justifyContent: 'center', gap: 1, paddingVertical: 5, opacity: pressed ? 0.7 : 1 })}><Text style={{ fontFamily: fonts.uiSemibold, fontSize: 14.4, lineHeight: 20, color: c.text }}>{s.text}</Text><Text style={{ fontSize: 13.1, lineHeight: 18, color: c.muted }}>{s.kind === 'intention' ? 'Intention' : 'Reflection'} · {s.when}</Text></Pressable>)}</View> : null}
  </View>;
}
