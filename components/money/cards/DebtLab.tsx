"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import { MuseHeading, MuseMark, type MuseMarkIcon } from "@/components/design/MuseHeading";
import { MuseIcon } from "@/components/MuseIcon";
import { MuseStar } from "@/components/MuseStar";
import { MuseChoiceMenu } from "@/components/MuseChoiceMenu";
import { GlassPopover } from "@/components/GlassPopover";
import { useMuseSpark } from "@/components/MuseSpark";
import { accentStyle } from "@/lib/appearance-values";
import { cardAccent, formatMoney, moneyText, parseMoney } from "@/lib/money";
import { compare, debtsFrom, minimumsOnly, monthlyInterest, monthText, planProgress, planScenario, priority, recordedCharges, recordedPayments, simulate, strategies, strategyInfo, type Comparison, type Debt, type DebtPlan, type OneTime, type Projection, type Scenario, type Strategy } from "@/lib/debt-lab";
import { validDate } from "@/lib/dates";
import { useMoney } from "../MoneyStore";
import type { MoneyOpen } from "../MoneyEditors";
import { BalanceChart, type ChartSeries } from "./BalanceChart";
import { LabInsights, LabPayments, LabProgress, Assumptions } from "./LabTabs";
import { AtAGlance, PayoffOrder, RoadToZero, Setup, WhatIf } from "./LabSide";
import type { DebtLabStore } from "./useDebtLab";

export type LabView = { debts: Debt[]; scenario: Scenario; projection: Projection; all: Comparison; minimums: Projection; plan?: DebtPlan; planNow?: Projection };
const tabs = [["plan", "Plan & Payoff"], ["progress", "Progress"], ["payments", "Payments"], ["insights", "Insights"]] as const;
const strategyIcon: Record<Strategy, MuseMarkIcon> = { avalanche: "summit", snowball: "coins", hybrid: "sparkle", custom: "sort" };
export const monthsText = (n: number) => n < 12 ? `${n} month${n === 1 ? "" : "s"}` : `${Math.floor(n / 12)} yr${n >= 24 ? "s" : ""}${n % 12 ? ` ${n % 12} mo` : ""}`;
const same = (a: Scenario, b: Scenario) => a.strategy === b.strategy && a.extraCents === b.extraCents && JSON.stringify(a.oneTimes) === JSON.stringify(b.oneTimes) && (a.strategy !== "hybrid" || a.hybridFirstId === b.hybridFirstId) && (a.strategy !== "custom" || a.customOrder.join() === b.customOrder.join());

/**
 * Debt Lab: a planning tool over the cards above. An experiment is only what's on screen; Save plan keeps it. Nothing here
 * pays anything or changes a card, a payment or a paycheck.
 */
