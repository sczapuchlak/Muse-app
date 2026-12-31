"use client";
import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { MuseMark, type MuseMarkIcon, type MuseTone } from "@/components/design/MuseHeading";
import { createMuseBrowserClient } from "@/lib/supabase/client";
import { boardImageUrl, removeBoardImages, uploadBoardImage } from "@/lib/data/constellation-images";
import { canAddItem, featuredLayouts, guidedPrompts, hasContent, layoutById, layoutsFor, moduleType, moduleTypes, newModule, ratedPeriod, reviewExcerpt, reviewHasWords, reviewSummary, seedModules, switchLayout,
  type GuidedPrompt, type LayoutId, type LifeArea, type LifeRating, type ModuleContent, type ModuleType, type ReflectionImage, type ReflectionModule, type ReflectionPeriod } from "@/lib/reflections/model";
import { clearRating, readLifeAreas, readRatings, readReview, readReviews, saveLifeArea, saveRating, saveReview, type Review } from "@/lib/reflections/persistence";
import Link from "next/link";
import { hasIntentions } from "@/lib/intentions/persistence";
import { intentionName, intentionTense, intentionTitle, type IntentionRange } from "@/lib/intentions/periods";
import { growthHref } from "@/lib/envision";
import { EntryBar, GrowthHero, GrowthHistory, LayoutList, LayoutTiles, useLayoutChoice, type HistoryRow } from "../growth/Landing";
import { PeriodNav } from "../growth/PeriodNav";
import { usePeriod, type PeriodPageProps } from "../growth/usePeriod";
import { MuseIcon } from "../../MuseIcon";
import "../intentions/Intentions.css";
import { MuseStar } from "../../MuseStar";
import { MuseChoiceMenu } from "../../MuseChoiceMenu";
import "./Reflections.css";

type Client = ReturnType<typeof createMuseBrowserClient>;
const uid = () => crypto.randomUUID();
const periodKey = "muse.reflections.period";

/**
 * Life Atlas → Reflections (#99; opened from Overview since Dec 30): a modular memory book for a week, month, quarter or
 * year. It opens on the period's own card: one tap starts the chosen layout, or reopens what's there. Every section is the
 * person's own words and pictures. Autosaves; nothing here touches other modules, and a page nobody wrote on is never saved.
 */
export function Reflections({ date, today, onDate, userId, requestedPeriod, entry, onEntry }: PeriodPageProps & { userId: string }) {
  const clientRef = useRef<Client | null>(null), client = useCallback(() => clientRef.current ??= createMuseBrowserClient(), []);
  const s = usePeriod({ storageKey: periodKey, fallback: "week", date, today, onDate, requestedPeriod });
  const upload = useCallback(async (file: File, reviewId: string): Promise<ReflectionImage> => { const img = await uploadBoardImage(userId, reviewId, file, { allowJpeg: true }); return { id: img.id, path: img.path, thumbnailPath: img.thumbnailPath, alt: "", width: img.width, height: img.height }; }, [userId]);
  return <section className="muse-growth muse-reflections" data-entry={entry || undefined} data-period={s.range?.period} aria-label="Reflections">
    <PeriodNav state={s} today={today} label="Reflection" />
    {s.range ? <PeriodBook key={`${s.range.period}/${s.range.start}`} range={s.range} today={today} client={client} upload={upload} entry={entry} onEntry={(to) => onEntry(to === "here" ? { period: s.period, date: s.anchor } : to)} /> : <p className="muse-reflections-quiet" role="status">Opening your memory book…</p>}
  </section>;
}

/** #117: the same period's Intentions (the "before" to this "after"). Neither page needs the other to exist. */
function IntentionsLink({ range, client }: { range: IntentionRange; client: () => Client }) {
  const [exists, setExists] = useState<boolean | null>(null), { period, start } = range;
  useEffect(() => { let live = true; hasIntentions(client(), period, start).then((v) => { if (live) setExists(v); }).catch(() => { if (live) setExists(null); }); return () => { live = false; }; }, [client, period, start]);
  return <p className="muse-growth-pair"><span>Before</span><Link href={growthHref("intentions", period, start, exists ? "open" : undefined)}>{exists ? `See your intentions for ${intentionName(range)}` : `Set intentions for ${intentionName(range)}`} <MuseIcon name="arrow" size={15} /></Link></p>;
}

const historyRow = (r: Review): HistoryRow => ({ id: r.id, period: r.period, start: r.start, line: [r.title.trim() || layoutById(r.layout)?.name || "Reflection", reviewSummary(r.modules)].filter(Boolean).join(" • ") });
/** A first rating keeps its page even before any words. */
const RATED = -1;
/** The question each period asks. */
const asks = (r: IntentionRange) => r.period === "week" ? "How did it feel?" : r.period === "month" ? `How did ${intentionName(r)} feel?` : r.period === "quarter" ? `How did ${intentionName(r)} unfold?` : `What did ${intentionName(r)} give you?`;

