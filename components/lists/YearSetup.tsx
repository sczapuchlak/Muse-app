"use client";
/** Starting a space for a year: which year, and what to do about its Vision Board. The board itself lives in Envision. */
import { useEffect, useImperativeHandle, useRef, type Ref } from "react";
import { boardsForYear } from "@/lib/lists/connect";
import { blankBoard } from "@/lib/vision-boards/model";
import { useVisionBoards } from "../envision/vision/useVisionBoards";
import { useLifeAtlas } from "../envision/aspirations/useLifeAtlas";

export type BoardChoice = { kind: "new" } | { kind: "use"; id: string; name: string } | { kind: "later" };
export type YearBoard = { create: (year: number) => Promise<{ id: string; title: string } | null> };

export function YearSetup({ ref, year, onYear, choice, onChoice }: { ref: Ref<YearBoard>; year: number; onYear: (y: number) => void; choice: BoardChoice; onChoice: (c: BoardChoice) => void }) {
  const { boards, status, save } = useVisionBoards(), { plans } = useLifeAtlas(), match = boardsForYear(boards, year, plans.find((p) => p.year === year)?.vision_board_id), touched = useRef(false);
  useImperativeHandle(ref, () => ({ create: async (y) => { const b = await save(blankBoard(crypto.randomUUID(), new Date().toISOString(), { title: `${y} Vision Board`, period: "year", periodStart: `${y}-01-01` })); return b && { id: b.id, title: b.title }; } }));
  // Until you choose, it follows the year: your board for that year if there is one, else a new one.
  const first = match[0], auto = status.unavailable || !status.loaded ? "later" : first ? first.id : "new", name = first?.title ?? "";
  useEffect(() => { if (!touched.current) onChoice(auto === "later" ? { kind: "later" } : auto === "new" ? { kind: "new" } : { kind: "use", id: auto, name }); }, [auto, name, onChoice]);
  const pick = (c: BoardChoice) => { touched.current = true; onChoice(c); }, others = [...match, ...boards.filter((b) => !match.includes(b))];
  return <div className="muse-year-setup">
    <label className="muse-space-field"><span>Year</span><input type="number" inputMode="numeric" required min={1901} max={2199} value={year || ""} onChange={(e) => onYear(Number(e.target.value))} /></label>
    <fieldset><legend>Vision Board for {year || "the year"}</legend>
      {first && <p className="small-label">You already have “{first.title || "Untitled board"}” for {year}, so it’s chosen here. A new one would be a second board.</p>}
      <label className="muse-check-row"><input type="radio" name="year-board" checked={choice.kind === "new"} disabled={status.unavailable} onChange={() => pick({ kind: "new" })} />Make a new one</label>
      {others.length > 0 && <label className="muse-check-row"><input type="radio" name="year-board" checked={choice.kind === "use"} onChange={() => pick({ kind: "use", id: others[0].id, name: others[0].title })} />Use one I have
        {choice.kind === "use" && <select aria-label="Vision Board" value={choice.id} onChange={(e) => { const b = boards.find((x) => x.id === e.target.value); if (b) pick({ kind: "use", id: b.id, name: b.title }); }}>{others.map((b) => <option key={b.id} value={b.id}>{b.title || "Untitled board"}</option>)}</select>}</label>}
      <label className="muse-check-row"><input type="radio" name="year-board" checked={choice.kind === "later"} onChange={() => pick({ kind: "later" })} />Decide later</label>
    </fieldset>
  </div>;
}