export function DebtLab({ lab, today, onOpen, onPaychecks, onOrder }: { lab: DebtLabStore; today: string; onOpen: MoneyOpen; onPaychecks: () => void; onOrder: (ids: string[]) => void }) {
  const { state } = useMoney(), [tab, setTab] = useState<(typeof tabs)[number][0]>("plan"), [experiment, setExperiment] = useState<Scenario | null>(null), { trigger, spark } = useMuseSpark();
  const { debts, missing, unknownApr, left, owedCents } = useMemo(() => debtsFrom(state.cards, lab.settings.excluded), [state.cards, lab.settings.excluded]);
  const plan = lab.active;
  // With no saved plan it starts from what the cards already say you plan to pay above the minimums, never an invented amount.
  const extraPlanned = debts.reduce((n, d) => n + Math.max(0, (state.cards.find((c) => c.id === d.id)?.plannedPaymentCents ?? 0) - d.minimumCents), 0);
  const base: Scenario = useMemo(() => plan ? planScenario(plan) : { strategy: "avalanche", extraCents: extraPlanned, oneTimes: [], customOrder: lab.settings.customOrder }, [plan, extraPlanned, lab.settings.customOrder]);
  const scenario = experiment ?? base, changed = !same(scenario, base);
  const key = JSON.stringify([debts, scenario, today, plan?.id]);
  const view = useMemo<LabView>(() => ({ debts, scenario, plan, projection: simulate(debts, scenario, today), all: compare(debts, scenario, today), minimums: minimumsOnly(debts, today), planNow: plan ? simulate(debts, planScenario(plan), today) : undefined }),
    // eslint-disable-next-line react-hooks/exhaustive-deps -- `key` is every input, by value
    [key]);
  const { projection } = view, order = projection.order.length ? projection.order : priority(debts, scenario);
  const orderKey = order.join();
  useEffect(() => { onOrder(orderKey ? orderKey.split(",") : []); }, [orderKey, onOrder]);
  const change = (patch: Partial<Scenario>) => setExperiment({ ...scenario, ...patch });
  const reorder = (ids: string[]) => { void lab.changeSettings({ ...lab.settings, customOrder: ids }); change({ strategy: "custom", customOrder: ids }); };
  const exclude = (id: string, out: boolean) => void lab.changeSettings({ ...lab.settings, excluded: out ? [...lab.settings.excluded, id] : lab.settings.excluded.filter((x) => x !== id) });
  const save = () => {
    const next: DebtPlan = { id: crypto.randomUUID(), startedOn: today, strategy: scenario.strategy, extraCents: scenario.extraCents, oneTimes: scenario.oneTimes, hybridFirstId: scenario.strategy === "hybrid" ? order[0] : undefined, customOrder: scenario.strategy === "custom" ? order : scenario.customOrder, debtFreeMonth: projection.debtFreeMonth, interestCents: projection.problem === "none" ? projection.interestCents : null, monthlyCents: projection.monthlyCents, cards: debts.map((d) => ({ cardId: d.id, name: d.name, balanceCents: d.balanceCents, apr: d.apr, minimumCents: d.minimumCents, minimumEstimated: d.minimumEstimated, paidCents: recordedPayments(state, new Set([d.id])), chargedCents: recordedCharges(state, new Set([d.id])) })) };
    void lab.savePlan(next).then(trigger); setExperiment(null);
  };
  if (lab.phase === "loading") return <section className="muse-money-panel muse-debt" aria-busy="true"><p className="card-description">Opening Debt Lab…</p></section>;
  if (lab.phase !== "ready") return <section className="muse-money-panel muse-debt"><MuseHeading level={2} icon="crystal" tone={5} title="Debt Lab" description={lab.phase === "unavailable" ? "Debt Lab isn’t switched on here yet. Your cards are unaffected." : "Debt Lab couldn’t load."} />{lab.phase === "error" && <button type="button" className="muse-button" onClick={lab.retry}>Try again</button>}</section>;
  if (!debts.length) return <>{missing.length > 0 && <Setup missing={missing} />}<Waiting owedCents={owedCents} cards={state.cards.filter((c) => c.balanceCents > 0).length} ready={state.cards.filter((c) => c.balanceCents > 0 && c.apr !== undefined).length} left={left} onInclude={(id) => exclude(id, false)} plan={plan} onEnd={() => plan && void lab.endPlan(plan, today)} /></>;
  return <div className="muse-debt-lab">
    {missing.length > 0 && <Setup missing={missing} />}
    <div className="muse-debt-row" data-row="plan">
      <section className="muse-money-panel muse-debt" aria-label="Debt Lab">
        <header className="muse-debt-head"><MuseHeading level={2} size="lg" icon="crystal" tone={5} title="Debt Lab" description={<><strong>{formatMoney(projection.startCents)}</strong> in the plan{unknownApr.length > 0 && <> · {unknownApr.map((c) => c.name).join(", ")} left out until {unknownApr.length === 1 ? "its" : "their"} APR is added</>}</>} />
          <div className="muse-segmented muse-debt-tabs" role="group" aria-label="Debt Lab view">{tabs.map(([id, label]) => <button key={id} type="button" aria-pressed={tab === id} onClick={() => setTab(id)}>{label}</button>)}</div></header>
        {lab.error && <p className="field-error" role="alert">{lab.error}</p>}
        {tab === "plan" && <div className="muse-debt-plan"><Strategies view={view} change={change} customOrder={lab.settings.customOrder} /><Plan view={view} today={today} change={change} changed={changed} saved={!!plan} onSave={save} onReset={() => setExperiment(null)} spark={spark} /></div>}
        {tab === "progress" && <LabProgress lab={lab} today={today} onSave={save} />}
        {tab === "payments" && <LabPayments view={view} today={today} onOpen={onOpen} onPaychecks={onPaychecks} />}
        {tab === "insights" && <LabInsights view={view} onChoose={(strategy) => change({ strategy })} />}
      </section>
      <PayoffOrder view={view} left={left} onReorder={reorder} onExclude={exclude} />
    </div>
    <div className="muse-debt-row" data-row="outlook">
      <Outlook view={view} today={today} changed={changed} />
      <AtAGlance view={view} progress={plan ? planProgress(plan, state, today) : null} />
      <WhatIf view={view} today={today} change={change} />
    </div>
    <RoadToZero view={view} />
    <Assumptions view={view} />
  </div>;
}

