"use client";
/**
 * A live window onto Envision (Dec 30): a Vision Board, or a year of the Life Atlas. The space keeps only which one;
 * the board and the aspirations stay where they live and open there.
 */
import Link from "next/link";
import { useState } from "react";
import type { WidgetData } from "@/lib/lists/blocks";
import { atlasHref, boardHref, boardsForYear } from "@/lib/lists/connect";
import { inLens, yearsOf } from "@/lib/aspirations/atlas";
import { blankBoard } from "@/lib/vision-boards/model";
import { LazyPreview } from "../envision/vision/BoardThumb";
import { useVisionBoards } from "../envision/vision/useVisionBoards";
import { useAspirations } from "../envision/aspirations/useAspirations";
import { useLifeAtlas } from "../envision/aspirations/useLifeAtlas";
import { MuseIcon } from "../MuseIcon";
import "../envision/vision/VisionBoards.css";

type Save = (p: Partial<WidgetData>) => void;
export function ConnectView({ w, today, onSave }: { w: WidgetData; today: string; onSave: Save }) {
  const ref = w.ref ?? { kind: "vision-board" as const };
  return <>{ref.kind === "vision-board" ? <BoardLink w={w} onSave={onSave} /> : <AtlasLink year={ref.year ?? Number(today.slice(0, 4))} />}
    {!ref.id && !w.title && <p className="small-label muse-connect-switch">{ref.kind === "vision-board"
      ? <button type="button" className="text-button" onClick={() => onSave({ ref: { kind: "life-atlas", year: ref.year ?? Number(today.slice(0, 4)) } })}>Show a Life Atlas year instead</button>
      : <>Year <input type="number" min={1901} max={2199} defaultValue={ref.year} aria-label="Life Atlas year" onBlur={(e) => { const y = Number(e.target.value); if (Number.isInteger(y) && y > 1900 && y < 2200) onSave({ ref: { ...ref, year: y } }); }} /> <button type="button" className="text-button" onClick={() => onSave({ ref: { kind: "vision-board" } })}>Show a Vision Board instead</button></>}</p>}</>;
}

function BoardLink({ w, onSave }: { w: WidgetData; onSave: Save }) {
  const { boards, status, save } = useVisionBoards(), ref = w.ref ?? { kind: "vision-board" as const }, board = boards.find((b) => b.id === ref.id);
  const [choosing, setChoosing] = useState(false);
  const connect = (b: { id: string; title: string }) => { setChoosing(false); onSave({ ref: { ...ref, kind: "vision-board", id: b.id, name: b.title.slice(0, 120) } }); };
  if (!status.loaded) return <p className="muse-space-widget-empty" role="status">Opening your board…</p>;
  if (board && !choosing) return <div className="muse-connect-board">
    <Link href={boardHref(board.id)} aria-label={`Open ${board.title || "this Vision Board"}`}><LazyPreview board={board} /></Link>
    <footer><Link className="muse-button" href={boardHref(board.id)}>Open the board<MuseIcon name="arrow" size={14} /></Link><button type="button" className="text-button" onClick={() => setChoosing(true)}>Change</button></footer>
  </div>;
  // Boards made for this year come first, so a matching one is offered before a new one is made.
  const match = ref.year ? boardsForYear(boards, ref.year) : [], list = [...match, ...boards.filter((b) => !match.includes(b))];
  const create = async () => { const b = await save(blankBoard(crypto.randomUUID(), new Date().toISOString(), { title: ref.year ? `${ref.year} Vision Board` : "New Vision Board", ...(ref.year ? { period: "year" as const, periodStart: `${ref.year}-01-01` } : {}) })); if (b) connect(b); };
  return <div className="muse-connect-empty">
    <p>{ref.id && !board ? `“${ref.name ?? "That board"}” isn’t in Vision Boards any more.` : match.length ? `You already have a board for ${ref.year}.` : "Connect a Vision Board to see it here."}</p>
    {list.length > 0 && <label className="muse-space-field"><span>Your boards</span><select value="" onChange={(e) => { const b = boards.find((x) => x.id === e.target.value); if (b) connect(b); }}><option value="">Choose one…</option>{list.map((b) => <option key={b.id} value={b.id}>{b.title || "Untitled board"}{match.includes(b) ? ` · for ${ref.year}` : ""}</option>)}</select></label>}
    <span className="muse-space-edit-foot">{match[0] && <button type="button" className="muse-button" onClick={() => connect(match[0])}>Connect “{match[0].title || "Untitled board"}”</button>}
      <button type="button" className={match.length ? "muse-button button-ghost" : "muse-button"} disabled={status.saving} onClick={() => void create()}>{status.saving ? "Making it…" : ref.year ? `Make a ${ref.year} board` : "Make a new board"}</button>
      {choosing && <button type="button" className="muse-button button-ghost" onClick={() => setChoosing(false)}>Keep this one</button>}</span>
    {status.error && <p className="field-error" role="alert">{status.error}</p>}
  </div>;
}

function AtlasLink({ year }: { year: number }) {
  const { aspirations, status } = useAspirations(), atlas = useLifeAtlas(), plan = atlas.plans.find((p) => p.year === year);
  const mine = aspirations.filter((a) => a.status !== "archived" && inLens(a, { kind: "year", year }, atlas.priorities));
  // The ones chosen as this year's priorities lead.
  const chosen = (id: string) => yearsOf(id, atlas.priorities).includes(year) ? 0 : 1, top = [...mine].sort((a, b) => chosen(a.id) - chosen(b.id)).slice(0, 4), done = mine.filter((a) => a.status === "completed").length;
  const ready = status.loaded && atlas.loaded;
  return <div className="muse-connect-atlas">
    {plan?.theme && <p className="muse-connect-theme">{plan.theme}</p>}
    {!ready ? <p className="muse-space-widget-empty" role="status">Opening your Life Atlas…</p> : mine.length ? <>
      <p className="small-label">{mine.length} {mine.length === 1 ? "aspiration" : "aspirations"}{done ? ` · ${done} achieved` : ""}</p>
      <ul>{top.map((a) => <li key={a.id}><Link href={`/envision?view=aspirations&open=${a.id}`}><MuseIcon name={a.status === "completed" ? "check" : "compass"} size={13} /><span>{a.title}</span></Link></li>)}</ul></>
      : <p className="muse-space-widget-empty">Nothing is set for {year} yet. What you add there shows here.</p>}
    <Link className="muse-button" href={atlasHref(year)}>Open {year} in Life Atlas<MuseIcon name="arrow" size={14} /></Link>
  </div>;
}