/** One period's page. Keyed by period and start, so moving to another period starts fresh. */
function PeriodBook({ range, today, client, upload, entry, onEntry }: { range: IntentionRange; today: string; client: () => Client; upload: (f: File, id: string) => Promise<ReflectionImage>; entry?: string | null; onEntry: (to: { period: ReflectionPeriod; date: string } | "here" | null) => void }) {
  const period = range.period, tiles = layoutsFor(period), choice = useLayoutChoice("reflections", period, tiles);
  const [review, setReview] = useState<Review | null | undefined>(undefined), [error, setError] = useState(""), [status, setStatus] = useState("");
  const [editing, setEditing] = useState(false);
  const saved = useRef<Review | null>(null), pending = useRef<Review | null>(null), timer = useRef<number | null>(null), queue = useRef<Promise<void>>(Promise.resolve());

  useEffect(() => { let live = true;
    readReview(client(), period, range.start).then((r) => { if (live) { saved.current = r; setReview(r); } }).catch((e) => { if (live) { setReview(null); setError(e instanceof Error ? e.message : "Reflections couldn’t load."); } });
    return () => { live = false; }; }, [client, period, range.start]);

  const persist = useCallback((next: Review) => { queue.current = queue.current.then(async () => { setStatus("Saving…");
    try { const out = await saveReview(client(), { ...next, revision: saved.current?.revision ?? 0 }); saved.current = out; setReview((c) => c && c.id === out.id ? { ...c, revision: out.revision } : c); setStatus("Saved"); }
    catch (e) { setStatus(""); setError(e instanceof Error ? e.message : "That didn’t save. Your words are still here."); } }); }, [client]);
  /** Every change shows at once and saves shortly after, in order, against the last saved revision. */
  const change = useCallback((fn: (r: Review) => Review, delay = 700) => {
    setReview((cur) => { if (!cur) return cur; const next = fn(cur); if (timer.current) window.clearTimeout(timer.current);
      if (!saved.current && delay !== RATED && !reviewHasWords(next)) { timer.current = null; pending.current = null; return next; }
      pending.current = next;
      timer.current = window.setTimeout(() => { timer.current = null; pending.current = null; persist(next); }, delay);
      return next; });
  }, [persist]);
  /** Save: what was just typed goes now (not after the pause), and the page returns to reading. */
  const saveNow = useCallback(() => { if (timer.current) { window.clearTimeout(timer.current); timer.current = null; } if (pending.current) { const next = pending.current; pending.current = null; persist(next); } }, [persist]);
  // Leaving the page mid-sentence still saves what was typed.
  useEffect(() => () => saveNow(), [saveNow]);

  /** A new page is only a page once something is on it: nothing is saved here, the first words (or rating) save it. */
  const begin = useCallback((layout: LayoutId) => { setReview({ id: uid(), period, start: range.start, end: range.end, layout, modules: seedModules(layout, uid, period), status: "draft", title: "", revision: 0 }); setEditing(true); setStatus(""); }, [period, range.start, range.end]);
  const start = () => { begin(choice.id as LayoutId); onEntry("here"); };
  // A link that asks for a new page ("Write this week's reflection") starts it straight away.
  const autoStart = entry === "new" && review === null && !error;
  useEffect(() => { if (!autoStart) return; const t = window.setTimeout(() => begin(choice.id as LayoutId), 0); return () => window.clearTimeout(t); }, [autoStart, begin, choice.id]);
  const close = () => { saveNow(); setEditing(false); if (!saved.current && !timer.current && review && !reviewHasWords(review)) setReview(null); onEntry(null); };
  const loadHistory = useCallback(async () => { await queue.current; return (await readReviews(client())).filter(reviewHasWords).map(historyRow); }, [client]);
  const alert = error && <p className="muse-reflections-alert" role="alert">{error} <button type="button" className="muse-reflections-pill" onClick={() => setError("")}>Dismiss</button></p>;
  if (review === undefined || autoStart) return <>{alert}<p className="muse-reflections-quiet" role="status">Opening your memory book…</p></>;
  if (review && entry) return <>{alert}<ReviewBook review={review} editing={editing} setEditing={setEditing} saveNow={saveNow} status={status} change={change} client={client} upload={upload} today={today} onBack={close} /></>;
  const now = intentionTense(range, today), written = !!review && reviewHasWords(review), name = intentionTitle(range);
  return <>{alert}
    <GrowthHero art="reflections" eyebrow={now === "current" ? `This ${period}’s reflection` : `${name} · Reflection`} title={review?.title.trim() || asks(range)}
      text={written ? reviewExcerpt(review.modules, 150) || reviewSummary(review.modules) : "Celebrate the wins, process the chaos, and be honest about what’s next."}
      action={!review ? "Start Writing" : review.status === "complete" ? "View Reflection" : "Continue Writing"} icon={review?.status === "complete" ? "openbook" : "edit"}
      note={now === "future" && !review ? "This hasn’t happened yet, but the page is yours whenever you want it." : review && [layoutById(review.layout)?.name, reviewSummary(review.modules), review.status === "complete" ? "Complete" : "Draft"].filter(Boolean).join(" · ")}
      onAction={review ? () => { setEditing(review.status !== "complete"); onEntry("here"); } : start} />
    {!review && <LayoutTiles featured={featuredLayouts(period)} all={tiles} choice={choice} />}
    <GrowthHistory kind="reflections" load={loadHistory} exclude={`${period}/${range.start}`} onOpen={(r) => onEntry({ period: r.period, date: r.start })} />
    <IntentionsLink range={range} client={client} />
  </>;
}

