"use client";
import Link from "next/link";
import { useMemo, useState, type ReactNode } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { MuseMark, type MuseMarkIcon, type MuseTone } from "@/components/design/MuseHeading";
import { MuseChoiceMenu } from "../../MuseChoiceMenu";
import { MuseIcon } from "../../MuseIcon";
import { MuseStar } from "../../MuseStar";
import { growthHref, storyHref } from "@/lib/envision";
import { knownYears } from "@/lib/aspirations/atlas";
import { intentionHeadline, intentionTheme, pageHasContent } from "@/lib/intentions/model";
import { intentionName, intentionRange, intentionTitle, quarterOf, type IntentionPeriod } from "@/lib/intentions/periods";
import { boardsInYear, dreamsInYear, reviewsInYear, weekNearlyOver, yearInMotion } from "@/lib/life-atlas/overview";
import { buildStory } from "@/lib/life-atlas/story";
import { level10Year, overallPoints } from "@/lib/reflections/level10";
import { reviewExcerpt, reviewHasWords } from "@/lib/reflections/model";
import { useLifeAtlas } from "../aspirations/useLifeAtlas";
import { Level10Insights } from "../aspirations/Level10Insights";
import { useVisionBoards } from "../vision/useVisionBoards";
import { StoryLine, YearLines } from "./Story";
import { yearInsights } from "@/lib/life-atlas/insights";
import { useAtlasYear } from "./useAtlasYear";
import "./Overview.css";

/**
 * Life Atlas → Overview: the year at a glance. This week's intention and reflection, how the year is moving, and a short
 * look back. Every number and line is read from the section that owns it; nothing is kept here.
 */
