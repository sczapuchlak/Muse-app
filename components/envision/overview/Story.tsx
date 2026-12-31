"use client";
import Link from "next/link";
import { useMemo, useState, type ReactNode } from "react";
import { MuseMark, type MuseMarkIcon, type MuseTone } from "@/components/design/MuseHeading";
import { MuseIcon } from "../../MuseIcon";
import { MuseStar } from "../../MuseStar";
import { PeriodNav } from "../../planner/growth/PeriodNav";
import { usePeriod } from "../../planner/growth/usePeriod";
import { aspirationHref, growthHref } from "@/lib/envision";
import { intentionDetail, intentionHeadline, pageHasContent } from "@/lib/intentions/model";
import { intentionName, intentionTitle, type IntentionRange } from "@/lib/intentions/periods";
import { repeatWhere, yearInsights, type Insights, type Line, type Quote, type Repeat, type Source } from "@/lib/life-atlas/insights";
import { yearInMotion } from "@/lib/life-atlas/overview";
import { homeYear, storyChapters, storyCounts, storyKind, type StoryItem, type StoryKind, type StorySources } from "@/lib/life-atlas/story";
import { reviewExcerpt, reviewHasWords } from "@/lib/reflections/model";
import { useLifeAtlas } from "../aspirations/useLifeAtlas";
import { useAtlasYear } from "./useAtlasYear";
import { Themes } from "./Themes";
import { YearRatings } from "./YearRatings";
import "./Overview.css";
import "./Story.css";

/** One line of the story. The whole line opens the record it came from. */
export function StoryLine({ item: i }: { item: StoryItem }) {
  const k = storyKind(i.kind);
  return <li className="muse-story-line" data-kind={i.kind}><Link href={i.href}><MuseMark icon={k.glyph as MuseMarkIcon} tone={k.tone as MuseTone} size="sm" />
    <span><small>{k.one.replace(/^./, (c) => c.toUpperCase())} · {i.when}</small><b>{i.title}</b>{i.text && <q>{i.text}</q>}{i.notes && <dl>{i.notes.map((n) => <div key={n.label}><dt>{n.label}</dt><dd>{n.text}</dd></div>)}</dl>}{i.meta && <em>{i.meta}</em>}</span>
    <MuseIcon name="chevron" size={16} /></Link></li>;
}

/** What you meant beside what happened, for the period itself: your own words from both pages, or a way to write them. */
function Pair({ range, src, today }: { range: IntentionRange; src: StorySources; today: string }) {
  const page = src.pages.find((p) => p.period === range.period && p.start === range.start && pageHasContent(p.sections)), review = src.reviews.find((r) => r.period === range.period && r.start === range.start && reviewHasWords(r)), ahead = range.start > today;
  const meant = page && [intentionHeadline(page.sections, 140), intentionDetail(page.sections, 180)], felt = review && [review.title.trim() || reviewExcerpt(review.modules, 140), review.title.trim() ? reviewExcerpt(review.modules, 180) : ""];
  return <div className="muse-story-pair">
    <Link href={growthHref("intentions", range.period, range.start, page ? "open" : "new")} data-empty={!page || undefined}><small>What you intended</small>{meant ? <><b>{meant[0]}</b>{meant[1] && <span>{meant[1]}</span>}</> : <b>{ahead ? `Set an intention for ${intentionName(range)}` : "No intention was set"}<MuseIcon name="plus" size={15} /></b>}</Link>
    <Link href={growthHref("reflections", range.period, range.start, review ? "open" : "new")} data-empty={!review || undefined}><small>How it turned out</small>{felt ? <><b>{felt[0]}</b>{felt[1] && <span>{felt[1]}</span>}</> : <b>{ahead ? "Still to come" : `Reflect on ${intentionName(range)}`}{!ahead && <MuseIcon name="plus" size={15} />}</b>}</Link>
  </div>;
}

const spots: Record<Line["id"], string> = { focus: "year-focus", done: "year-done", areas: "year-felt", learned: "year-learned", toward: "year-toward" };
/** The year in a few sentences, each one leading to the records behind it. */
export function YearLines({ lines, href, most = 5 }: { lines: Line[]; href?: string; most?: number }) {
  return <ul className="muse-year-lines">{lines.slice(0, most).map((l) => <li key={l.id}>{href ? <Link href={`${href}#${spots[l.id]}`}>{l.text}<MuseIcon name="chevron" size={14} /></Link> : <a href={`#${spots[l.id]}`}>{l.text}<MuseIcon name="chevron" size={14} /></a>}</li>)}</ul>;
}

/**
 * Your Year in Motion, or in Review once a year is over (Life Atlas): what a month, quarter or year adds up to, from the
 * records other sections own. Plain counting and dates; every sentence, repeat and line opens what it was read from. The one
 * part that uses AI is Themes, which runs only when asked and says so.
 */