// ---------- The review ----------
type Change = (fn: (r: Review) => Review, delay?: number) => void;
function ReviewBook({ review, editing, setEditing, saveNow, status, change, client, upload, today, onBack }: { onBack: () => void;  review: Review; editing: boolean; setEditing: (v: boolean) => void; saveNow: () => void; status: string; change: Change; client: () => Client; upload: (f: File, id: string) => Promise<ReflectionImage>; today: string }) {
  const layout = layoutById(review.layout), [switching, setSwitching] = useState<null | "pick" | LayoutId>(null), [arranging, setArranging] = useState(false), [removing, setRemoving] = useState<string | null>(null);
  const setModules = (fn: (m: ReflectionModule[]) => ReflectionModule[], delay?: number) => change((r) => ({ ...r, modules: fn(r.modules) }), delay);
  const visible = review.modules.filter((m) => arranging || (!m.hidden && (editing || hasContent(m) || m.type === "level10"))), hidden = review.modules.filter((m) => m.hidden).length;
  const plan = typeof switching === "string" && switching !== "pick" ? switchLayout(review.modules, switching, uid, review.period) : null;
  const move = (id: string, by: -1 | 1) => setModules((list) => { const i = list.findIndex((m) => m.id === id), j = i + by; if (i < 0 || j < 0 || j >= list.length) return list; const next = [...list]; [next[i], next[j]] = [next[j], next[i]]; return next; }, 0);
  const remove = (m: ReflectionModule, sure = false) => { if (!sure && hasContent(m)) { setRemoving(m.id); return; } setRemoving(null); setModules((list) => list.filter((x) => x.id !== m.id), 0); };
  const add = (type: ModuleType, prompt?: GuidedPrompt) => setModules((list) => [...list, newModule(type, uid(), { prompt, ...(type === "guided" && prompt === "custom" ? { title: "My own question" } : {}) })], 0);
  const finish = () => { change((r) => ({ ...r, status: r.status === "complete" ? "draft" : "complete" }), 0); if (review.status !== "complete") { setEditing(false); setArranging(false); } };
  return <><EntryBar back="Reflections" onBack={onBack} status={status}>
      {editing && <button type="button" className="muse-button" aria-expanded={!!switching} onClick={() => { setSwitching(switching ? null : "pick"); setArranging(false); }}>Layout</button>}
      {editing && <button type="button" className="muse-button" aria-pressed={arranging} onClick={() => { setArranging(!arranging); setSwitching(null); setRemoving(null); }}>{arranging ? "Done" : "Arrange"}</button>}
      <button type="button" className="muse-button button-primary" onClick={() => { if (editing) { saveNow(); setArranging(false); setSwitching(null); setRemoving(null); } setEditing(!editing); }}>{editing ? "Save" : "✎ Edit"}</button>
    </EntryBar>
  <article className="muse-reflections-book muse-growth-page" data-mood={layout?.mood ?? "cozy"} data-editing={editing || undefined}>
    <header className="muse-reflections-cover">
      <div><p className="muse-reflections-kicker">{intentionTitle(review)} · {layout?.name ?? "Reflection"}{review.status === "complete" && <span className="muse-reflections-badge">✓ Complete</span>}</p>
        {editing ? <input className="muse-reflections-title-input" aria-label="Title for this reflection" maxLength={120} value={review.title} placeholder="Give this chapter a name…" onChange={(e) => change((r) => ({ ...r, title: e.target.value }))} />
          : <h2>{review.title || (review.period === "week" ? "A week to remember" : review.period === "month" ? "This month, remembered" : review.period === "quarter" ? "A season to remember" : "My year")}</h2>}</div>
    </header>

    {switching === "pick" && <div className="muse-reflections-confirm" role="group" aria-label="Change layout"><p><strong>Change the layout</strong> Everything you’ve written comes with you.</p><LayoutList layouts={layoutsFor(review.period)} current={review.layout} onPick={(id) => setSwitching(id === review.layout ? null : id as LayoutId)} /></div>}
    {plan && typeof switching === "string" && switching !== "pick" && <div className="muse-reflections-confirm" role="alertdialog" aria-label="Confirm layout change">
      <p><strong>Switch to {layoutById(switching)!.name}?</strong> Nothing you wrote is removed.</p>
      <ul>{plan.merged > 0 && <li>{plan.merged} {plan.merged === 1 ? "section moves" : "sections move"} into matching sections of the new layout.</li>}
        {plan.carried.length > 0 && <li>Kept after the new sections: {plan.carried.join(", ")}.</li>}
        <li>Empty sections from the old layout are replaced. Level 10 Life ratings are always kept.</li></ul>
      <div className="muse-reflections-actions"><button type="button" className="muse-button button-primary" onClick={() => { change((r) => ({ ...r, layout: switching, modules: plan.modules }), 0); setSwitching(null); }}>Switch layout</button>
        <button type="button" className="muse-reflections-pill" onClick={() => setSwitching(null)}>Cancel</button></div>
    </div>}

    <div className="muse-reflections-grid">
      {visible.map((m) => <ModuleFrame key={m.id} module={m} editing={editing}
        arrange={arranging ? { first: review.modules[0].id === m.id, last: review.modules.at(-1)!.id === m.id, removing: removing === m.id, move: (by) => move(m.id, by), hide: () => setModules((list) => list.map((x) => x.id === m.id ? { ...x, hidden: !x.hidden || undefined } : x), 0), remove: (sure) => sure === false ? setRemoving(null) : remove(m, sure) } : undefined}
        onChange={(next, delay) => setModules((list) => list.map((x) => x.id === m.id ? next : x), delay)}
      >
        <ModuleBody module={m} editing={editing} review={review} client={client} upload={upload} today={today} onChange={(content, delay) => setModules((list) => list.map((x) => x.id === m.id ? { ...x, content } as ReflectionModule : x), delay)} />
      </ModuleFrame>)}
      {!editing && visible.length === 0 && <div className="muse-reflections-empty"><MuseStar size={20} prismatic /><p>This page is waiting for its first memory.</p><button type="button" className="muse-button button-primary" onClick={() => setEditing(true)}>Start writing</button></div>}
    </div>
    {!arranging && editing && hidden > 0 && <p className="muse-reflections-quiet">{hidden} hidden {hidden === 1 ? "section keeps its" : "sections keep their"} words. Choose Arrange to show {hidden === 1 ? "it" : "them"}.</p>}
    {arranging && review.modules.length < 40 && <AddSection period={review.period} modules={review.modules} onAdd={add} />}
    {!arranging && (reviewHasWords(review) || review.status === "complete") && <div className="muse-reflections-finish"><button type="button" className="muse-reflections-pill" onClick={finish}>{review.status === "complete" ? "Reopen as draft" : "✓ Mark complete"}</button></div>}
  </article></>;
}

/** Every kind of section, plus each guided question on its own. Level 10 Life is offered once, where it's rated. */
function AddSection({ period, modules, onAdd }: { period: ReflectionPeriod; modules: ReflectionModule[]; onAdd: (t: ModuleType, p?: GuidedPrompt) => void }) {
  const [open, setOpen] = useState(false), kinds = moduleTypes.filter((t) => t.id !== "guided" && (t.repeatable || (ratedPeriod(period) && !modules.some((m) => m.type === t.id))));
  if (!open) return <div className="muse-reflections-add"><button type="button" className="muse-reflections-add-trigger" onClick={() => setOpen(true)}><MuseIcon name="plus" size={16} />Add a section</button></div>;
  return <div className="muse-reflections-add"><div className="muse-reflections-library" role="group" aria-label="Add a section">
    {kinds.map((k) => <button key={k.id} type="button" onClick={() => { onAdd(k.id); setOpen(false); }}><MuseMark icon={k.glyph as MuseMarkIcon} tone={k.tone as MuseTone} size="sm" /><strong>{k.label}</strong><small>{k.hint}</small></button>)}
    {guidedPrompts.map((p) => <button key={p.id} type="button" onClick={() => { onAdd("guided", p.id); setOpen(false); }}><MuseMark icon={guidedMarks[p.id][0]} tone={guidedMarks[p.id][1]} size="sm" /><strong>{p.label}</strong><small>{p.question || "Write the question yourself."}</small></button>)}
  </div></div>;
}

/** #12: a gentle line for a section that's still empty while editing — an invitation, not a blank box. */
const invitations: Partial<Record<ModuleType, string>> = {
  memories: "A dinner, a walk, a laugh — the little stories worth keeping.",
  highlights: "Big or small, every win counts. Name a few.",
  favorites: "The finds you’d tell a friend about.",
  photos: "A few pictures that hold this chapter.",
  music: "The songs that played on repeat.",
  books: "What you read, and what stayed with you.",
  watching: "The movies and shows you loved (or couldn’t stop talking about).",
};
const isEmptyContent = (m: ReflectionModule) => m.type !== "level10" && m.type !== "guided" && m.type !== "writing" && !hasContent(m);

