"use client";
import { useMemo, useRef, useState, useSyncExternalStore } from "react";
import { MuseIcon } from "../MuseIcon";
import { MuseModal } from "../MuseModal";
import { CardIcon } from "./SpaceCards";
import { useLists } from "./ListsStore";
import { cardFromTemplate, presetOf, type CardData, type CardTemplate } from "@/lib/lists/blocks";
import { parseFields, searchStarters, starterCard, starterCategories, starters, type Starter } from "@/lib/lists/starters";

/* One library per page, opened from any "Add content" picker with the place the card should go. */
type Pick = (card: CardData) => void;
let state: { pick: Pick | null } = { pick: null };
const subs = new Set<() => void>();
export function openCardLibrary(pick: Pick) { state = { pick }; subs.forEach((f) => f()); }
const close = () => { state = { pick: null }; subs.forEach((f) => f()); };
const useLibrary = () => useSyncExternalStore((f) => { subs.add(f); return () => { subs.delete(f); }; }, () => state, () => state);

/* Favourites and recent picks stay on this device (they're a convenience, not content). */
const FAV = "muse.spaces.cardFavourites", RECENT = "muse.spaces.cardRecent";
const read = (k: string): string[] => { try { const v = JSON.parse(localStorage.getItem(k) ?? "[]"); return Array.isArray(v) ? v.filter((x) => typeof x === "string").slice(0, 40) : []; } catch { return []; } };
const write = (k: string, v: string[]) => { try { localStorage.setItem(k, JSON.stringify(v.slice(0, 40))); } catch { /* private mode */ } };

type Entry = { key: string; name: string; detail: string; icon: string; tone: number; make: () => CardData; starter?: Starter; mine?: CardTemplate };
const fromStarter = (s: Starter): Entry => ({ key: s.id, name: s.name, detail: s.detail, icon: s.icon, tone: s.tone, make: () => starterCard(s), starter: s });
const fromMine = (t: CardTemplate): Entry => { const p = presetOf(t.preset); return { key: `mine:${t.id}`, name: t.name, detail: `${t.fields.length} field${t.fields.length === 1 ? "" : "s"}${t.parts?.length ? ` · ${t.parts.length} part${t.parts.length === 1 ? "" : "s"}` : ""}`, icon: t.icon ?? p.icon, tone: p.tone, make: () => cardFromTemplate(t), mine: t }; };
/** What a starter holds, in a line: its first fields and parts. */
function contents(e: Entry): string[] {
  if (e.mine) return [...e.mine.fields.map((f) => f.label), ...(e.mine.parts ?? []).map((p) => p.title || p.kind)].slice(0, 8);
  const s = e.starter!; const fields = s.fields !== undefined ? parseFields(s.fields).map((f) => f.label) : s.base ? presetOf(s.base).fields.map((f) => f.label) : [];
  return [...fields, ...(s.parts ?? []).map((p) => p.title || (p.kind === "text" ? "Writing" : p.kind === "table" ? "Table" : p.kind === "checklist" ? "Checklist" : "Photos"))].slice(0, 8);
}

/** The starter-card library (V0 "5 · Card picker"): categories, search, favourites, My cards and Recent. */
export function CardLibrary({ onManage }: { onManage?: () => void }) {
  const { pick } = useLibrary();
  if (!pick) return null;
  return <LibraryModal pick={pick} onManage={onManage} />;
}