export function Story({ date, today, onDate, requestedPeriod }: { date: string; today: string; onDate: (d: string) => void; requestedPeriod?: string | null }) {
  const s = usePeriod({ storageKey: "muse.year.period", fallback: "year", date, today, onDate, requestedPeriod }), range = s.range ?? { period: "year" as const, start: `${today.slice(0, 4)}-01-01`, end: `${today.slice(0, 4)}-12-31` };
  const year = homeYear(range.period, range.start), a = useAtlasYear(year, today), atlas = useLifeAtlas(), name = intentionTitle(range), { period, start, end } = range;
  const found = useMemo(() => a.story ? yearInsights(a.story, { period, start, end }, { today, areas: atlas.areas, aspirations: yearInMotion(a.aspirations, atlas.priorities, year, a.progressOf).aspirations, progressOf: a.progressOf }) : null, [a.story, a.aspirations, a.progressOf, atlas.areas, atlas.priorities, period, start, end, year, today]);
  const error = a.error || atlas.error;
  return <section className="muse-growth muse-story" aria-label={name}>
    <PeriodNav state={s} today={today} label="Year" />
    {error && <p role="alert" className="muse-lifeyear-alert">{error} <button type="button" className="text-button" onClick={a.retry}>Try again</button></p>}
    {!a.loaded || !atlas.loaded || !a.story || !found ? !error && <p role="status" className="muse-lifeyear-quiet">Gathering {name}…</p> : <Body key={`${period}${start}`} found={found} range={range} src={a.story} areas={atlas.areas} today={today} name={name} />}
  </section>;
}

function Body({ found: f, range, src, areas, today, name }: { found: Insights; range: IntentionRange; src: StorySources; areas: ReturnType<typeof useLifeAtlas>["areas"]; today: string; name: string }) {
  const live = range.end >= today, empty = !f.story.length && !f.ratings.length;
  return <>
    {f.lines.length > 0 && <YearLines lines={f.lines} />}
    {empty && <p className="muse-lifeyear-quiet">{range.start > today ? `${name} hasn’t been written yet.` : `Nothing was saved in ${name}. Intentions, reflections, ratings, finished milestones and lived experiences gather here on their own.`}</p>}
    <Part id="year-focus" title={live ? "What you’re focusing on" : "What you focused on"}><Pair range={range} src={src} today={today} />{f.focus.length > 0 && <Focus f={f} by={range.period === "month" ? "week" : "month"} />}</Part>
    {f.repeats.length > 0 && <Part id="year-repeats" title="What keeps coming up" note="Counted when you use the same words or link the same record. Similar ideas in different words aren’t matched."><Repeats list={f.repeats} dots={range.period === "year" || range.period === "quarter"} /></Part>}
    {!empty && range.start <= today && <Themes range={range} src={src} name={name} />}
    {f.ratings.length > 0 && f.areas.length > 0 ? <Part id="year-felt" title={live ? "How life is feeling" : "How life felt"}><YearRatings insights={f} range={range} ratings={src.ratings} areas={areas} today={today} /></Part>
      : !empty && range.start <= today && <Part id="year-felt" title="How life felt"><p className="muse-lifeyear-quiet">No Life Areas were rated in {name}. <Link href={growthHref("reflections", range.period === "quarter" ? "week" : range.period, range.period === "quarter" ? today : range.start, "new")}>Rate them in a reflection</Link> and their lines are drawn here.</p></Part>}
    <div className="muse-year-two">
      {f.done.length > 0 && <Part id="year-done" title="Finished and lived"><More items={f.done.map((i) => <StoryLine key={i.id} item={i} />)} most={5} className="muse-story-list" noun="moments" /></Part>}
      {f.toward.length > 0 && <Part id="year-toward" title={live ? "Still working toward" : "Still open"}><More most={5} noun="aspirations" className="muse-year-toward" items={f.toward.map((t) => <li key={t.aspiration.id}><Link href={aspirationHref(t.aspiration.id)}><b>{t.aspiration.title}</b>{t.percent !== null && <em className="type-numeric">{Math.round(t.percent)}%</em>}{t.percent !== null && <span className="muse-lifeyear-bar" aria-hidden="true"><i style={{ width: `${t.percent}%` }} /></span>}<small>{t.next ? `Next: ${t.next}${t.left > 1 ? ` · ${t.left} milestones to go` : ""}` : "No open milestones"}</small></Link></li>)} /></Part>}
    </div>
    <div className="muse-year-two">
      {f.learned.length + f.wins.length > 0 && <Part id="year-learned" title="What you learned"><Quotes list={f.learned.length ? f.learned : f.wins} />{f.learned.length > 0 && f.wins.length > 0 && <><h4>Wins you named</h4><Quotes list={f.wins} most={3} /></>}</Part>}
      {f.carried.length > 0 && <Part id="year-carried" title="Carried forward"><More most={4} noun="lines" className="muse-year-quotes" items={f.carried.map((c) => <li key={c.id}><Link href={c.from.href}><q>{c.text}</q><small>{c.from.when}</small></Link>{c.next && <Link className="muse-year-next" href={c.next.href}><MuseIcon name="arrow" size={13} /><span>{c.kept ? "Named again in" : "What came next:"} {c.next.when}{!c.kept && <b>{c.next.text}</b>}</span></Link>}</li>)} /></Part>}
    </div>
    {f.story.length > 0 && <Part id="year-all" title={`Everything from ${name}`}><Timeline items={f.story} range={range} name={name} /></Part>}
  </>;
}