/** Before anything can be projected: what's owed, how close it is, and a sketch of what appears once the rates are in. */
function Waiting({ owedCents, cards, ready, left, onInclude, plan, onEnd }: { owedCents: number; cards: number; ready: number; left: { id: string; name: string }[]; onInclude: (id: string) => void; plan?: DebtPlan; onEnd: () => void }) {
  const clear = owedCents <= 0, onlyLeft = !clear && left.length > 0 && ready + left.length >= cards;
  return <section className="muse-money-panel muse-debt muse-debt-waiting" aria-label="Debt Lab">
    <div className="muse-debt-waiting-copy">
      <MuseHeading level={2} size="lg" icon="crystal" tone={5} title="Debt Lab" kicker={clear ? "All clear" : onlyLeft ? "Everything is left out" : "Waiting on a rate"} />
      {clear ? <p><strong>No card has a balance.</strong> Anything you paid off stays in its history, and Debt Lab wakes up the moment one does.</p>
        : <p><strong>{formatMoney(owedCents)}</strong> owed across {cards} {cards === 1 ? "card" : "cards"}. {onlyLeft ? "Put a card back in the plan to see its payoff." : <>Add each card’s APR above and Muse works out your debt-free date, the interest it costs and the best order to pay. An unknown rate is never treated as 0%.</>}</p>}
      {!clear && <div className="muse-debt-ready"><span><b>{ready}</b> of {cards} ready</span><i role="progressbar" aria-label="Cards with a rate" aria-valuemin={0} aria-valuemax={cards} aria-valuenow={ready}><i style={{ width: `${cards ? (ready / cards) * 100 : 0}%` }} /></i></div>}
      <ul className="muse-debt-unlocks" aria-label="What Debt Lab shows">{strategies.map((s) => <li key={s}><MuseMark icon={strategyIcon[s]} tone={({ avalanche: 1, snowball: 2, hybrid: 5, custom: 4 } as const)[s]} size="sm" /><span><strong>{strategyInfo[s].name}</strong><small>{strategyInfo[s].tag}</small></span></li>)}</ul>
      {left.length > 0 && <p className="muse-debt-left">Left out: {left.map((c) => <button key={c.id} type="button" className="text-button" onClick={() => onInclude(c.id)}>+ {c.name}</button>)}</p>}
      {plan && <button type="button" className="text-button" onClick={onEnd}>Finish the saved plan</button>}
    </div>
    <figure className="muse-debt-sketch" aria-hidden="true">
      <svg viewBox="0 0 420 220" preserveAspectRatio="none"><defs><linearGradient id="debt-sketch-fill" x1="0" y1="0" x2="0" y2="1"><stop offset="0" className="muse-debt-fill-a" /><stop offset="1" className="muse-debt-fill-b" /></linearGradient><linearGradient id="debt-sketch-line" x1="0" y1="0" x2="1" y2="0"><stop offset="0" className="muse-debt-line-a" /><stop offset="1" className="muse-debt-line-b" /></linearGradient></defs>
        {[40, 90, 140, 190].map((y) => <line key={y} className="muse-debt-grid" x1="8" x2="412" y1={y} y2={y} />)}
        <path d={clear ? "M10 190 L410 190 L410 200 L10 200Z" : "M10 34 C 90 50 140 82 200 116 S 320 186 382 190 L382 200 L10 200Z"} fill="url(#debt-sketch-fill)" />
        <path className="muse-debt-line" stroke="url(#debt-sketch-line)" d={clear ? "M10 190 L410 190" : "M10 34 C 90 50 140 82 200 116 S 320 186 382 190"} />
        {!clear && <path className="muse-debt-line" data-series="dash" d="M10 34 C 120 52 220 98 410 142" />}
        {!clear && [[86, 52], [176, 102], [286, 166]].map(([x, y], i) => <circle key={i} className="muse-debt-dot" cx={x} cy={y} r="5" />)}
      </svg>
      <span className="muse-debt-sketch-end"><MuseStar size={18} /><b>{clear ? "Debt-free" : "Your debt-free date"}</b><small>{clear ? "right now" : "appears here"}</small></span>
      <figcaption><span><i />Your plan</span>{!clear && <span data-dash><i />Minimums only</span>}</figcaption>
    </figure>
  </section>;
}