export function Overview({ today }: { today: string }) {
  const query = useSearchParams(), router = useRouter(), current = Number(today.slice(0, 4)), asked = Number(query?.get("year")), year = Number.isInteger(asked) && asked > 1900 && asked < 2200 ? asked : current;
  const a = useAtlasYear(year, today, true), atlas = useLifeAtlas(), vision = useVisionBoards(), [insights, setInsights] = useState<HTMLElement | null>(null);
  const motion = useMemo(() => yearInMotion(a.aspirations, atlas.priorities, year, a.progressOf), [a.aspirations, atlas.priorities, year, a.progressOf]);
  const ready = a.loaded && atlas.loaded, now = year === current, dreams = dreamsInYear(a.dreams, year), boards = boardsInYear(vision.boards, year), reflections = a.data ? reviewsInYear(a.data.reviews, year) : 0, areas = atlas.areas.filter((x) => !x.archived);
  const years = [...new Set([...knownYears(a.aspirations, atlas.priorities, atlas.plans, today), ...a.writtenYears, year])].sort((x, y) => y - x);
  const plan = atlas.plans.find((p) => p.year === year);
  const l10 = useMemo(() => { if (!a.data) return null; const y = level10Year(a.data.ratings, areas.map((x) => x.id), year); return { latest: y.latest, points: overallPoints(y, a.data.ratings, year) }; }, [a.data, areas, year]);

  // A few things the year is already saying, each leading to where it's explained in full.
  const said = useMemo(() => a.story ? yearInsights(a.story, intentionRange("year", `${year}-01-01`), { today, areas: atlas.areas, aspirations: motion.aspirations, progressOf: a.progressOf }).lines : [], [a.story, a.progressOf, atlas.areas, motion.aspirations, year, today]);
  const whole = storyHref("year", `${year}-01-01`), over = year < current, open = over ? "Open your year in review" : "See your year in motion";

  // Looking back: this month (or, in another year, the whole of it), newest first.
  const back = now ? intentionRange("month", today) : intentionRange("year", `${year}-01-01`);
  const recent = useMemo(() => a.story ? buildStory(a.story, { period: back.period, start: back.start, end: back.end < today ? back.end : today }) : [], [a.story, back.period, back.start, back.end, today]);
  const held = (k: string) => recent.filter((i) => i.kind === k).length, lived = [[held("reflection"), "reflection", "reflections"], [held("milestone") + held("aspiration"), "milestone", "milestones"], [held("experience"), "experience", "experiences"]] as const;

  const page = (p: IntentionPeriod, d: string) => a.data?.pages.find((x) => x.period === p && x.start === intentionRange(p, d).start && pageHasContent(x.sections)), review = (p: IntentionPeriod, d: string) => a.data?.reviews.find((x) => x.period === p && x.start === intentionRange(p, d).start && reviewHasWords(x));
  const week = intentionRange("week", today), weekPage = page("week", today), weekReview = review("week", today), theme = [page("month", today), page("quarter", today)].map((p) => p && { p, word: intentionTheme(p.sections) }).find((x) => x?.word);
  const nudge = !weekReview && weekNearlyOver(today, week.end), checks: [IntentionPeriod, string][] = now ? [["month", today], ["quarter", today], ["year", today]] : [["year", `${year}-01-01`], ...["01", "04", "07", "10"].map((m): [IntentionPeriod, string] => ["quarter", `${year}-${m}-01`])];
  const stats: [string, number, MuseMarkIcon, MuseTone, string][] = [["Life Areas", areas.length, "target", 2, "/envision?view=aspirations"], ["Aspirations", motion.aspirations.length, "sparkle", 4, `/envision?view=aspirations&year=${year}`], ["Visions", boards, "palette", 7, "/envision?view=vision-boards"], ["Bucket List", dreams.total, "map", 6, "/envision?view=bucket"], ["Reflections", reflections, "openbook", 5, storyHref("year", `${year}-01-01`)]];

  return <section className="muse-lifeyear-overview" aria-label="Overview">
    {(a.error || atlas.error) && <p role="alert" className="muse-lifeyear-alert">{a.error || atlas.error} <button type="button" className="text-button" onClick={a.retry}>Try again</button></p>}
    <section className="muse-lifeyear-hero" aria-labelledby="muse-lifeyear-year">
      <i className="muse-lifeyear-hero-art" aria-hidden="true" />
      <div className="muse-lifeyear-hero-top"><h2 id="muse-lifeyear-year">{year} in {over ? "Review" : "Motion"} <MuseStar size={20} /></h2><MuseChoiceMenu label="Year" valueLabel={String(year)} options={years.map((y) => ({ id: String(y), label: String(y), leading: <MuseIcon name="calendar" size={16} /> }))} selectedIds={[String(year)]} searchable={false} onSelect={(y) => router.replace(Number(y) === current ? "/envision" : `/envision?year=${y}`, { scroll: false })} /></div>
      <p className="muse-lifeyear-hero-text">{plan?.theme ? <q>{plan.theme}</q> : "Your aspirations, experiences, and progress."}</p>
      <Link className="muse-lifeyear-hero-open" href={whole}>{open}<MuseIcon name="arrow" size={15} /></Link>
      <ul aria-busy={!ready || undefined}>{stats.map(([label, n, icon, tone, href]) => <li key={label}><Link href={href}><span><MuseMark icon={icon} tone={tone} size="sm" /><b className="type-numeric">{ready ? n : "–"}</b></span><small>{label}</small></Link></li>)}</ul>
    </section>

    {!ready ? !a.error && <p role="status" className="muse-lifeyear-quiet">Opening your {year}…</p> : <>
      <Card title={now ? "This Week" : `Your ${year} check-ins`} aside={now ? intentionTitle(week).replace(/, \d{4}$/, "") : undefined}>
        {now && <div className="muse-lifeyear-week">
          <Row icon="seedling" tone={3} title="Making space for" text={weekPage ? intentionHeadline(weekPage.sections, 110) : "Set a small intention for the days ahead."} href={growthHref("intentions", "week", today, weekPage ? "open" : "new")} action={weekPage ? "View" : "Set"} />
          <Row icon="quill" tone={7} title={nudge ? "Your week is nearly over" : "Weekly reflection"} text={weekReview ? weekReview.title.trim() || reviewExcerpt(weekReview.modules, 110) : nudge ? "What worked? What surprised you? What will you carry forward?" : "Wins, lessons, and what’s next."} href={growthHref("reflections", "week", today, weekReview ? "open" : "new")} action={weekReview ? weekReview.status === "complete" ? "✓ Complete" : "Continue" : "Start"} done={weekReview?.status === "complete"} />
        </div>}
        {theme && now && <Link className="muse-lifeyear-theme" href={growthHref("intentions", theme.p.period, theme.p.start, "open")}><small>{intentionName(intentionRange(theme.p.period, theme.p.start))}’s theme</small><b>{theme.word}</b></Link>}
        <ul className="muse-lifeyear-checks" aria-label="Bigger check-ins">{checks.map(([p, d]) => { const r = intentionRange(p, d), i = page(p, d), v = review(p, d), name = p === "quarter" ? `Q${quarterOf(d)}` : intentionName(r);
          return <li key={`${p}${r.start}`}><b>{name}</b><Link data-done={!!i || undefined} href={growthHref("intentions", p, r.start, i ? "open" : undefined)} aria-label={`${name} intention${i ? ", set" : ""}`}>{i && <MuseIcon name="check" size={13} />}Intention</Link><Link data-done={!!v || undefined} href={growthHref("reflections", p, r.start, v ? "open" : undefined)} aria-label={`${name} reflection${v ? ", written" : ""}`}>{v && <MuseIcon name="check" size={13} />}Reflection</Link></li>; })}</ul>
      </Card>

      <Card title={over ? "What grew" : "Growing this year"} aside={motion.percent === null ? undefined : <><b className="type-numeric">{motion.percent}%</b> overall</>}>
        {motion.percent !== null && <div className="muse-lifeyear-bar" role="img" aria-label={`${motion.percent}% overall, the average of ${motion.measured} ${motion.measured === 1 ? "aspiration" : "aspirations"}`}><i style={{ width: `${motion.percent}%` }} /></div>}
        <div className="muse-lifeyear-motion">
          {motion.aspirations.length ? <Link className="muse-lifeyear-steps" href={`/envision?view=aspirations&year=${year}`}><span data-s="done"><i><MuseIcon name="check" size={12} /></i><b className="type-numeric">{motion.milestones.done}</b> {motion.milestones.done === 1 ? "milestone" : "milestones"} done</span><span data-s="now"><i /><b className="type-numeric">{motion.milestones.inProgress}</b> in progress</span><span><i /><b className="type-numeric">{motion.milestones.upcoming}</b> upcoming</span></Link>
            : <Link className="muse-lifeyear-steps" data-empty href={`/envision?view=aspirations&year=${year}`}><b>No aspirations for {year} yet</b><span>Choose what you want this year to grow. <MuseIcon name="arrow" size={13} /></span></Link>}
          <button type="button" className="muse-lifeyear-l10" onClick={(e) => setInsights(e.currentTarget)}>{l10?.latest ? <><small>Level 10 Life</small><Trend points={l10.points} /><span><b className="type-numeric">{l10.latest.average}</b> latest average</span></> : <><small>Level 10 Life</small><b>How is each area feeling?</b><span>Your ratings draw a line here.</span></>}</button>
        </div>
        <div className="muse-lifeyear-doors">
          <Door icon="palette" tone={4} title={plan?.vision_board_name || (boards ? `${boards} ${boards === 1 ? "Vision" : "Visions"} for ${year}` : "Vision board")} text={boards || plan?.vision_board_id ? "See what you’re calling in." : "Picture the year you want."} href={plan?.vision_board_id ? `/envision?view=vision-boards&board=${plan.vision_board_id}` : "/envision?view=vision-boards"} />
          {a.space !== undefined && <Door icon="gem" tone={2} title={a.space?.title ?? "The Year Ahead Space"} text={a.space ? "Wishes, ins and outs, travel and weekly wins." : `Optional: a notebook for ${year}’s wishes and plans.`} href={a.space ? `/spaces?list=${a.space.id}` : `/spaces?new=year-ahead&year=${year}`} />}
        </div>
      </Card>

      <Card title="Looking Back" aside={<Link href={whole}>Your year in {over ? "review" : "motion"}<MuseIcon name="chevron" size={14} /></Link>}>
        {said.length > 0 && <YearLines lines={said} href={whole} most={3} />}
        <p className="muse-lifeyear-lived">{now ? "This month" : `In ${year}`}: {lived.map(([n, one, many], i) => <span key={one}>{i > 0 && " · "}<b className="type-numeric">{n}</b> {n === 1 ? one : many}</span>)}</p>
        {recent.length ? <ol className="muse-story-list">{recent.slice(0, 3).map((i) => <StoryLine key={i.id} item={i} />)}</ol> : <p className="muse-lifeyear-quiet">What you write, finish and live this {back.period} gathers here on its own.</p>}
        <nav aria-label="Your history"><Link href={growthHref("intentions")}>Past intentions</Link><Link href={growthHref("reflections")}>Past reflections</Link></nav>
      </Card>
    </>}
    {insights && <Level10Insights initialYear={Math.min(year, current)} today={today} areas={atlas.areas} returnFocus={insights} onClose={() => setInsights(null)} />}
  </section>;
}

