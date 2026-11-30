"use client";
import { useEffect, useRef, useState } from "react";
import { MuseHeading, MuseMark, type MuseMarkIcon, type MuseTone } from "@/components/design/MuseHeading";
import { MuseSearch } from "@/components/design/MuseSearch";
import { MuseIcon } from "@/components/MuseIcon";
import { MuseChoiceMenu } from "@/components/MuseChoiceMenu";
import { GlassPopover } from "@/components/GlassPopover";
import { accentStyle } from "@/lib/appearance-values";
import { formatMoney } from "@/lib/money";
import { amountText, board, boardSorts, comingSoon, dueWords, groups, groupTotal, overview, rowPicture, sortBoard, type BoardRow, type BoardSort, type ComingRow, type Group } from "@/lib/recurring-board";
import { annualizedCents, filterRecurring, nextRecurringDate, recurringSummary, type RecurringPayment } from "@/lib/recurring";
import { useMoney } from "../MoneyStore";
import { MoneyNumeral, Paged } from "../MoneyHero";
import type { MoneyOpen } from "../MoneyEditors";
import { RecurringRow } from "./RecurringRow";
import { SubscriptionAudit } from "./SubscriptionAudit";
import { useOccurrence } from "./useOccurrence";
import "./RecurringBoard.css";

export const shortDay = (d: string, o: Intl.DateTimeFormatOptions = { month: "short", day: "numeric" }) => new Intl.DateTimeFormat("en-US", { ...o, timeZone: "UTC" }).format(new Date(`${d}T12:00:00Z`));
/** The row's picture: its name says what it is; a colour per category keeps one category's rows together. */
export function RowMark({ item }: { item: RecurringPayment }) {
  const { state } = useMoney(), index = state.categories.findIndex((c) => c.id === item.categoryId), category = state.categories[index];
  return <MuseMark icon={(rowPicture(item.name) ?? category?.icon ?? "repeat") as MuseMarkIcon} tone={((index < 0 ? 7 : index) % 8 + 1) as MuseTone} size="sm" className="muse-rec-mark" />;
}

/** One line of what needs attention next. Three at a time; the rest page. */
function ComingSoon({ today, onOpen, onAll }: { today: string; onOpen: MoneyOpen; onAll: () => void }) {
  const { state } = useMoney(), rows = comingSoon(state, today), [page, setPage] = useState(0), SIZE = 3, pages = Math.max(1, Math.ceil(rows.length / SIZE)), p = Math.min(page, pages - 1), shown = rows.slice(p * SIZE, p * SIZE + SIZE);
  const asking = rows.filter((r) => r.state !== "paid" && r.date < today).length, next = state.recurring.flatMap((item) => { const date = nextRecurringDate(item, today); return date ? [{ item, date }] : []; }).sort((a, b) => a.date.localeCompare(b.date))[0];
  return <section className="muse-money-panel muse-rec-coming" aria-label="Coming up soon">
    <MuseHeading icon="bell" tone={2} title="Coming up soon" description={asking ? `${asking} to check · next 7 days` : "Next 7 days"} />
    {rows.length ? <ul style={{ "--slots": Math.min(SIZE, rows.length) } as React.CSSProperties}>{shown.map((row) => <ComingItem key={`${row.item.id}@${row.date}`} row={row} today={today} onOpen={onOpen} />)}</ul>
      : <p className="muse-rec-coming-empty">Nothing due in the next seven days.{next && <> Next is <strong>{next.item.name}</strong>, {shortDay(next.date, { weekday: "short", month: "short", day: "numeric" })}.</>}</p>}
    <div className="muse-rec-coming-end">
      {pages > 1 && <span className="muse-entry-carousel-arrows"><button type="button" aria-label="Previous upcoming payments" disabled={p === 0} onClick={() => setPage(p - 1)}><MuseIcon name="chevron" size={14} /></button><button type="button" aria-label="Next upcoming payments" disabled={p === pages - 1} onClick={() => setPage(p + 1)}><MuseIcon name="chevron" size={14} /></button></span>}
      {rows.length > 0 && <button type="button" className="text-button" onClick={onAll}>View all</button>}
    </div>
  </section>;
}
function ComingItem({ row, today, onOpen }: { row: ComingRow; today: string; onOpen: MoneyOpen }) {
  const { setPaid, covered, spark } = useOccurrence(row.item, row.date), words = dueWords(row.state, row.date, today);
  return <li data-state={row.state}>
    <RowMark item={row.item} />
    <button type="button" className="muse-rec-coming-name" onClick={(e) => onOpen({ kind: "recurring", initial: row.item, anchor: e.currentTarget })}><strong>{row.item.name}</strong><small>{words}</small><time dateTime={row.date}>{shortDay(row.date)}</time></button>
    <span className="muse-rec-coming-amount">{amountText(row.occurrence.amountCents || row.item.amountCents, row.estimated && row.state !== "paid" && (row.occurrence.amountCents || undefined) === row.item.amountCents)}</span>
    {row.state === "paid" ? <button type="button" className="muse-rec-paid" disabled={covered} title={covered ? "Recorded payments cover it" : "Undo paid"} aria-label={covered ? `${row.item.name} paid` : `Undo paid for ${row.item.name}, ${shortDay(row.date)}`} onClick={() => setPaid(false)}><MuseIcon name="check" size={13} />Paid</button>
      : <button type="button" className="muse-button muse-rec-mark-paid muse-feedback-anchor" aria-label={`Mark ${row.item.name} paid for ${shortDay(row.date)}`} onClick={() => setPaid(true)}>Mark paid{spark}</button>}
  </li>;
}