/** Guided reflections each get their own tile, so a page of them never reads as one repeated icon. */
const guidedMarks: Record<string, [MuseMarkIcon, MuseTone]> = { gratitude: ["heart", 2], growth: ["seedling", 1], lessons: ["lightbulb", 4], intentions: ["compass", 6], challenges: ["summit", 8], happy: ["smile", 3], custom: ["quill", 7] };
type Arrange = { first: boolean; last: boolean; removing: boolean; move: (by: -1 | 1) => void; hide: () => void; /** true: yes, with its words. false: keep it. */ remove: (sure?: boolean) => void };
function ModuleFrame({ module: m, editing, arrange, onChange, children }: { module: ReflectionModule; editing: boolean; arrange?: Arrange; onChange: (m: ReflectionModule, delay?: number) => void; children: ReactNode }) {
  const meta = moduleType(m.type), prompt = m.type === "guided" ? (m.content as ModuleContent["guided"]).prompt : undefined, [glyph, tone] = (prompt && guidedMarks[prompt]) || [meta.glyph as MuseMarkIcon, meta.tone as MuseTone];
  const invite = editing && isEmptyContent(m) ? invitations[m.type] : undefined;
  return <section className="muse-reflections-module" style={{"--aura":`var(--chart-${tone})`} as CSSProperties} data-type={m.type} data-prompt={prompt} data-size={m.size} data-hidden={m.hidden || undefined} data-empty={invite ? true : undefined} aria-label={m.title}>
    <header className="muse-reflections-module-head">
      <MuseMark icon={glyph} tone={tone} size="sm" className="muse-section-mark"/>
      {editing ? <input className="muse-reflections-module-title" aria-label="Section title" maxLength={60} value={m.title} onChange={(e) => onChange({ ...m, title: e.target.value })} />
        : <h3>{m.title}</h3>}
      {arrange && <div className="muse-reflections-module-tools">
        <button type="button" className="muse-reflections-icon" aria-label={`Move ${m.title} earlier`} disabled={arrange.first} onClick={() => arrange.move(-1)}>↑</button>
        <button type="button" className="muse-reflections-icon" aria-label={`Move ${m.title} later`} disabled={arrange.last} onClick={() => arrange.move(1)}>↓</button>
        <button type="button" className="muse-reflections-pill" aria-pressed={!!m.hidden} onClick={arrange.hide}>{m.hidden ? "Show" : "Hide"}</button>
        <button type="button" className="muse-reflections-pill" onClick={() => arrange.remove()}>Remove</button>
      </div>}
    </header>
    {arrange?.removing && <div className="muse-reflections-confirm" role="alertdialog" aria-label={`Remove ${m.title}`}><p><strong>Remove “{m.title}”?</strong> What you wrote in it goes too. Hiding it keeps your words.</p><div className="muse-reflections-actions"><button type="button" className="muse-button" data-destructive onClick={() => arrange.remove(true)}>Remove it</button><button type="button" className="muse-reflections-pill" onClick={() => arrange.remove(false)}>Keep it</button></div></div>}
    {!arrange && invite && <p className="muse-reflections-invite">{invite}</p>}
    {!arrange && children}
  </section>;
}

// ---------- Images ----------
function Picture({ image, className }: { image?: ReflectionImage; className?: string }) {
  const [url, setUrl] = useState(image && "url" in image ? image.url : ""), [failed, setFailed] = useState(false);
  useEffect(() => { if (!image || "url" in image) return; let live = true; boardImageUrl(image.thumbnailPath).then((u) => { if (live) setUrl(u); }).catch(() => { if (live) setFailed(true); }); return () => { live = false; }; }, [image]);
  if (!image) return null;
  // eslint-disable-next-line @next/next/no-img-element
  return failed ? <span className={`${className ?? ""} muse-reflections-missing`}>Image unavailable</span> : url ? <img className={className} src={url} alt={image.alt} onError={() => setFailed(true)} /> : <span className={`${className ?? ""} muse-reflections-loading`} aria-hidden="true" />;
}
function ImageField({ label, image, onChange, upload, reviewId }: { label: string; image?: ReflectionImage; onChange: (img?: ReflectionImage) => void; upload: (f: File, id: string) => Promise<ReflectionImage>; reviewId: string }) {
  const [busy, setBusy] = useState(false), [error, setError] = useState(""), [url, setUrl] = useState(""), file = useRef<HTMLInputElement>(null);
  return <div className="muse-reflections-imagefield">
    {image ? <div className="muse-reflections-imagepreview"><Picture image={image} /><button type="button" className="muse-reflections-pill" onClick={() => { if (!("url" in image)) void removeBoardImages([{ ...image, name: "", mime: "image/webp" }] as never).catch(() => {}); onChange(undefined); }}>Remove {label.toLowerCase()}</button></div>
      : <div className="muse-reflections-imagepick">
        <button type="button" className="muse-reflections-pill" disabled={busy} onClick={() => file.current?.click()}>{busy ? "Uploading…" : `＋ ${label}`}</button>
        <input className="muse-reflections-input" aria-label={`${label} link (https)`} placeholder="or paste an https image link" value={url} onChange={(e) => setUrl(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); if (/^https:\/\/\S+$/.test(url)) { onChange({ id: uid(), url, alt: "" }); setUrl(""); } else setError("Use an https link."); } }} />
      </div>}
    <input ref={file} hidden type="file" accept="image/png,image/jpeg,image/webp,image/gif" onChange={async (e) => { const f = e.target.files?.[0]; e.target.value = ""; if (!f) return; setBusy(true); setError(""); try { onChange(await upload(f, reviewId)); } catch (err) { setError(err instanceof Error ? err.message : "That image didn’t upload."); } finally { setBusy(false); } }} />
    {error && <p className="muse-reflections-alert" role="alert">{error}</p>}
  </div>;
}

// ---------- Module bodies ----------
type Body = { module: ReflectionModule; editing: boolean; review: Review; client: () => Client; upload: (f: File, id: string) => Promise<ReflectionImage>; today: string; onChange: (c: ModuleContent[ModuleType], delay?: number) => void };
function Stars({ value, onChange, label }: { value?: number; onChange?: (v?: number) => void; label: string }) {
  if (!onChange) return value ? <span className="muse-reflections-stars" aria-label={`${label}: ${value} of 5`}>{"★".repeat(value)}<i>{"★".repeat(5 - value)}</i></span> : null;
  return <span className="muse-reflections-stars" role="group" aria-label={label}>{[1, 2, 3, 4, 5].map((n) => <button key={n} type="button" aria-pressed={!!value && n <= value} aria-label={`${n} of 5`} onClick={() => onChange(value === n ? undefined : n)}>★</button>)}</span>;
}
const Field = ({ label, value, onChange, multiline, placeholder, max = 200 }: { label: string; value: string; onChange: (v: string) => void; multiline?: boolean; placeholder?: string; max?: number }) =>
  multiline ? <textarea className="muse-reflections-input" aria-label={label} placeholder={placeholder ?? label} maxLength={max} value={value} rows={3} onChange={(e) => onChange(e.target.value)} />
    : <input className="muse-reflections-input" aria-label={label} placeholder={placeholder ?? label} maxLength={max} value={value} onChange={(e) => onChange(e.target.value)} />;