function Part({ id, title, note, children }: { id: string; title: string; note?: string; children: ReactNode }) {
  return <section id={id} className="muse-year-part" aria-labelledby={`${id}-t`}><h3 id={`${id}-t`}>{title}</h3>{note && <p className="muse-year-note">{note}</p>}{children}</section>;
}
/** A list that opens short. */
function More({ items, most, noun, className }: { items: ReactNode[]; most: number; noun: string; className: string }) {
  const [all, setAll] = useState(false);
  return <><ul className={className}>{all ? items : items.slice(0, most)}</ul>{items.length > most && <button type="button" className="text-button" onClick={() => setAll(!all)}>{all ? "Show fewer" : `Show all ${items.length} ${noun}`}</button>}</>;
}
const Quotes = ({ list, most = 4 }: { list: Quote[]; most?: number }) => <More most={most} noun="lines" className="muse-year-quotes" items={list.map((q) => <li key={q.id}><Link href={q.from.href}><q>{q.text}</q><small>{q.from.when}</small></Link></li>)} />;

const plain = (s: Source) => <Link href={s.href}>{s.text}</Link>;
/** How the focus moved: each month (or week) in its own words. A month with only weekly intentions shows those. */
function Focus({ f, by }: { f: Insights; by: string }) {
  return <ol className="muse-year-focus" aria-label={`Focus by ${by}`}>{f.focus.map((x) => <li key={x.key}><h4>{x.label}</h4><div>{x.own ? plain(x.own) : x.weeks.length === 1 ? plain(x.weeks[0]) : x.weeks.length ? <details><summary>{x.weeks[x.weeks.length - 1].text}<small>{x.weeks.length} weekly {x.weeks.length === 1 ? "intention" : "intentions"}</small></summary><ul>{x.weeks.map((w) => <li key={w.id}><small>{w.when.replace(/, \d{4}$/, "")}</small>{plain(w)}</li>)}</ul></details> : <span>No intention set</span>}{x.felt && <Link className="muse-year-felt" href={x.felt.href}><small>Looking back</small>{x.felt.text}</Link>}</div></li>)}</ol>;
}
const letters = "JFMAMJJASOND";
function Repeats({ list, dots }: { list: Repeat[]; dots: boolean }) {
  return <More most={6} noun="repeats" className="muse-year-repeats" items={list.map((r) => <li key={r.key}><details><summary><span><b>{r.label}</b><small>{r.times} times · {repeatWhere(r)}</small></span>{dots && r.months.length > 0 && <i className="muse-year-dots" role="img" aria-label={`In ${r.months.length} ${r.months.length === 1 ? "month" : "months"}`}>{[...letters].map((l, k) => <i key={k} data-on={r.months.includes(k + 1) || undefined}>{l}</i>)}</i>}<MuseIcon name="chevron" size={15} /></summary><ul>{r.sources.map((s) => <li key={s.id}><Link href={s.href}><b>{s.when}</b><small>{s.text}</small></Link></li>)}</ul></details></li>)} />;
}
function Timeline({ items, range, name }: { items: StoryItem[]; range: IntentionRange; name: string }) {
  const [only, setOnly] = useState<StoryKind | null>(null), [all, setAll] = useState(false), counts = storyCounts(items), picked = items.filter((i) => !only || i.kind === only), shown = all ? picked : picked.slice(0, 8);
  return <>
    {counts.length > 1 && <div className="muse-story-counts" role="group" aria-label={`What ${name} held`}>{counts.map((c) => <button key={c.id} type="button" aria-pressed={only === c.id} onClick={() => setOnly(only === c.id ? null : c.id)}><b className="type-numeric">{c.count}</b> {c.count === 1 ? c.one : c.many}</button>)}</div>}
    {storyChapters(shown, range.period).map((c) => <section key={c.key} className="muse-story-chapter" aria-label={c.label || name}>{c.label && <h4>{c.label} <MuseStar size={13} /></h4>}<ol>{c.items.map((i) => <StoryLine key={i.id} item={i} />)}</ol></section>)}
    {picked.length > 8 && <button type="button" className="text-button" onClick={() => setAll(!all)}>{all ? "Show fewer" : `Show all ${picked.length}`}</button>}
  </>;
}