function Card({ title, aside, children }: { title: string; aside?: ReactNode; children: ReactNode }) {
  return <section className="muse-lifeyear-card" aria-label={title}><header><h3>{title}</h3>{aside && <div>{aside}</div>}</header>{children}</section>;
}
function Row({ icon, tone, title, text, href, action, done }: { icon: MuseMarkIcon; tone: MuseTone; title: string; text: string; href: string; action: string; done?: boolean }) {
  return <Link className="muse-lifeyear-row" href={href}><MuseMark icon={icon} tone={tone} size="md" /><span><b>{title}</b><small>{text}</small></span><em data-done={done || undefined}>{action}</em></Link>;
}
function Door({ icon, tone, title, text, href }: { icon: MuseMarkIcon; tone: MuseTone; title: string; text: string; href: string }) {
  return <Link className="muse-lifeyear-door" href={href}><MuseMark icon={icon} tone={tone} size="md" /><span><b>{title}</b><small>{text}</small></span></Link>;
}
/** The year's Level 10 average on its real 1–10 scale. One rating is a single star; the words beside it say the number. */
function Trend({ points }: { points: { at: number; value: number }[] }) {
  const from = points[0].at, span = points[points.length - 1].at - from, x = (p: { at: number }) => span ? (p.at - from) / span * 100 : 50, y = (v: number) => 92 - (v - 1) / 9 * 84;
  return <span className="muse-lifeyear-trend" aria-hidden="true"><svg viewBox="0 0 100 100" preserveAspectRatio="none"><path d={points.map((p, i) => `${i ? "L" : "M"}${x(p).toFixed(1)} ${y(p.value).toFixed(1)}`).join("")} /></svg><i style={{ left: `${x(points[points.length - 1])}%`, top: `${y(points[points.length - 1].value)}%` }} /></span>;
}