function itemsOps<T extends { id: string }>(items: T[], set: (items: T[], delay?: number) => void) {
  return { update: (id: string, patch: Partial<T>) => set(items.map((i) => i.id === id ? { ...i, ...patch } : i)), remove: (id: string) => set(items.filter((i) => i.id !== id), 0), add: (item: T) => set([...items, item], 0) };
}
const Remove = ({ onClick, label }: { onClick: () => void; label: string }) => <button type="button" className="muse-reflections-icon" aria-label={label} onClick={onClick}>×</button>;
const AddItem = ({ onClick, children }: { onClick: () => void; children: ReactNode }) => <button type="button" className="muse-reflections-additem" onClick={onClick}><MuseIcon name="plus" size={14} />{children}</button>;
const Nothing = ({ children }: { children: ReactNode }) => <p className="muse-reflections-quiet">{children}</p>;

function ModuleBody(p: Body) {
  switch (p.module.type) {
    case "memories": return <Memories {...p} />;
    case "photos": return <Photos {...p} />;
    case "music": return <Music {...p} />;
    case "books": case "watching": return <Shelf {...p} />;
    case "favorites": return <Favorites {...p} />;
    case "highlights": return <Highlights {...p} />;
    case "guided": return <Guided {...p} />;
    case "writing": return <Writing {...p} />;
    case "level10": return <Level10 review={p.review} client={p.client} editing={p.editing} onRated={() => { if (p.review.revision === 0) p.onChange({}, RATED); }} />;
  }
}

