"use client";
import {EntryCarousel} from "../design/EntryCarousel";
import {MuseMark} from "@/components/design/MuseHeading";
import {shortDate} from "@/lib/display-date";
import { formatMoney } from "@/lib/money";
import { recurrenceLabel,recurringSummary,expectedRecurringWindow,upcomingRecurring } from "@/lib/recurring";
import { useMoney } from "./MoneyStore";
import type { MoneyOpen } from "./MoneyEditors";
/** Recurring on Money → Overview. The Recurring page itself is recurring/RecurringBoard. */
export function RecurringTotals({today}:{today:string}) {
 const {state}=useMoney(),summary=recurringSummary(state.recurring,today),seven=expectedRecurringWindow(state.recurring,today,7),thirty=expectedRecurringWindow(state.recurring,today,30);
 return <><dl className="muse-recurring-totals muse-money-tiles">{[{label:'Next 7 days · expected',window:seven},{label:'Next 30 days · expected',window:thirty}].map(({label,window})=><div key={label}><dt>{label}</dt><dd>{window.estimated?'≈ ':''}{formatMoney(window.totalCents)}</dd><small>{window.occurrences.length} expected{window.unknown?` · ${window.unknown} amounts unknown`:''}{window.estimated?` · ${window.estimated} estimates`:''}</small></div>)}<div><dt>Monthly equivalent · active</dt><dd>≈ {formatMoney(summary.monthlyEquivalent)}</dd><small>{summary.active} active schedules · {summary.unknown} unknown amounts</small></div></dl><details className="muse-money-footnote"><summary>How these are estimated</summary>Known monthly bills {formatMoney(summary.monthlyBilled)} · annualized ≈ {formatMoney(summary.annualized)} · {summary.estimated} variable estimates. Windows include today. Expected amounts are projections, not recorded spending.</details></>;
}
export function RecurringPreview({today,onOpen,onView}:{today:string;onOpen:MoneyOpen;onView:()=>void}) {
 const {state}=useMoney(),upcoming=upcomingRecurring(state.recurring,today);
 return <section className="muse-money-panel muse-money-wide"><div className="muse-money-panel-heading" data-tone="6"><h2><MuseMark icon="repeat" tone={6} size="sm" className="muse-money-mark"/>Recurring</h2><button className="muse-button button-ghost" type="button" onClick={onView}>View all recurring →</button></div><RecurringTotals today={today}/>{upcoming.length>0&&<EntryCarousel items={upcoming} label="Next recurring charges" minWidth={210} itemKey={({item})=>item.id} describe={({item})=>item.name} render={({item,date})=><button type="button" className="muse-recurring-tile" onClick={(e)=>onOpen({kind:'recurring',initial:item,anchor:e.currentTarget})}><time className="sr-only" dateTime={date}>{shortDate(date)}</time><span className="muse-money-stamp" aria-hidden="true"><small>{new Intl.DateTimeFormat('en-US',{month:'short',timeZone:'UTC'}).format(new Date(`${date}T12:00:00Z`))}</small><b>{Number(date.slice(8))}</b></span><span className="muse-recurring-tile-copy"><span>{item.name}</span><small>{recurrenceLabel(item.recurrence)}</small></span><strong>{item.amountBehavior==='estimated'?'~':''}{formatMoney(item.amountCents)}</strong></button>}/>}{!upcoming.length&&<p className="card-description">No active recurring charges recorded.</p>}</section>;
}