function Strategies({ view, change, customOrder }: { view: LabView; change: (s: Partial<Scenario>) => void; customOrder: string[] }) {
  const { all, scenario, debts } = view, done = strategies.filter((s) => s !== "custom" && all[s].problem === "none"), cheapest = done.length ? Math.min(...done.map((s) => all[s].interestCents)) : null, soonest = done.length ? Math.min(...done.map((s) => all[s].firstPayoff?.months ?? Infinity)) : null;
  // A badge is earned by the numbers: only where strategies really differ.
  const badge = (s: Strategy) => { if (s === "custom" || all[s].problem !== "none") return null; const least = all[s].interestCents === cheapest && done.some((o) => all[o].interestCents !== cheapest), first = all[s].firstPayoff?.months === soonest && done.some((o) => all[o].firstPayoff?.months !== soonest); return least && first ? "Least interest, first win" : least ? "Least interest" : first ? "Soonest win" : null; };
  return <div className="muse-debt-strategies"><h3>Choose your strategy</h3><div role="radiogroup" aria-label="Payoff strategy">{strategies.map((s) => { const p = all[s], on = scenario.strategy === s, earned = badge(s); return <div key={s} className="muse-debt-strategy" data-on={on || undefined}>
    <button type="button" role="radio" aria-checked={on} onClick={() => change(s === "custom" ? { strategy: s, customOrder: customOrder.length ? customOrder : view.projection.order } : { strategy: s })}><span className="muse-debt-radio" aria-hidden="true">{on && <MuseIcon name="check" size={12} />}</span><MuseMark icon={strategyIcon[s]} tone={({ avalanche: 1, snowball: 2, hybrid: 5, custom: 4 } as const)[s]} size="sm" /><span><strong>{strategyInfo[s].name}{earned && <em>{earned}</em>}</strong><small>{strategyInfo[s].blurb}</small></span><span className="muse-debt-strategy-out">{p.problem === "none" ? <><b>{monthText(p.debtFreeMonth!)}</b><small>{formatMoney(p.interestCents)}</small></> : <small>No date</small>}</span></button>
    {on && s === "hybrid" && debts.length > 1 && <MuseChoiceMenu variant="chip" icon="chevron" label="Clear first" valueLabel={`First: ${debts.find((d) => d.id === view.projection.order[0])?.name ?? "choose"}`} options={debts.map((d) => ({ id: d.id, label: `${d.name} · ${formatMoney(d.balanceCents)}` }))} selectedIds={[view.projection.order[0]]} onSelect={(id) => change({ hybridFirstId: id })} />}
  </div>; })}</div></div>;
}

// The slider's stops sit evenly; amounts between two stops are straight-line. Anything past the last is typed.
const STOPS = [0, 5000, 10000, 25000, 50000];
const toSlider = (cents: number) => { for (let i = 1; i < STOPS.length; i++) if (cents <= STOPS[i]) return (i - 1) * 100 + ((cents - STOPS[i - 1]) / (STOPS[i] - STOPS[i - 1])) * 100; return 400; };
const fromSlider = (n: number) => { const i = Math.min(3, Math.floor(n / 100)), raw = STOPS[i] + ((n - i * 100) / 100) * (STOPS[i + 1] - STOPS[i]); return Math.round(raw / 500) * 500; };