type View = "Favourites" | "My cards" | "Recent" | (typeof starterCategories)[number];
function LibraryModal({ pick, onManage }: { pick: Pick; onManage?: () => void }) {
  const { cardTemplates } = useLists();
  // The library only opens after a click, so the device's lists can be read straight away.
  const [fav, setFav] = useState<string[]>(() => read(FAV)), [recent] = useState<string[]>(() => read(RECENT));
  const [view, setView] = useState<View>(() => read(FAV).length ? "Favourites" : "Travel"), [q, setQ] = useState(""), [sel, setSel] = useState<string | null>(null);
  const mine = useMemo(() => [...cardTemplates].sort((a, b) => a.position - b.position || a.name.localeCompare(b.name)).map(fromMine), [cardTemplates]);
  const all = useMemo(() => [...starters.map(fromStarter), ...mine], [mine]);
  const byKey = useMemo(() => new Map(all.map((e) => [e.key, e])), [all]);
  const shown: Entry[] = q.trim() ? [...searchStarters(q).map(fromStarter), ...mine.filter((m) => m.name.toLowerCase().includes(q.trim().toLowerCase()))]
    : view === "Favourites" ? fav.map((k) => byKey.get(k)).filter((e): e is Entry => !!e)
    : view === "Recent" ? recent.map((k) => byKey.get(k)).filter((e): e is Entry => !!e)
    : view === "My cards" ? mine : starters.filter((s) => s.cat === view).map(fromStarter);
  const chosen = sel ? byKey.get(sel) : undefined;
  const insert = (e: Entry) => { const next = [e.key, ...recent.filter((k) => k !== e.key)].slice(0, 12); write(RECENT, next); close(); pick(e.make()); };
  const toggleFav = (k: string) => setFav((f) => { const next = f.includes(k) ? f.filter((x) => x !== k) : [k, ...f]; write(FAV, next); return next; });
  const count = (v: View) => v === "Favourites" ? fav.filter((k) => byKey.has(k)).length : v === "Recent" ? recent.filter((k) => byKey.has(k)).length : v === "My cards" ? mine.length : starters.filter((s) => s.cat === v).length;
  const grid = useRef<HTMLUListElement>(null);
  const onKey = (e: React.KeyboardEvent) => {
    const cells = [...(grid.current?.querySelectorAll<HTMLButtonElement>(".muse-card-lib-item") ?? [])], i = cells.indexOf(document.activeElement as HTMLButtonElement);
    if (i < 0) return;
    const cols = Math.max(1, Math.round((grid.current!.clientWidth) / (cells[0].getBoundingClientRect().width + 10)));
    const to = e.key === "ArrowRight" ? i + 1 : e.key === "ArrowLeft" ? i - 1 : e.key === "ArrowDown" ? i + cols : e.key === "ArrowUp" ? i - cols : -1;
    if (to >= 0 && to < cells.length) { e.preventDefault(); cells[to].focus(); }
  };
  return <MuseModal id="space-card-library" label="Starter cards" title="Add a card" returnFocus={null} size="tall" onClose={close}>
    <div className="muse-card-lib">
      <nav className="muse-card-lib-cats" aria-label="Card categories">
        {(["Favourites", "My cards", "Recent", ...starterCategories] as View[]).map((c, i) => <button key={c} type="button" data-group={i === 2 || undefined} aria-pressed={!q && view === c} onClick={() => { setQ(""); setView(c); setSel(null); }}>
          <span>{c}</span><small>{count(c)}</small></button>)}
      </nav>
      <section className="muse-card-lib-main" aria-label="Cards">
        <label className="muse-search muse-edge muse-card-lib-search"><MuseIcon name="search" size={15} /><input type="search" value={q} onChange={(e) => { setQ(e.target.value); setSel(null); }} placeholder="Search cards: flight, budget, ritual…" aria-label="Search starter cards" /></label>
        <p className="muse-card-lib-heading">{q.trim() ? `${shown.length} match${shown.length === 1 ? "" : "es"}` : view}
          {view === "My cards" && !q && mine.length > 0 && onManage && <button type="button" className="text-button" onClick={() => { close(); onManage(); }}>Manage</button>}</p>
        <ul ref={grid} className="muse-card-lib-grid" onKeyDown={onKey}>
          {shown.map((e) => <li key={e.key}>
            <button type="button" className="muse-card-lib-item" aria-pressed={sel === e.key} onClick={() => setSel(e.key)} onDoubleClick={() => insert(e)} onKeyDown={(k) => { if (k.key === "Enter") { k.preventDefault(); insert(e); } }}>
              <CardIcon icon={e.icon} tone={e.tone} size="md" /><span><strong>{e.name}</strong><small>{e.detail}</small></span></button>
            <button type="button" className="muse-card-lib-star" aria-pressed={fav.includes(e.key)} aria-label={`${fav.includes(e.key) ? "Remove" : "Add"} ${e.name} ${fav.includes(e.key) ? "from" : "to"} favourites`} onClick={() => toggleFav(e.key)}>{fav.includes(e.key) ? "★" : "☆"}</button>
          </li>)}
          {!shown.length && <li className="muse-card-lib-empty">{q.trim() ? "No cards match. Try another word, or start a custom card." : view === "Favourites" ? "Tap ☆ on any card to keep it here." : view === "My cards" ? "Cards you save with “Save as my card” appear here, in every space." : "Cards you add appear here."}</li>}
        </ul>
        <footer className="muse-card-lib-foot">
          {chosen ? <p className="muse-card-lib-what"><strong>{chosen.name}</strong>{contents(chosen).length > 0 && <span>{contents(chosen).join(" · ")}</span>}</p>
            : <p className="small-label">Choose a card to see what’s in it. Double-click or Enter adds it. Everything stays editable.</p>}
          <button type="button" className="muse-button muse-edge" onClick={() => insert(fromStarter(starters.find((s) => s.id === "custom")!))}>Blank card</button>
          <button type="button" className="muse-button button-primary" disabled={!chosen} onClick={() => chosen && insert(chosen)}>Add card</button>
        </footer>
      </section>
    </div>
  </MuseModal>;
}