function Memories({ module, editing, onChange, upload, review }: Body) {
  const c = module.content as ModuleContent["memories"], ops = itemsOps(c.items, (items, d) => onChange({ items }, d));
  if (!editing) return c.items.length ? <div className="muse-reflections-memories">{c.items.map((m, i) => <figure key={m.id} className="muse-reflections-memory" data-tilt={i % 3}>
    {m.photos.length > 0 && <div className="muse-reflections-polaroids">{m.photos.slice(0, 3).map((ph) => <Picture key={ph.id} image={ph} />)}</div>}
    <figcaption>{m.date && <time dateTime={m.date}>{new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", timeZone: "UTC" }).format(new Date(`${m.date}T12:00:00Z`))}</time>}{m.title && <strong>{m.title}</strong>}{m.text && <p>{m.text}</p>}{m.caption && <small>{m.caption}</small>}</figcaption></figure>)}</div> : <Nothing>No memories yet.</Nothing>;
  return <div className="muse-reflections-editlist">{c.items.map((m) => <div key={m.id} className="muse-reflections-edititem">
    <div className="muse-reflections-row"><Field label="Memory title" value={m.title} onChange={(title) => ops.update(m.id, { title })} /><input className="muse-reflections-input" type="date" aria-label="Date (optional)" value={m.date ?? ""} onChange={(e) => ops.update(m.id, { date: e.target.value || undefined })} /><Remove label={`Remove ${m.title || "memory"}`} onClick={() => ops.remove(m.id)} /></div>
    <Field label="What happened" multiline max={4000} value={m.text} onChange={(text) => ops.update(m.id, { text })} placeholder="Tell the little story…" />
    <div className="muse-reflections-photostrip">{m.photos.map((ph) => <div key={ph.id}><Picture image={ph} /><Remove label="Remove photo" onClick={() => { if (!("url" in ph)) void removeBoardImages([{ ...ph, name: "", mime: "image/webp" }] as never).catch(() => {}); ops.update(m.id, { photos: m.photos.filter((x) => x.id !== ph.id) }); }} /></div>)}
      {m.photos.length < 8 && <ImageField label="Photo" upload={upload} reviewId={review.id} onChange={(img) => img && ops.update(m.id, { photos: [...m.photos, img] })} />}</div>
    <Field label="Caption (optional)" value={m.caption} onChange={(caption) => ops.update(m.id, { caption })} />
  </div>)}{canAddItem("memories", c.items.length) && <AddItem onClick={() => ops.add({ id: uid(), title: "", text: "", caption: "", photos: [] })}>Add a memory</AddItem>}</div>;
}

function Photos({ module, editing, onChange, upload, review }: Body) {
  const c = module.content as ModuleContent["photos"], set = (items: typeof c.items, d?: number) => onChange({ ...c, items }, d), ops = itemsOps(c.items, set);
  if (!editing) return c.items.some((i) => i.photo) ? <div className="muse-reflections-photos" data-variant={c.variant}>{c.items.filter((i) => i.photo).map((i) => <figure key={i.id}><Picture image={i.photo} />{i.caption && <figcaption>{i.caption}</figcaption>}</figure>)}</div> : <Nothing>No photos yet.</Nothing>;
  return <div className="muse-reflections-editlist">
    <div className="muse-segmented" role="group" aria-label="Photo layout">{(["single", "pair", "gallery"] as const).map((v) => <button key={v} type="button" aria-pressed={c.variant === v} onClick={() => onChange({ ...c, variant: v }, 0)}>{v === "single" ? "Single" : v === "pair" ? "Pair" : "Gallery"}</button>)}</div>
    <div className="muse-reflections-photogrid">{c.items.map((i) => <div key={i.id} className="muse-reflections-edititem">{i.photo ? <Picture image={i.photo} /> : <ImageField label="Photo" upload={upload} reviewId={review.id} onChange={(photo) => ops.update(i.id, { photo })} />}
      <Field label="Caption" value={i.caption} onChange={(caption) => ops.update(i.id, { caption })} /><Remove label="Remove photo" onClick={() => { if (i.photo && !("url" in i.photo)) void removeBoardImages([{ ...i.photo, name: "", mime: "image/webp" }] as never).catch(() => {}); ops.remove(i.id); }} /></div>)}</div>
    {canAddItem("photos", c.items.length) && <AddItem onClick={() => ops.add({ id: uid(), caption: "" })}>Add a photo</AddItem>}</div>;
}

function Music({ module, editing, onChange, upload, review }: Body) {
  const c = module.content as ModuleContent["music"], ops = itemsOps(c.items, (items, d) => onChange({ items }, d));
  if (!editing) return c.items.length ? <ul className="muse-reflections-songs">{c.items.map((s, i) => <li key={s.id} className="muse-reflections-song" style={{ "--hue": `${(i * 47) % 360}deg` } as CSSProperties}>
    <div className="muse-reflections-art">{s.art ? <Picture image={s.art} /> : <span aria-hidden="true">♪</span>}</div>
    <div className="muse-reflections-song-body"><strong>{s.title || "Untitled song"}</strong>{s.artist && <span>{s.artist}</span>}<i className="muse-reflections-wave" aria-hidden="true" />{s.note && <p>{s.note}</p>}
      {s.link && <a className="muse-reflections-pill" href={s.link} target="_blank" rel="noopener noreferrer">Listen elsewhere ↗</a>}</div></li>)}</ul> : <Nothing>No songs yet.</Nothing>;
  return <div className="muse-reflections-editlist">{c.items.map((s) => <div key={s.id} className="muse-reflections-edititem">
    <div className="muse-reflections-row"><Field label="Song" value={s.title} onChange={(title) => ops.update(s.id, { title })} /><Field label="Artist" value={s.artist} onChange={(artist) => ops.update(s.id, { artist })} /><Remove label={`Remove ${s.title || "song"}`} onClick={() => ops.remove(s.id)} /></div>
    <Field label="Why it was on repeat (optional)" value={s.note} onChange={(note) => ops.update(s.id, { note })} max={600} />
    <div className="muse-reflections-row"><input className="muse-reflections-input" aria-label="Link (optional, https)" placeholder="Link (optional, https)" value={s.link ?? ""} onChange={(e) => ops.update(s.id, { link: /^https:\/\/\S+$/.test(e.target.value) ? e.target.value : e.target.value ? s.link : undefined })} />
      <ImageField label="Artwork" image={s.art} upload={upload} reviewId={review.id} onChange={(art) => ops.update(s.id, { art })} /></div>
  </div>)}{canAddItem("music", c.items.length) && <AddItem onClick={() => ops.add({ id: uid(), title: "", artist: "", note: "" })}>Add a song</AddItem>}</div>;
}

function Shelf({ module, editing, onChange, upload, review }: Body) {
  const books = module.type === "books";
  type Item = ModuleContent["books"]["items"][number] & ModuleContent["watching"]["items"][number];
  const items = (module.content as { items: Item[] }).items, ops = itemsOps(items, (next, d) => onChange({ items: next } as never, d));
  const imageOf = (i: Item) => books ? i.cover : i.poster;
  if (!editing) return items.length ? <ul className="muse-reflections-shelf">{items.map((i) => <li key={i.id}>
    <div className="muse-reflections-cover-art">{imageOf(i) ? <Picture image={imageOf(i)} /> : <span aria-hidden="true">{books ? "📖" : i.kind === "show" ? "📺" : "🎬"}</span>}</div>
    <strong>{i.title || "Untitled"}</strong>{books ? i.author && <span>{i.author}</span> : <span>{i.kind === "show" ? "Show" : "Movie"}</span>}<Stars value={i.rating} label="Rating" />{i.note && <p>{i.note}</p>}</li>)}</ul> : <Nothing>Nothing here yet.</Nothing>;
  return <div className="muse-reflections-editlist">{items.map((i) => <div key={i.id} className="muse-reflections-edititem">
    <div className="muse-reflections-row"><Field label="Title" value={i.title} onChange={(title) => ops.update(i.id, { title })} />
      {books ? <Field label="Author" value={i.author ?? ""} onChange={(author) => ops.update(i.id, { author })} />
        : <div className="muse-segmented" role="group" aria-label="Movie or show">{(["movie", "show"] as const).map((k) => <button key={k} type="button" aria-pressed={i.kind === k} onClick={() => ops.update(i.id, { kind: k })}>{k === "movie" ? "Movie" : "Show"}</button>)}</div>}
      <Remove label={`Remove ${i.title || "item"}`} onClick={() => ops.remove(i.id)} /></div>
    <div className="muse-reflections-row"><Stars value={i.rating} label="Rating" onChange={(rating) => ops.update(i.id, { rating })} /><ImageField label={books ? "Cover" : "Poster"} image={imageOf(i)} upload={upload} reviewId={review.id} onChange={(img) => ops.update(i.id, books ? { cover: img } : { poster: img })} /></div>
    <Field label="A note (optional)" value={i.note} onChange={(note) => ops.update(i.id, { note })} max={600} />
  </div>)}{canAddItem(module.type, items.length) && <AddItem onClick={() => ops.add(books ? { id: uid(), title: "", author: "", note: "" } as Item : { id: uid(), title: "", kind: "movie", note: "" } as Item)}>{books ? "Add a book" : "Add a movie or show"}</AddItem>}
    <p className="muse-reflections-quiet">These stay in this reflection; Collections and Bookshelf aren’t changed.</p></div>;
}

function Favorites({ module, editing, onChange, upload, review }: Body) {
  const c = module.content as ModuleContent["favorites"], ops = itemsOps(c.items, (items, d) => onChange({ items }, d));
  if (!editing) return c.items.length ? <ul className="muse-reflections-favorites">{c.items.map((f) => <li key={f.id}>{f.image ? <Picture image={f.image} /> : <span className="muse-reflections-fav-glyph" aria-hidden="true">💖</span>}
    <div>{f.category && <small>{f.category}</small>}<strong>{f.name || "A favorite"}</strong>{f.description && <p>{f.description}</p>}</div></li>)}</ul> : <Nothing>No favorites yet.</Nothing>;
  return <div className="muse-reflections-editlist">{c.items.map((f) => <div key={f.id} className="muse-reflections-edititem">
    <div className="muse-reflections-row"><Field label="Favorite" value={f.name} onChange={(name) => ops.update(f.id, { name })} /><Field label="Category (food, place, find…)" value={f.category} onChange={(category) => ops.update(f.id, { category })} max={60} /><Remove label={`Remove ${f.name || "favorite"}`} onClick={() => ops.remove(f.id)} /></div>
    <Field label="Why you loved it (optional)" value={f.description} onChange={(description) => ops.update(f.id, { description })} max={600} />
    <ImageField label="Image" image={f.image} upload={upload} reviewId={review.id} onChange={(image) => ops.update(f.id, { image })} />
  </div>)}{canAddItem("favorites", c.items.length) && <AddItem onClick={() => ops.add({ id: uid(), name: "", category: "", description: "" })}>Add a favorite</AddItem>}</div>;
}

const highlightKinds = [{ id: "win", label: "Win", emoji: "🏆" }, { id: "achievement", label: "Achievement", emoji: "🎖️" }, { id: "experience", label: "Experience", emoji: "✨" }, { id: "moment", label: "Moment", emoji: "💫" }, { id: "milestone", label: "Milestone", emoji: "🌟" }] as const;
function Highlights({ module, editing, onChange }: Body) {
  const c = module.content as ModuleContent["highlights"], ops = itemsOps(c.items, (items, d) => onChange({ items }, d));
  if (!editing) return c.items.some((h) => h.text.trim()) ? <ul className="muse-reflections-highlights">{c.items.filter((h) => h.text.trim()).map((h) => { const k = highlightKinds.find((x) => x.id === h.kind)!; return <li key={h.id} data-kind={h.kind}><span aria-hidden="true">{k.emoji}</span><span className="sr-only">{k.label}: </span>{h.text}</li>; })}</ul> : <Nothing>No highlights yet.</Nothing>;
  return <div className="muse-reflections-editlist">{c.items.map((h) => <div key={h.id} className="muse-reflections-row">
    <MuseChoiceMenu label="Kind of highlight" valueLabel={`${highlightKinds.find((k) => k.id === h.kind)!.emoji} ${highlightKinds.find((k) => k.id === h.kind)!.label}`} options={highlightKinds.map((k) => ({ id: k.id, label: `${k.emoji} ${k.label}` }))} selectedIds={[h.kind]} onSelect={(kind) => ops.update(h.id, { kind: kind as typeof h.kind })} />
    <Field label="Highlight" value={h.text} onChange={(text) => ops.update(h.id, { text })} max={400} /><Remove label="Remove highlight" onClick={() => ops.remove(h.id)} /></div>)}
    {canAddItem("highlights", c.items.length) && <AddItem onClick={() => ops.add({ id: uid(), text: "", kind: "win" })}>Add a win</AddItem>}</div>;
}

function Guided({ module, editing, onChange }: Body) {
  const c = module.content as ModuleContent["guided"], prompt = guidedPrompts.find((g) => g.id === c.prompt)!, question = c.prompt === "custom" ? c.question : prompt.question;
  const ops = itemsOps(c.entries, (entries, d) => onChange({ ...c, entries }, d));
  if (!editing) return c.entries.some((e) => e.text.trim()) ? <div className="muse-reflections-guided">{question && <p className="muse-reflections-question">{question}</p>}<ul>{c.entries.filter((e) => e.text.trim()).map((e) => <li key={e.id}>{e.text}</li>)}</ul></div> : <Nothing>{question || "Nothing written yet."}</Nothing>;
  return <div className="muse-reflections-editlist">
    <div className="muse-reflections-row"><MuseChoiceMenu label="Reflection prompt" valueLabel={prompt.label} options={guidedPrompts.map((g) => ({ id: g.id, label: g.label }))} selectedIds={[c.prompt]} onSelect={(id) => onChange({ ...c, prompt: id as GuidedPrompt }, 0)} />
      {c.prompt === "custom" && <Field label="Your question" value={c.question} onChange={(q) => onChange({ ...c, question: q })} />}</div>
    {question && c.prompt !== "custom" && <p className="muse-reflections-question">{question}</p>}
    {c.entries.map((e) => <div key={e.id} className="muse-reflections-row"><Field label="Answer" value={e.text} onChange={(text) => ops.update(e.id, { text })} max={1000} multiline /><Remove label="Remove answer" onClick={() => ops.remove(e.id)} /></div>)}
    {canAddItem("guided", c.entries.length) && <AddItem onClick={() => ops.add({ id: uid(), text: "" })}>Add an answer</AddItem>}</div>;
}

function Writing({ module, editing, onChange }: Body) {
  const c = module.content as ModuleContent["writing"];
  if (!editing) return c.text.trim() ? <div className="muse-reflections-writing">{c.text.split(/\n{2,}/).map((para, i) => <p key={i}>{para}</p>)}</div> : <Nothing>Nothing written yet.</Nothing>;
  return <textarea className="muse-reflections-input muse-reflections-longform" aria-label={`${module.title}: your words`} maxLength={20000} rows={8} value={c.text} placeholder="Write anything. Leave a blank line between paragraphs." onChange={(e) => onChange({ text: e.target.value }, 900)} />;
}

// ---------- Level 10 Life ----------
/** #12: a little personality per life area, matched by name so renamed or custom areas still get a fitting icon. */
const areaIcons: [RegExp, string][] = [[/health|fitness|body|wellness/i, "💪"], [/financ|money|wealth/i, "💰"], [/friend|social/i, "🫶"], [/growth|learn|mind/i, "🌱"],
  [/home|environment|space/i, "🏡"], [/career|work|business/i, "💼"], [/family|kid/i, "👨‍👩‍👧"], [/romance|love|partner|relationship/i, "💞"], [/fun|recreation|play|hobb/i, "🎉"],
  [/spirit|faith|soul/i, "🔮"], [/creat|art/i, "🎨"], [/travel|advent/i, "✈️"]];
const areaIcon = (label: string) => areaIcons.find(([re]) => re.test(label))?.[1] ?? "✦";
/** The wheel of life: one wedge per area, reaching out to its rating; rings mark 2, 4, 6, 8 and 10. */
const r2 = (n: number) => Math.round(n * 100) / 100;
function LifeWheel({ areas, ratings, avg }: { areas: LifeArea[]; ratings: LifeRating[]; avg: number | null }) {
  const n = Math.max(areas.length, 1), C = 150, R = 118, pt = (deg: number, r: number) => `${r2(C + r * Math.cos(deg * Math.PI / 180))} ${r2(C + r * Math.sin(deg * Math.PI / 180))}`;
  const wedge = (k: number, r: number) => { const a0 = -90 + k * 360 / n + 1.2, a1 = -90 + (k + 1) * 360 / n - 1.2; return `M${C} ${C}L${pt(a0, r)}A${r} ${r} 0 0 1 ${pt(a1, r)}Z`; };
  return <figure className="muse-l10-wheel" aria-label={`Life wheel: ${areas.map((a) => `${a.label} ${ratings.find((r) => r.areaId === a.id)?.rating ?? "not rated"}`).join(", ")}`}>
    <svg viewBox="0 0 300 300" aria-hidden="true">
      <defs>{areas.map((a) => <radialGradient key={a.id} id={`l10-${a.id}`} cx={C} cy={C} r={R} gradientUnits="userSpaceOnUse"><stop offset=".15" stopColor={a.color} stopOpacity=".35" /><stop offset="1" stopColor={a.color} /></radialGradient>)}</defs>
      {[2, 4, 6, 8, 10].map((v) => <circle key={v} className="muse-l10-ring" data-outer={v === 10 || undefined} cx={C} cy={C} r={r2(R * v / 10)} />)}
      {areas.map((a, k) => <path key={`b-${a.id}`} className="muse-l10-wedge-bg" d={wedge(k, R)} />)}
      {areas.map((a, k) => { const rating = ratings.find((r) => r.areaId === a.id)?.rating; return rating ? <path key={a.id} className="muse-l10-wedge" d={wedge(k, R * rating / 10)} fill={`url(#l10-${a.id})`} style={{ "--i": k } as CSSProperties} /> : null; })}
      {areas.map((a, k) => { const mid = -90 + (k + .5) * 360 / n, [x, y] = pt(mid, R + 18).split(" "); return <text key={`t-${a.id}`} x={x} y={y} textAnchor="middle" dominantBaseline="central" className="muse-l10-wheel-icon">{areaIcon(a.label)}</text>; })}
      <circle className="muse-l10-hub" cx={C} cy={C} r="34" />
    </svg>
    <figcaption><b>{avg ?? "—"}</b><small>{avg === null ? "not rated" : "average"}</small></figcaption>
  </figure>;
}
/** Rating saves on its own; `onRated` makes sure the page it was made on is kept too. */
function Level10({ review, client, editing, onRated }: { review: Review; client: () => Client; editing: boolean; onRated: () => void }) {
  const period = ratedPeriod(review.period) ? review.period : "month";
  const [areas, setAreas] = useState<LifeArea[] | null>(null), [ratings, setRatings] = useState<LifeRating[]>([]), [error, setError] = useState(""), [manage, setManage] = useState(false);
  useEffect(() => { let live = true; Promise.all([readLifeAreas(client()), readRatings(client(), period, review.start)]).then(([a, r]) => { if (live) { setAreas(a); setRatings(r); } }).catch((e) => { if (live) setError(e instanceof Error ? e.message : "Level 10 Life couldn’t load."); }); return () => { live = false; }; }, [client, period, review.start]);
  async function rate(area: LifeArea, value: number | null, note?: string) {
    const cur = ratings.find((r) => r.areaId === area.id); setError("");
    try {
      if (value === null) { if (cur?.id) { await clearRating(client(), cur.id); setRatings((l) => l.filter((r) => r.areaId !== area.id)); } return; }
      const optimistic = { ...(cur ?? { areaId: area.id, note: "", revision: 0 }), rating: value, note: note ?? cur?.note ?? "" };
      setRatings((l) => [...l.filter((r) => r.areaId !== area.id), optimistic]);
      const saved = await saveRating(client(), period, review.start, review.end, optimistic); setRatings((l) => [...l.filter((r) => r.areaId !== area.id), saved]); onRated();
    } catch (e) { setError(e instanceof Error ? e.message : "That rating didn’t save."); }
  }
  async function editArea(a: LifeArea) { try { const s = await saveLifeArea(client(), a); setAreas((l) => l ? l.map((x) => x.id === s.id ? s : x) : l); } catch (e) { setError(e instanceof Error ? e.message : "That didn’t save."); } }
  if (error && !areas) return <p className="muse-reflections-alert" role="alert">{error}</p>;
  if (!areas) return <Nothing>Gathering your life areas…</Nothing>;
  const active = areas.filter((a) => !a.archived), rated = ratings.filter((r) => active.some((a) => a.id === r.areaId)), avg = rated.length ? Math.round(rated.reduce((n, r) => n + r.rating, 0) / rated.length * 10) / 10 : null;
  return <div className="muse-reflections-l10">
    <p className="muse-reflections-quiet">{rated.length ? `${rated.length} of ${active.length} areas rated · average ${avg}.` : editing ? "Tap a bar to rate each area from 1 to 10." : "No ratings for this period yet."} This {review.period}’s ratings stand on their own; they aren’t averaged from other periods.</p>
    <div className="muse-l10-layout"><LifeWheel areas={active} ratings={rated} avg={avg} />
    <ul className="muse-reflections-l10-grid">{active.map((a) => { const r = ratings.find((x) => x.areaId === a.id);
      return <li key={a.id} style={{ "--area": a.color } as CSSProperties} data-rated={r ? true : undefined}>
        <span className="muse-reflections-l10-icon" aria-hidden="true">{areaIcon(a.label)}</span>
        <span className="muse-reflections-l10-label">{a.label}</span>
        <span className="muse-reflections-l10-bar" role={editing ? "radiogroup" : "img"} aria-label={editing ? `Rate ${a.label}` : `${a.label}: ${r ? `${r.rating} of 10` : "not rated"}`}>
          {Array.from({ length: 10 }, (_, i) => editing
            ? <button key={i} type="button" role="radio" style={{ "--i": i } as CSSProperties} aria-checked={r?.rating === i + 1} aria-label={`${a.label} ${i + 1} of 10`} data-on={!!r && i < r.rating || undefined} onClick={() => void rate(a, r?.rating === i + 1 ? null : i + 1)} />
            : <i key={i} style={{ "--i": i } as CSSProperties} data-on={!!r && i < r.rating || undefined} />)}
        </span>
        <b className="muse-reflections-l10-value">{r ? r.rating : "—"}</b>
        {editing ? r && <input className="muse-reflections-input muse-reflections-l10-note" aria-label={`Note for ${a.label}`} maxLength={500} placeholder="A note (optional)" defaultValue={r.note} onBlur={(e) => { if (e.target.value !== r.note) void rate(a, r.rating, e.target.value); }} />
          : r?.note && <small className="muse-reflections-l10-note">{r.note}</small>}
      </li>; })}</ul></div>
    {error && <p className="muse-reflections-alert" role="alert">{error}</p>}
    {editing && <details className="muse-reflections-l10-manage" open={manage} onToggle={(e) => setManage((e.target as HTMLDetailsElement).open)}><summary>Rename or recolor areas</summary>
      <p className="muse-reflections-quiet">Renaming keeps each area’s history. Archiving hides an area from new ratings; past ratings stay.</p>
      {areas.map((a) => <AreaEditor key={a.id} area={a} onSave={editArea} />)}</details>}
  </div>;
}
function AreaEditor({ area, onSave }: { area: LifeArea; onSave: (a: LifeArea) => void }) {
  const [label, setLabel] = useState(area.label);
  return <div className="muse-reflections-row" data-archived={area.archived || undefined}>
    <input type="color" aria-label={`Color for ${area.label}`} value={area.color} onChange={(e) => onSave({ ...area, color: e.target.value })} />
    <input className="muse-reflections-input" aria-label={`Name for ${area.label}`} maxLength={40} value={label} onChange={(e) => setLabel(e.target.value)} onBlur={() => { if (label.trim() && label !== area.label) onSave({ ...area, label }); }} />
    <button type="button" className="muse-reflections-pill" onClick={() => onSave({ ...area, archived: !area.archived })}>{area.archived ? "Restore" : "Archive"}</button>
  </div>;
}