function Plan({ view, today, change, changed, saved, onSave, onReset, spark }: { view: LabView; today: string; change: (s: Partial<Scenario>) => void; changed: boolean; saved: boolean; onSave: () => void; onReset: () => void; spark: React.ReactNode }) {
  const { projection: p, minimums, scenario, debts } = view, fails = p.problem !== "none", savings = !fails && minimums.problem === "none" ? minimums.interestCents - p.interestCents : null;
  const [typed, setTyped] = useState<string | null>(null), [oneOpen, setOneOpen] = useState(false), oneRef = useRef<HTMLButtonElement>(null), bad = typed !== null && (parseMoney(typed || "0") === undefined || (parseMoney(typed || "0") ?? -1) < 0);
  const minimumTotal = debts.reduce((n, d) => n + d.minimumCents, 0), focus = debts.find((d) => d.id === p.order[0]), after = focus && p.rows[1] ? (p.rows[0].balances[focus.id] + monthlyInterest(p.rows[0].balances[focus.id], focus.apr)) - p.rows[1].balances[focus.id] : 0, estimated = debts.some((d) => d.minimumEstimated);
  return <div className="muse-debt-payoff">
    <header><h3>{saved && !changed ? "Your payoff plan" : saved ? "Experiment" : "Your payoff plan"}</h3><span className="muse-debt-chip" data-on={saved && !changed || undefined}>{saved ? changed ? "Not saved" : <><MuseStar size={10} />Saved</> : "Not saved yet"}</span><span className="muse-debt-save">{changed && <button type="button" className="text-button" onClick={onReset}>{saved ? "Back to my plan" : "Reset"}</button>}{(changed || !saved) && <button type="button" className="muse-button button-primary muse-feedback-anchor" disabled={fails} onClick={onSave}>{saved ? "Save as my plan" : "Save plan"}</button>}{spark}</span></header>
    <dl className="muse-debt-tiles">
      <div data-tile="date"><MuseMark icon="calendar" tone={2} size="sm" /><dt>Debt-free by</dt><dd>{fails ? "No date yet" : monthText(p.debtFreeMonth!)}</dd><small>{fails ? "These payments don’t outpace interest" : p.months ? `${monthsText(p.months)} · estimate` : "this month"}</small></div>
      <div data-tile="interest"><MuseMark icon="coins" tone={4} size="sm" /><dt>Total interest</dt><dd>{fails ? "—" : formatMoney(p.interestCents)}</dd><small>{fails ? "can’t be projected" : `${formatMoney(p.monthlyCents)} a month${estimated ? ", some estimated" : ""}`}</small></div>
      <div data-tile="saved"><MuseMark icon="leaf" tone={3} size="sm" /><dt>Interest saved</dt><dd>{savings === null ? "—" : formatMoney(Math.max(0, savings))}</dd><small>{fails ? "" : minimums.problem !== "none" ? "minimums alone never finish" : `vs. minimums only (${monthText(minimums.debtFreeMonth!)})`}</small></div>
    </dl>
    <div className="muse-debt-scenario">
      <div className="muse-debt-extra"><label><span>Extra each month</span><span className="muse-debt-money"><i aria-hidden="true">$</i><input type="text" inputMode="decimal" aria-label="Extra each month, dollars" aria-invalid={bad} value={typed ?? moneyText(scenario.extraCents)} onFocus={(e) => e.currentTarget.select()} onChange={(e) => { setTyped(e.target.value); const c = parseMoney(e.target.value || "0"); if (c !== undefined && c >= 0 && c <= 1e11) change({ extraCents: c }); }} onBlur={() => setTyped(null)} /></span></label><small>{formatMoney(minimumTotal)} minimums + extra</small></div>
      <div className="muse-debt-slider"><input type="range" min={0} max={400} step={1} value={toSlider(scenario.extraCents)} aria-label="Extra each month" aria-valuetext={formatMoney(scenario.extraCents)} style={{ "--at": `${toSlider(scenario.extraCents) / 4}%` } as React.CSSProperties} onChange={(e) => change({ extraCents: fromSlider(Number(e.target.value)) })} /><span aria-hidden="true">{STOPS.map((c, i) => <button type="button" tabIndex={-1} key={c} data-on={scenario.extraCents === c || undefined} style={{ left: `${i * 25}%` }} onClick={() => change({ extraCents: c })}>${c / 100}</button>)}</span></div>
    </div>
    <div className="muse-debt-once"><button ref={oneRef} type="button" className="muse-button" aria-expanded={oneOpen} aria-haspopup="dialog" onClick={() => setOneOpen(!oneOpen)}><MuseIcon name="plus" size={13} />One-time payment</button>
      {scenario.oneTimes.length ? <OneTimes view={view} onRemove={(id) => change({ oneTimes: scenario.oneTimes.filter((o) => o.id !== id) })} /> : !fails && focus && <p>Focus on <strong>{focus.name}</strong>: about <strong>{formatMoney(Math.max(0, after))}</strong> next month at {focus.apr}% APR. Every other card gets its minimum.</p>}
      {fails && <p role="alert">At {formatMoney(p.monthlyCents)} a month, interest adds more than these payments clear. Try a larger extra.</p>}</div>
    <GlassPopover id="debt-one-time" label="One-time payment" open={oneOpen} anchorRef={oneRef} onClose={() => setOneOpen(false)} width={310}><OneTimeForm debts={debts} today={today} onAdd={(o) => { change({ oneTimes: [...scenario.oneTimes, o].sort((a, b) => a.date.localeCompare(b.date)) }); setOneOpen(false); oneRef.current?.focus(); }} /></GlassPopover>
  </div>;
}
function OneTimes({ view, onRemove }: { view: LabView; onRemove: (id: string) => void }) {
  const list = view.scenario.oneTimes, [page, setPage] = useState(0), SIZE = 2, pages = Math.ceil(list.length / SIZE), p = Math.min(page, pages - 1);
  return <span className="muse-debt-onetimes">{list.slice(p * SIZE, p * SIZE + SIZE).map((o) => <span key={o.id} className="muse-debt-onetime">{formatMoney(o.amountCents)} · {monthText(o.date.slice(0, 7))}<small>{view.debts.find((d) => d.id === o.cardId)?.name ?? "by strategy"}</small><button type="button" aria-label={`Remove the ${formatMoney(o.amountCents)} one-time payment`} onClick={() => onRemove(o.id)}><MuseIcon name="close" size={11} /></button></span>)}{pages > 1 && <button type="button" className="text-button" onClick={() => setPage((p + 1) % pages)}>{list.length - SIZE} more</button>}</span>;
}
function OneTimeForm({ debts, today, onAdd }: { debts: Debt[]; today: string; onAdd: (o: OneTime) => void }) {
  const [amount, setAmount] = useState(""), [date, setDate] = useState(today), [card, setCard] = useState(""), [error, setError] = useState("");
  return <form className="muse-money-form" onSubmit={(e) => { e.preventDefault(); const cents = parseMoney(amount); if (cents === undefined || cents <= 0) { setError("Enter an amount above zero."); return; } if (!validDate(date) || date < today) { setError("Choose today or a later date."); return; } onAdd({ id: crypto.randomUUID(), amountCents: cents, date, ...(card ? { cardId: card } : {}) }); }}>
    <label className="muse-money-field">Amount<input data-popover-autofocus type="text" inputMode="decimal" required value={amount} onChange={(e) => setAmount(e.target.value)} placeholder="0.00" /></label>
    <label className="muse-money-field">Date<input className="date-input" type="date" required min={today} value={date} onChange={(e) => setDate(e.target.value)} /></label>
    <div className="muse-money-field"><span>Toward</span><MuseChoiceMenu label="Toward" valueLabel={debts.find((d) => d.id === card)?.name ?? "Whatever the strategy says"} options={[{ id: "", label: "Whatever the strategy says" }, ...debts.map((d) => ({ id: d.id, label: d.name }))]} selectedIds={[card]} onSelect={setCard} /></div>
    {error && <p className="field-error" role="alert">{error}</p>}<p className="small-label">Part of this scenario only. Nothing is recorded or paid.</p><button className="muse-button button-primary" type="submit">Add to scenario</button>
  </form>;
}

