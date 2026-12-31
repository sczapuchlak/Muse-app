"use client";
import Link from "next/link";
import { useMemo, useState } from "react";
import { MuseMark, type MuseMarkIcon, type MuseTone } from "@/components/design/MuseHeading";
import { MuseIcon } from "../../MuseIcon";
import { MuseStar } from "../../MuseStar";
import { PeriodNav } from "../../planner/growth/PeriodNav";
import { usePeriod } from "../../planner/growth/usePeriod";
import { growthHref } from "@/lib/envision";
import { intentionDetail, intentionHeadline, pageHasContent } from "@/lib/intentions/model";
import { intentionName, intentionTitle, type IntentionRange } from "@/lib/intentions/periods";
import { buildStory, homeYear, storyChapters, storyCounts, storyKind, type StoryItem, type StoryKind, type StorySources } from "@/lib/life-atlas/story";
import { reviewExcerpt, reviewHasWords } from "@/lib/reflections/model";
import { useAtlasYear } from "./useAtlasYear";
import "./Overview.css";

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

/** Your Story (Life Atlas): a period read back from what you wrote and did, newest first. Every line opens its own record. */
export function Story({ date, today, onDate, requestedPeriod }: { date: string; today: string; onDate: (d: string) => void; requestedPeriod?: string | null }) {
  const s = usePeriod({ storageKey: "muse.story.period", fallback: "month", date, today, onDate, requestedPeriod }), range = s.range ?? { period: "month" as const, start: today, end: today };
  const year = homeYear(range.period, range.start), a = useAtlasYear(year, today), [only, setOnly] = useState<StoryKind | null>(null);
  const items = useMemo(() => a.story ? buildStory(a.story, { period: range.period, start: range.start, end: range.end }) : [], [a.story, range.period, range.start, range.end]), counts = storyCounts(items), kind = counts.some((c) => c.id === only) ? only : null;
  // The period's own two pages lead, so they aren't repeated below.
  const own = new Set(items.filter((i) => i.href === growthHref("intentions", range.period, range.start, "open") || i.href === growthHref("reflections", range.period, range.start, "open")).map((i) => i.id));
  const chapters = storyChapters(items.filter((i) => kind ? i.kind === kind : !own.has(i.id)), range.period), name = intentionTitle(range);
  return <section className="muse-growth muse-story" aria-label="Your Story">
    <PeriodNav state={s} today={today} label="Story" />
    {a.error && <p role="alert" className="muse-atlas-alert">{a.error} <button type="button" className="text-button" onClick={a.retry}>Try again</button></p>}
    {!a.loaded || !a.story ? !a.error && <p role="status" className="muse-atlas-quiet">Gathering {name}…</p> : <>
      <Pair range={range} src={a.story} today={today} />
      {counts.length > 0 && <div className="muse-story-counts" role="group" aria-label={`What ${name} held`}>{counts.map((c) => <button key={c.id} type="button" aria-pressed={kind === c.id} onClick={() => setOnly(kind === c.id ? null : c.id)}><b className="type-numeric">{c.count}</b> {c.count === 1 ? c.one : c.many}</button>)}</div>}
      {chapters.length ? chapters.map((c) => <section key={c.key} className="muse-story-chapter" aria-label={c.label || name}>{c.label && <h3>{c.label} <MuseStar size={13} /></h3>}<ol>{c.items.map((i) => <StoryLine key={i.id} item={i} />)}</ol></section>)
        : <p className="muse-atlas-quiet">{range.start > today ? `${name} hasn’t been written yet.` : items.length ? "Finished milestones, lived experiences and shorter check-ins from this time will join these two." : `Nothing was saved in ${name}. Intentions, reflections, finished milestones and lived experiences gather here on their own.`}</p>}
    </>}
  </section>;
}