function Summary({ today }: { today: string }) {
  const { state } = useMoney(), o = overview(state, today), est = (b: boolean) => b ? "≈ " : "";
  const unknown = (n: number) => n ? ` · ${n} without an amount` : "";
  const tiles: { id: string; icon: MuseMarkIcon; tone: MuseTone; label: string; cents?: number; text?: string; pre?: string; note: string }[] = [
    { id: "month", icon: "calendar", tone: 1, label: "Monthly equivalent", cents: o.monthlyCents, pre: "≈ ", note: `${o.active} active${unknown(o.unknown)}` },
    { id: "week", icon: "clock", tone: 2, label: "Due next 7 days", cents: o.week.cents, pre: est(o.week.estimated), note: `${o.week.count ? `${o.week.paid} of ${o.week.count} paid` : "nothing expected"}${unknown(o.week.unknown)}` },
    { id: "paid", icon: "checkmark", tone: 3, label: "Paid this month", cents: o.paid.cents, note: o.paid.due ? `${o.paid.count} of ${o.paid.due} due in ${shortDay(today, { month: "long" })}${o.paid.unknown ? ` · ${o.paid.unknown} without an amount` : ""}` : "nothing due this month" },
    { id: "subs", icon: "repeat", tone: 5, label: "Subscriptions", text: `${o.subscriptions.active} active`, note: [`≈ ${formatMoney(o.subscriptions.monthlyCents)}/mo`, o.subscriptions.paused ? `${o.subscriptions.paused} paused` : "", o.subscriptions.review ? `${o.subscriptions.review} to review` : ""].filter(Boolean).join(" · ") },
  ];
  return <dl className="muse-rec-summary">{tiles.map((t) => <div className="muse-money-panel" key={t.id}><MuseMark icon={t.icon} tone={t.tone} size="md" /><span><dt>{t.label}</dt><dd>{t.text ?? <>{t.pre && <small aria-hidden="true">{t.pre}</small>}<MoneyNumeral cents={t.cents!} /></>}</dd><small>{t.note}</small></span></div>)}</dl>;
}

function Counted({ today }: { today: string }) {
  const { state } = useMoney(), o = overview(state, today), more = recurringSummary(state.recurring, today), est = (b: boolean) => b ? "≈ " : "";
  return <details className="muse-money-footnote muse-rec-footnote"><summary>How these are counted</summary>Monthly equivalent spreads every active schedule over a month (annualized ≈ {formatMoney(more.annualized)}; known monthly bills {formatMoney(more.monthlyBilled)}; {more.estimated} variable estimates). Due next 7 days is expected, today through {shortDay(new Date(Date.parse(`${today}T12:00:00Z`) + 6 * 864e5).toISOString().slice(0, 10))}; the next 30 days expect {est(o.thirty.estimated)}{formatMoney(o.thirty.cents)}. Paid this month counts only dates you marked paid or that recorded payments cover. None of these is recorded spending.</details>;
}

