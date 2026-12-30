"use client";

import type { CSSProperties } from "react";
import type { Paint } from "@/lib/planner-customization";
import type { ListAccent, MuseList } from "@/lib/lists/model";
import { presetOf, type CardData, type ListBlock, type SpaceCover } from "@/lib/lists/blocks";
import { listAccents } from "@/lib/lists/model";
import { MuseIcon } from "../MuseIcon";
import { MusePaintPicker } from "../MusePaintPicker";
import { releaseImages } from "./ListsStore";
import { SpaceScene } from "./SpaceScene";
import { artForName, spaceArt } from "@/lib/lists/art";
import { SpaceImg, usePhotoUpload } from "./SpaceMedia";
import { spaceVars } from "./cardLook";

/**
 * Spaces 2.0 "look" (her Dec 29 ask: a little header maker): the same drawn landscapes the library cards use, chosen
 * by vibe and painted in any colour or gradient, or a photo of your own. Shared by Space settings and folder editing.
 */
export const SCENES = [
  { id: "trip", label: "Journey" },
  { id: "home", label: "Home" },
  { id: "space", label: "Moonlit" },
  { id: "routine", label: "Starry" },
  { id: "checklist", label: "Clouds" },
  { id: "gifts", label: "Celebration" },
] as const;
/** "none" turns the drawn header off for a space; null = chosen automatically. */
export const NO_SCENE = "none";
/** The drawn scene a space gets when its owner hasn't picked one: from what it holds. */
export const autoScene = (list: MuseList, stat: { trip: boolean; home: boolean; gifts: boolean }) => artForName(list.title) ?? (list.isTemplate ? "template" : stat.trip ? "trip" : stat.home ? "home" : stat.gifts ? "gifts" : list.preset === "scheduled" ? "routine" : list.preset === "checklist" ? "checklist" : "space");
/** The same facts the library reads, from a space's blocks. */
export function sceneFacts(blocks: ListBlock[]) {
  const cards = blocks.filter((b) => b.kind === "card").map((b) => (b.data as CardData).preset);
  return { trip: cards.some((p) => ["route", "stay"].includes(presetOf(p).shape)), home: cards.some((p) => p === "measurement" || p === "shopping"), gifts: cards.includes("gift") };
}
/** The scene a space shows: the owner's pick, else automatic. */
export const sceneFor = (list: MuseList, blocks: ListBlock[]) => list.scene && list.scene !== NO_SCENE ? list.scene : autoScene(list, sceneFacts(blocks));
export const sceneLabel = (id: string | null | undefined) => SCENES.find((s) => s.id === id)?.label ?? spaceArt.find((a) => a.id === id)?.label ?? null;

/** A header or tile backdrop: the photo when there is one, else the drawn scene in the owner's colours. */
export function LookArt({ cover, scene, seed, thumb, wide }: { cover?: SpaceCover | null; scene: string; seed: string; thumb?: boolean; wide?: boolean }) {
  return cover ? <span className="muse-look-photo" style={{ "--focus": `${cover.focus}%` } as CSSProperties}><SpaceImg image={cover.image} thumb={thumb} alt="" /></span>
    : <span className="muse-look-scene"><SpaceScene seed={seed} kind={scene} wide={wide} /></span>;
}

export function LookEditor({ seed, accent, paint, scene, autoScene, cover, photoOwner, allowNone, onPaint, onScene, onCover }: {
  seed: string; accent: ListAccent; paint: Paint | null | undefined; scene: string | null | undefined; autoScene: string; cover: SpaceCover | null | undefined;
  /** The record id photos are filed under (a space or folder id). */ photoOwner: string; allowNone?: boolean;
  onPaint: (paint: Paint | null, accent?: ListAccent) => void; onScene: (scene: string | null) => void; onCover: (cover: SpaceCover | null) => Promise<unknown> | void;
}) {
  const shown = scene && scene !== NO_SCENE ? scene : autoScene;
  const up = usePhotoUpload(photoOwner, ([img]) => { const old = cover?.image; void Promise.resolve(onCover({ image: img, focus: 50 })).then(() => old && releaseImages([old])); });
  const vars = spaceVars({ accent, paint: paint ?? null });
  return <div className="muse-look-editor" style={vars} {...up.dropProps}>
    {up.picker}
    <div className="muse-look-preview" data-off={scene === NO_SCENE && !cover || undefined}>
      {scene === NO_SCENE && !cover ? <span className="muse-look-off">No header</span> : <LookArt cover={cover} scene={shown} seed={seed} />}
    </div>
    <p className="editor-label">Pictures</p>
    <div className="muse-look-scenes" role="radiogroup" aria-label="Pictures">
      {spaceArt.map((s) => <button key={s.id} type="button" role="radio" aria-checked={scene === s.id && !cover} onClick={() => { onScene(s.id); if (cover) { const old = cover.image; void Promise.resolve(onCover(null)).then(() => releaseImages([old])); } }}><span className="muse-look-scene"><SpaceScene seed={seed} kind={s.id} /></span><small>{s.label}</small></button>)}
    </div>
    <p className="editor-label">Drawn in your colours</p>
    <div className="muse-look-scenes" role="radiogroup" aria-label="Drawn in your colours">
      <button type="button" role="radio" aria-checked={!scene} onClick={() => onScene(null)}><span className="muse-look-scene"><SpaceScene seed={seed} kind={autoScene} /></span><small>Automatic</small></button>
      {SCENES.map((s) => <button key={s.id} type="button" role="radio" aria-checked={scene === s.id} onClick={() => onScene(s.id)}><span className="muse-look-scene"><SpaceScene seed={seed} kind={s.id} /></span><small>{s.label}</small></button>)}
      {allowNone && <button type="button" role="radio" aria-checked={scene === NO_SCENE} onClick={() => onScene(NO_SCENE)}><span className="muse-look-scene" data-none><MuseIcon name="close" size={14} /></span><small>No header</small></button>}
    </div>
    {paint !== undefined && <MusePaintPicker label="Colour" value={paint ?? { kind: "solid", color: accent }}
      onChange={(p) => !p || (p.kind === "solid" && (listAccents as readonly string[]).includes(p.color)) ? onPaint(null, p?.kind === "solid" ? p.color as ListAccent : undefined) : onPaint(p)} />}
    {cover !== undefined && <div className="muse-look-photo-row">
      <p className="editor-label">Photo</p>
      {cover ? <>
        <label className="muse-space-focus">Framing<input type="range" min={0} max={100} value={cover.focus} onChange={(e) => void onCover({ ...cover, focus: Number(e.target.value) })} /></label>
        <span className="muse-space-edit-foot"><button type="button" className="muse-button button-ghost" onClick={up.choose}><MuseIcon name="photo" size={14} /> {up.busy ? "Adding…" : "Change photo"}</button>
          <button type="button" className="muse-button button-ghost" onClick={() => { const old = cover.image; void Promise.resolve(onCover(null)).then(() => releaseImages([old])); }}><MuseIcon name="close" size={13} /> Use the drawing</button></span>
      </> : <button type="button" className="muse-button button-ghost" onClick={up.choose}><MuseIcon name="photo" size={14} /> {up.busy ? "Adding…" : "Use a photo instead"}</button>}
      {up.error && <p className="field-error" role="alert">{up.error}</p>}
    </div>}
  </div>;
}