function Outlook({ view, today, changed }: { view: LabView; today: string; changed: boolean }) {
  const { projection, minimums, planNow, all, scenario } = view, { state } = useMoney();
  const options: { id: string; label: string; p?: Projection }[] = [{ id: "minimums", label: "Minimums only", p: minimums }, ...(planNow && changed ? [{ id: "plan", label: "My saved plan", p: planNow }] : []), ...strategies.filter((s) => s !== scenario.strategy).map((s) => ({ id: s, label: strategyInfo[s].name, p: all[s] })), { id: "none", label: "Nothing" }];
  const [picked, setPicked] = useState<string>("minimums"), chosen = options.find((o) => o.id === picked) ?? options[0];
  // A comparison that runs far past the plan is cut where the plan still reads; the legend says so.
  const limit = projection.rows.length > 1 ? Math.max(12, Math.ceil((projection.rows.length - 1) * 1.6)) : 120, cut = !!chosen.p && chosen.p.rows.length - 1 > limit, points = (p: Projection) => p.rows.slice(0, limit + 1).map((r, x) => ({ x, v: r.balanceCents }));
  const series: ChartSeries[] = [{ id: "main", label: changed ? "This experiment" : view.plan ? "My plan" : strategyInfo[scenario.strategy].name, style: "area", points: points(projection) }, ...(chosen.p?.rows.length ? [{ id: chosen.id, label: `${chosen.label}${cut ? " (goes on past here)" : ""}`, style: "dash" as const, points: points(chosen.p) }] : [])];
  const milestones = Object.values(projection.cards).flatMap((c) => c.months !== null && projection.rows[c.months] && c.months <= limit ? [{ x: c.months, v: projection.rows[c.months].balanceCents, label: `${state.cards.find((x) => x.id === c.id)?.name} paid off, ${monthText(c.payoffMonth!)}` }] : []);
  const stops = projection.rows.slice(0, limit + 1).map((r, x) => { const other = chosen.p?.rows[x]; return { x, title: x === 0 ? "Now" : monthText(r.month), text: `${formatMoney(r.balanceCents)} left${x ? ` · ${formatMoney(r.paidCents)} paid: ${formatMoney(r.principalCents)} principal, ${formatMoney(r.interestCents)} interest` : ""}${other ? ` · ${chosen.label} ${formatMoney(other.balanceCents)}` : ""}` }; });
  const first = projection.startMonth || today.slice(0, 7), label = (x: number) => x === 0 ? "Now" : monthText(`${Math.floor((Number(first.slice(0, 4)) * 12 + Number(first.slice(5, 7)) - 1 + x) / 12)}-${String(((Number(first.slice(5, 7)) - 1 + x) % 12) + 1).padStart(2, "0")}`);
  return <section className="muse-money-panel muse-debt-outlook"><MuseHeading icon="trend" tone={2} title="The balance, shrinking" aside={<MuseChoiceMenu variant="chip" icon="chevron" label="Compare with" valueLabel={`vs. ${chosen.label}`} options={options.map(({ id, label: l }) => ({ id, label: l }))} selectedIds={[chosen.id]} onSelect={setPicked} />} />
    {projection.problem === "none" ? <BalanceChart fill series={series} stops={stops} milestones={milestones} xLabel={label} label={`Projected balance from ${formatMoney(projection.startCents)} to zero by ${monthText(projection.debtFreeMonth!)}`} /> : <p className="card-description muse-debt-center">There’s no path to zero at {formatMoney(projection.monthlyCents)} a month, so there’s nothing honest to draw. A larger extra payment changes that.</p>}
  </section>;
}
export const debtStyle = (state: Parameters<typeof cardAccent>[0], id: string) => accentStyle(cardAccent(state, id));