const kinds = [{ id: "all", label: "All" }, { id: "bill", label: "Bills" }, { id: "subscription", label: "Subscriptions" }] as const;
const PAGE = 10, GROUPS_KEY = "muse.money.recurringGroups", SORT_KEY = "muse.money.recurringSort";
const groupInk: Record<Group, string> = { "Due soon": "var(--chart-2)", "Later this month": "var(--chart-1)", "Next month": "var(--chart-5)", Later: "var(--chart-3)", Paused: "var(--chart-4)", Ended: "var(--text-muted)" };
const openByDefault: Group[] = ["Due soon", "Later this month", "Next month"];

function Rows({ rows, label, today, onOpen }: { rows: BoardRow[]; label: string; today: string; onOpen: MoneyOpen }) {
  const [page, setPage] = useState(0), pages = Math.max(1, Math.ceil(rows.length / PAGE)), p = Math.min(page, pages - 1);
  return <>{rows.slice(p * PAGE, p * PAGE + PAGE).map((row) => <RecurringRow key={row.item.id} row={row} today={today} onOpen={onOpen} />)}
    {pages > 1 && <div className="muse-entry-carousel-bar muse-rec-pager"><span className="muse-entry-carousel-where"><small>{p * PAGE + 1}–{Math.min(rows.length, p * PAGE + PAGE)} of {rows.length}</small></span><span className="muse-entry-carousel-arrows"><button type="button" aria-label={`Previous ${label}`} disabled={p === 0} onClick={() => setPage(p - 1)}><MuseIcon name="chevron" size={14} /></button><button type="button" aria-label={`Next ${label}`} disabled={p === pages - 1} onClick={() => setPage(p + 1)}><MuseIcon name="chevron" size={14} /></button></span></div>}</>;
}

