"use client";
import { useState } from "react";
import { MuseHeading } from "@/components/design/MuseHeading";
import { MuseGlyph } from "@/components/design/MuseGlyph";
import { MuseIcon } from "@/components/MuseIcon";
import { accentStyle } from "@/lib/appearance-values";
import { cardAccent, formatMoney, utilization, type CreditCard } from "@/lib/money";
import { nextCardDue } from "@/lib/debt-lab";
import { useMoney } from "../MoneyStore";
import { MoneyNumeral } from "../MoneyHero";
import type { MoneyOpen } from "../MoneyEditors";
import { CardDetails } from "./CardDetails";
import { DebtLab } from "./DebtLab";
import { useDebtLab } from "./useDebtLab";
import "./DebtLab.css";

const SIZE = 6, monthDay = (d: string) => new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", timeZone: "UTC" }).format(new Date(`${d}T12:00:00Z`));
export function MoneyCards({ today, onOpen, onPaychecks }: { today: string; onOpen: MoneyOpen; onPaychecks: () => void }) {
  const { state } = useMoney(), lab = useDebtLab(), [page, setPage] = useState(0), [detail, setDetail] = useState<{ id: string; anchor: HTMLElement } | null>(null), [order, setOrder] = useState<string[]>([]);
  const pages = Math.max(1, Math.ceil(state.cards.length / SIZE)), p = Math.min(page, pages - 1), shown = state.cards.slice(p * SIZE, p * SIZE + SIZE), open = detail ? state.cards.find((c) => c.id === detail.id) : undefined;
  const owed = state.cards.reduce((n, c) => n + Math.max(0, c.balanceCents), 0), was = (id: string) => lab.active?.cards.find((c) => c.cardId === id)?.balanceCents;
  // A short last page keeps six columns, so cards never change size between pages.
  const columns = pages > 1 ? SIZE : Math.min(SIZE, state.cards.length + (state.cards.length < SIZE ? 1 : 0));
  return <div className="muse-cards">
    <section aria-label="Your cards"><div className="muse-cards-head"><MuseHeading level={2} size="lg" icon="creditcard" tone={1} title="Your cards" description={state.cards.length ? <><strong>{formatMoney(owed)}</strong> owed across {state.cards.length} {state.cards.length === 1 ? "card" : "cards"}</> : "Balances, rates, due dates and payoff progress."} />
      <div>{pages > 1 && <span className="muse-entry-carousel-arrows"><button type="button" aria-label="Previous cards" disabled={p === 0} onClick={() => setPage(p - 1)}><MuseIcon name="chevron" size={14} /></button><button type="button" aria-label="Next cards" disabled={p === pages - 1} onClick={() => setPage(p + 1)}><MuseIcon name="chevron" size={14} /></button></span>}<button className="muse-button button-primary" type="button" onClick={(e) => onOpen({ kind: "card", anchor: e.currentTarget })}>+ Add card</button></div></div>
      <ul className="muse-cards-grid" style={{ "--cards": columns } as React.CSSProperties}>{shown.map((card) => <WalletCard key={card.id} card={card} today={today} rank={order.indexOf(card.id) + 1} wasCents={was(card.id)} onDetails={(anchor) => setDetail({ id: card.id, anchor })} onOpen={onOpen} />)}
        {state.cards.length < SIZE && <li><button type="button" className="muse-wallet-add" onClick={(e) => onOpen({ kind: "card", anchor: e.currentTarget })}><MuseIcon name="plus" size={18} /><strong>Add a card</strong><small>No account numbers, ever</small></button></li>}</ul></section>
    {state.cards.length > 0 && <DebtLab lab={lab} today={today} onOpen={onOpen} onPaychecks={onPaychecks} onOrder={setOrder} />}
    {open && detail && <CardDetails card={open} today={today} anchor={detail.anchor} onClose={() => setDetail(null)} onEdit={(request) => { const anchor = detail.anchor; setDetail(null); onOpen({ ...request, anchor } as Parameters<MoneyOpen>[0]); }} />}
  </div>;
}

function WalletCard({ card, today, rank, wasCents, onDetails, onOpen }: { card: CreditCard; today: string; rank: number; wasCents?: number; onDetails: (anchor: HTMLElement) => void; onOpen: MoneyOpen }) {
  const { state } = useMoney(), ratio = utilization(card), due = nextCardDue(card, today), clear = card.balanceCents <= 0;
  const paid = wasCents ? Math.max(0, Math.min(1, (wasCents - Math.max(0, card.balanceCents)) / wasCents)) : null;
  // One bar, said in words: how far the saved plan has brought it down, else how much of the limit is used.
  const bar = paid !== null ? { value: paid, text: `${Math.round(paid * 100)}% paid off` } : ratio !== null ? { value: ratio, text: `${Math.round(ratio * 100)}% of limit` } : null;
  const edit = (e: React.MouseEvent<HTMLButtonElement>) => onOpen({ kind: "card", initial: card, anchor: e.currentTarget });
  return <li className="muse-money-panel muse-wallet-card" data-clear={clear || undefined} data-money-accent="primary" style={accentStyle(cardAccent(state, card.id))}>
    <span className="muse-wallet-swatch" aria-hidden="true" />
    <span className="muse-wallet-top"><button type="button" className="muse-wallet-name" title={card.name} aria-haspopup="dialog" onClick={(e) => onDetails(e.currentTarget)}><MuseGlyph name="creditcard" size={15} /><span>{card.name}</span></button>{clear ? <span className="muse-wallet-badge" data-clear>{card.balanceCents < 0 ? "Credit" : <><MuseIcon name="check" size={11} />Clear</>}</span> : rank > 0 && <span className="muse-wallet-badge" title={`Number ${rank} in the payoff order`}>#{rank}</span>}</span>
    <MoneyNumeral cents={card.balanceCents} className="muse-wallet-balance" />
    <span className="muse-wallet-apr">{card.apr === undefined ? clear ? "APR not entered" : <button type="button" className="text-button" onClick={edit}>Add APR</button> : `${card.apr}% APR`}</span>
    <span className="muse-wallet-progress">{bar ? <><span role="progressbar" aria-label={`${card.name}: ${bar.text}`} aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(Math.min(1, bar.value) * 100)}><i style={{ width: `${Math.min(100, bar.value * 100)}%` }} /></span><small>{bar.text}</small></> : <button type="button" className="text-button" onClick={edit}>Add limit</button>}</span>
    <span className="muse-wallet-foot"><span>{card.minimumCents ? <>Min {formatMoney(card.minimumCents)}</> : clear ? "Nothing due" : <button type="button" className="text-button" onClick={edit}>Add minimum</button>}{due && !clear && <small>Due {monthDay(due)}</small>}</span><button type="button" className="muse-wallet-pay" aria-label={`Record a payment on ${card.name}`} title="Record a payment" onClick={(e) => onOpen({ kind: "payment", cardId: card.id, anchor: e.currentTarget })}>Pay</button></span>
  </li>;
}