export function MoneyRecurring({ today, onOpen }: { today: string; onOpen: MoneyOpen }) {
  const { state, status: money } = useMoney(), [kind, setKind] = useState<string>("all"), [frequency, setFrequency] = useState("all"), [search, setSearch] = useState(""), [category, setCategory] = useState(""), [method, setMethod] = useState(""), [source, setSource] = useState(""), [status, setStatus] = useState(""), [autopay, setAutopay] = useState(""), [open, setOpen] = useState(false), [sort, setSort] = useState<BoardSort | "grouped">("grouped"), [toggled, setToggled] = useState<Partial<Record<Group, boolean>>>({});
  const anchor = useRef<HTMLButtonElement>(null), table = useRef<HTMLElement>(null);
  // Sort and open groups are remembered on this device; filters reset with the page.
  useEffect(() => { const t = window.setTimeout(() => { try { const s = window.localStorage.getItem(SORT_KEY); if (boardSorts.some((x) => x.id === s)) setSort(s as BoardSort); const g = JSON.parse(window.localStorage.getItem(GROUPS_KEY) ?? "{}"); if (g && typeof g === "object") setToggled(g); } catch { /* defaults */ } }, 0); return () => window.clearTimeout(t); }, []);
  const keep = (key: string, value: string) => { try { window.localStorage.setItem(key, value); } catch { /* this device only */ } };
  const rows = board(state, today), unsorted = rows.filter((r) => !r.kind && r.item.status !== "cancelled").length;
  const ids = new Set(filterRecurring(state.recurring, { frequency, search, category, method, source, status }).map((i) => i.id));
  const shown = rows.filter((r) => ids.has(r.item.id) && (kind === "all" || (kind === "unsorted" ? !r.kind && r.item.status !== "cancelled" : r.kind === kind)) && (!autopay || (autopay === "yes") === !!r.item.autopay));
  const filterCount = [category, method, source, status, autopay, frequency === "all" ? "" : frequency].filter(Boolean).length, narrowed = !!filterCount || !!search.trim() || kind !== "all";
  const isOpen = (g: Group) => toggled[g] ?? (narrowed || openByDefault.includes(g));
  const toggle = (g: Group) => setToggled((old) => { const next = { ...old, [g]: !isOpen(g) }; keep(GROUPS_KEY, JSON.stringify(next)); return next; });
  const viewAll = () => { setKind("all"); setSort("grouped"); setToggled((old) => ({ ...old, "Due soon": true })); window.setTimeout(() => table.current?.scrollIntoView({ block: "start", behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" }), 0); };
  const clear = () => { setCategory(""); setMethod(""); setSource(""); setStatus(""); setAutopay(""); setFrequency("all"); };
  const options = [
    { label: "Category", value: category, set: setCategory, options: state.categories.map((i) => ({ id: i.id, name: i.name })) },
    { label: "Paid with", value: method, set: setMethod, options: [...state.cards.map((i) => ({ id: `card:${i.id}`, name: i.name })), ...state.paymentMethods.map((i) => ({ id: `method:${i.id}`, name: i.name }))] },
    { label: "Billed through", value: source, set: setSource, options: [...new Set(state.recurring.map((i) => i.billingSource))].map((name) => ({ id: name, name })) },
    { label: "Status", value: status, set: setStatus, options: [["active", "Active"], ["paused", "Paused"], ["cancelled", "Canceled"]].map(([id, name]) => ({ id, name })) },
    { label: "Autopay", value: autopay, set: setAutopay, options: [{ id: "yes", name: "On" }, { id: "no", name: "Off" }] },
    { label: "Repeats", value: frequency === "all" ? "" : frequency, set: (id: string) => setFrequency(id || "all"), options: [{ id: "monthly", name: "Monthly" }, { id: "yearly", name: "Yearly" }] },
  ];
  const add = (e: React.MouseEvent<HTMLButtonElement>) => onOpen({ kind: "recurring", anchor: e.currentTarget });
  return <section className="muse-rec" aria-label="Recurring payments">
    <h2 className="sr-only">Bills and subscriptions</h2>
    <ComingSoon today={today} onOpen={onOpen} onAll={viewAll} />
    <Summary today={today} />
    <section className="muse-money-panel muse-rec-board" ref={table} aria-label="Bills and subscriptions">
      <div className="muse-rec-toolbar">
        <div className="muse-segmented" role="group" aria-label="Show">{kinds.map((k) => <button key={k.id} type="button" aria-pressed={kind === k.id} onClick={() => setKind(k.id)}>{k.label}</button>)}{(unsorted > 0 || kind === "unsorted") && <button type="button" aria-pressed={kind === "unsorted"} title="Not yet marked as a bill or a subscription" onClick={() => setKind("unsorted")}>Not sorted <b className="muse-rec-count">{unsorted}</b></button>}</div>
        <div className="muse-search-row muse-rec-search"><MuseSearch label="Search recurring payments" value={search} onChange={setSearch} placeholder="Search bills & subscriptions…" /></div>
        <button ref={anchor} className="muse-button" type="button" aria-expanded={open} aria-controls="recurring-filters" aria-haspopup="dialog" onClick={() => setOpen((v) => !v)}><MuseIcon name="filter" size={14} />Filters{filterCount ? ` · ${filterCount}` : ""}</button>
        <MuseChoiceMenu label="Sort recurring payments" valueLabel={boardSorts.find((s) => s.id === sort)!.label} options={boardSorts.map((s) => ({ id: s.id, label: s.label }))} selectedIds={[sort]} onSelect={(id) => { setSort(id as BoardSort); keep(SORT_KEY, id); }} />
        <button className="muse-button button-primary muse-rec-add" type="button" onClick={add}><MuseIcon name="plus" size={14} />Add recurring</button>
      </div>
      {state.recurring.length > 0 && <div className="muse-rec-columns" aria-hidden="true"><span /><span>Name</span><span>Type</span><span>Next due</span><span>Repeats</span><span data-num>Amount</span><span data-num title="What it comes to spread over a month. Not an extra payment.">Monthly equiv.</span><span>Status</span><span /></div>}
      {sort !== "grouped" ? <ul className="muse-rec-rows">{shown.length > 0 && <Rows rows={sortBoard(shown, sort)} label="recurring payments" today={today} onOpen={onOpen} />}</ul>
        : groups.map((g) => { const list = sortBoard(shown.filter((r) => r.group === g), "due"); if (!list.length) return null; const total = groupTotal(list), on = isOpen(g);
          return <section className="muse-rec-group" data-open={on || undefined} key={g} aria-label={g} style={{ "--group-ink": groupInk[g] } as React.CSSProperties}>
            <h3><button type="button" aria-expanded={on} onClick={() => toggle(g)}><MuseIcon name="chevron" size={14} /><span className="muse-rec-group-name">{g}</span><b className="muse-rec-count">{list.length}</b><span className="muse-rec-group-total">{total.monthlyCents > 0 && <>≈ {formatMoney(total.monthlyCents)}<small>/mo</small></>}{total.unknown > 0 && <small> · {total.unknown} without an amount</small>}</span></button></h3>
            {on && <ul className="muse-rec-rows"><Rows rows={list} label={g} today={today} onOpen={onOpen} /></ul>}
          </section>; })}
      {!state.recurring.length && money.loaded && <div className="muse-rec-empty"><MuseMark icon="repeat" tone={5} size="lg" /><p><strong>Nothing recurring yet.</strong> Add rent, utilities or a subscription and Muse shows what’s coming and what’s paid.</p><button className="muse-button button-primary" type="button" onClick={add}>+ Add recurring</button></div>}
      {state.recurring.length > 0 && !shown.length && <p className="card-description muse-rec-none">Nothing matches.{narrowed && <button type="button" className="text-button" onClick={() => { clear(); setSearch(""); setKind("all"); }}>Show everything</button>}</p>}
    </section>
    <div className="muse-rec-foot"><SubscriptionAudit today={today} onOpen={onOpen} /><ByCategory today={today} /></div>
    <Counted today={today} />
    <GlassPopover id="recurring-filters" label="Filter recurring payments" open={open} anchorRef={anchor} onClose={() => setOpen(false)} width={350}><div className="muse-money-form">{options.map((f) => <fieldset key={f.label}><legend>{f.label}</legend><div className="muse-filter-options"><button className="choice-button" type="button" aria-pressed={!f.value} onClick={() => f.set("")}>All</button>{f.options.map((o) => <button className="choice-button" type="button" key={o.id} aria-pressed={o.id === f.value} onClick={() => f.set(o.id)}>{o.name}</button>)}</div></fieldset>)}<div className="editor-actions"><button className="muse-button button-ghost" type="button" onClick={clear}>Clear</button><button className="muse-button" type="button" onClick={() => { setOpen(false); anchor.current?.focus(); }}>Done</button></div></div></GlassPopover>
  </section>;
}

/** Monthly equivalent of what's active, per category; payments without one are their own line. */
function ByCategory({ today }: { today: string }) {
  const { state } = useMoney(), live = state.recurring.filter((i) => nextRecurringDate(i, today)), known = new Set(state.categories.map((c) => c.id));
  const monthly = (keep: (i: RecurringPayment) => boolean) => Math.round(live.filter(keep).reduce((n, i) => n + (annualizedCents(i) ?? 0) / 12, 0));
  const rows = [...state.categories.map((c) => ({ id: c.id, name: c.name, accent: c.accent as string | undefined, amount: monthly((i) => i.categoryId === c.id) })), { id: "none", name: "Unassigned", accent: undefined, amount: monthly((i) => !i.categoryId || !known.has(i.categoryId)) }].filter((r) => r.amount > 0).sort((a, b) => b.amount - a.amount), total = rows.reduce((n, r) => n + r.amount, 0);
  return <section className="muse-money-panel muse-rec-bycat"><MuseHeading icon="pie" tone={6} title="Expected by category" description="Monthly equivalent · not recorded spending" />
    {rows.length ? <><div className="muse-money-mix-ribbon" role="img" aria-label={rows.map((r) => `${r.name} ${formatMoney(r.amount)}`).join(", ")}>{rows.map((r) => <span key={r.id} data-money-accent={r.accent ?? "info"} style={{ ...(r.accent ? accentStyle(r.accent as never) : {}), flexGrow: r.amount }} />)}</div>
      <Paged items={rows} size={4} label="Expected by category" render={(r) => <li key={r.id} data-money-accent={r.accent ?? "info"} style={r.accent ? accentStyle(r.accent as never) : undefined}><i className="muse-money-color-dot" /><span>{r.name}</span><strong>≈ {formatMoney(r.amount)}</strong><small>{Math.round((r.amount / total) * 100)}%</small></li>} /></>
      : <p className="card-description">Add an amount to an active payment to see where each month is already promised.</p>}
  </section>;
}
